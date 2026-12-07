package api

import (
	"fmt"
	"net/http"
	"time"

	"backend/internal/models"

	"github.com/go-chi/chi/v5"
	"gorm.io/gorm"
)

func (s *Server) getMyPoints(w http.ResponseWriter, r *http.Request) {
	var u models.User
	if err := s.DB.First(&u, "id = ?", userID(r)).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "User not found")
		return
	}
	writeOK(w, map[string]any{"points": u.Points})
}

func (s *Server) getMyPointsHistory(w http.ResponseWriter, r *http.Request) {
	page, limit := queryInt(r, "page", 1), queryInt(r, "limit", 20)
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 20
	}
	typ := r.URL.Query().Get("type")
	q := s.DB.Model(&models.PointsHistory{}).Where("user_id = ?", userID(r))
	if typ != "" && typ != "ALL" {
		q = q.Where("type = ?", typ)
	}
	var total int64
	q.Count(&total)
	var history []models.PointsHistory
	q.Order("created_at DESC").Offset((page - 1) * limit).Limit(limit).Find(&history)
	totalPages := int((total + int64(limit) - 1) / int64(limit))
	if totalPages < 1 {
		totalPages = 1
	}
	writeOK(w, map[string]any{"history": history, "pagination": map[string]any{"page": page, "limit": limit, "total": total, "totalPages": totalPages}})
}

func (s *Server) addPoints(tx *gorm.DB, userID string, points int, description, relatedID, relatedType string) (int, error) {
	var u models.User
	if err := tx.First(&u, "id = ?", userID).Error; err != nil {
		return 0, err
	}
	const int4Max = 2147483647
	const int4Min = -2147483648
	newBalance := u.Points + points
	if newBalance > int4Max || newBalance < int4Min {
		return 0, fmt.Errorf("points balance out of range")
	}
	if err := tx.Model(&models.User{}).Where("id = ?", userID).Update("points", newBalance).Error; err != nil {
		return 0, err
	}
	typ := "EARNED"
	if points < 0 {
		typ = "SPENT"
	}
	h := models.PointsHistory{ID: newID(), UserID: userID, Points: points, Balance: newBalance, Type: typ}
	if description != "" {
		h.Description = &description
	}
	if relatedID != "" {
		h.RelatedID = &relatedID
	}
	if relatedType != "" {
		h.RelatedType = &relatedType
	}
	if err := tx.Create(&h).Error; err != nil {
		return 0, err
	}
	return newBalance, nil
}

func (s *Server) adjustPoints(w http.ResponseWriter, r *http.Request) {
	var in struct {
		UserID      string `json:"userId"`
		Points      int    `json:"points"`
		Description string `json:"description"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	var balance int
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		var err error
		balance, err = s.addPoints(tx, in.UserID, in.Points, in.Description, "", "")
		return err
	})
	if err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, map[string]any{"message": "Points adjusted successfully", "newBalance": balance})
}

func (s *Server) addPointsByEmail(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Email       string `json:"email"`
		Points      int    `json:"points"`
		Description string `json:"description"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	var u models.User
	if err := s.DB.First(&u, "email = ?", trimLower(in.Email)).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", fmt.Sprintf("User with email %s not found", in.Email))
		return
	}
	prev := u.Points
	var balance int
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		var err error
		desc := in.Description
		if desc == "" {
			desc = "Points added via API for testing"
		}
		balance, err = s.addPoints(tx, u.ID, in.Points, desc, "", "")
		return err
	})
	if err != nil {
		dbError(w, err)
		return
	}
	name := u.Email
	if u.Name != nil {
		name = *u.Name
	}
	writeOK(w, map[string]any{"message": "Points added successfully", "user": map[string]any{"id": u.ID, "name": name, "email": u.Email}, "pointsAdded": in.Points, "previousBalance": prev, "newBalance": balance})
}

func (s *Server) awardExamPoints(w http.ResponseWriter, r *http.Request) {
	examID := chi.URLParam(r, "examId")
	var attempts []models.Attempt
	s.DB.Where("exam_id = ? AND status = ?", examID, models.AttemptSubmitted).Order("attempt_no ASC").Find(&attempts)
	latest := map[string]models.Attempt{}
	for _, a := range attempts {
		latest[a.StudentID] = a
	}
	awarded, skipped, errorsCount := 0, 0, 0
	for _, a := range latest {
		if a.AttemptNo > 1 {
			skipped++
			continue
		}
		var existing int64
		s.DB.Model(&models.PointsHistory{}).Where("user_id = ? AND related_id = ? AND related_type = ?", a.StudentID, a.ID, "ATTEMPT").Count(&existing)
		if existing > 0 {
			skipped++
			continue
		}
		score, maxScore := valOrZero(a.Score), valOrZero(a.MaxScore)
		if maxScore == 0 {
			skipped++
			continue
		}
		pct := score / maxScore * 100
		points := 10
		switch {
		case pct >= 90:
			points = 100
		case pct >= 80:
			points = 75
		case pct >= 70:
			points = 50
		case pct >= 60:
			points = 25
		}
		err := s.DB.Transaction(func(tx *gorm.DB) error {
			_, err := s.addPoints(tx, a.StudentID, points, fmt.Sprintf("Exam performance: %.1f%%", pct), a.ID, "ATTEMPT")
			return err
		})
		if err != nil {
			errorsCount++
		} else {
			awarded++
		}
	}
	writeOK(w, map[string]any{"message": fmt.Sprintf("Points awarded: %d, Skipped: %d, Errors: %d", awarded, skipped, errorsCount), "awarded": awarded, "skipped": skipped, "errors": errorsCount})
}

func (s *Server) listAvailableRedeemItems(w http.ResponseWriter, r *http.Request) {
	var items []models.RedeemItem
	if err := s.DB.Where("is_active = ?", true).Order("points_cost ASC").Find(&items).Error; err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, items)
}

func (s *Server) listAllRedeemItems(w http.ResponseWriter, r *http.Request) {
	var items []models.RedeemItem
	if err := s.DB.Order("points_cost ASC").Find(&items).Error; err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, items)
}

func redeemOrderMap(o models.RedeemOrder, item models.RedeemItem, u models.User) map[string]any {
	m := toMap(&o)
	m["item"] = toMap(&item)
	name := u.Email
	if u.Name != nil {
		name = *u.Name
	}
	m["user"] = map[string]any{"id": u.ID, "name": name, "email": u.Email, "reg_no": u.RegNo}
	return m
}

func (s *Server) createRedeemOrder(w http.ResponseWriter, r *http.Request) {
	var in struct {
		ItemID    string `json:"itemId"`
		LeaveDate string `json:"leaveDate"`
		Message   string `json:"message"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	var item models.RedeemItem
	if err := s.DB.First(&item, "id = ?", in.ItemID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Redeem item not found")
		return
	}
	if !item.IsActive {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "This item is not available for redemption")
		return
	}
	var u models.User
	if err := s.DB.First(&u, "id = ?", userID(r)).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "User not found")
		return
	}
	if u.Points < item.PointsCost {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Insufficient points")
		return
	}
	var order models.RedeemOrder
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		order = models.RedeemOrder{ID: newID(), UserID: u.ID, ItemID: item.ID, PointsCost: item.PointsCost, Status: models.RedeemPending}
		if in.LeaveDate != "" {
			if t, err := parseTime(in.LeaveDate); err == nil {
				order.LeaveDate = &t
			}
		}
		if in.Message != "" {
			order.Message = &in.Message
		}
		if err := tx.Create(&order).Error; err != nil {
			return err
		}
		_, err := s.addPoints(tx, u.ID, -item.PointsCost, "Redeemed: "+item.Name, "", "ORDER")
		return err
	})
	if err != nil {
		dbError(w, err)
		return
	}
	// Notify staff.
	var staff []models.User
	s.DB.Where("role IN ?", []string{models.RoleStaff, models.RoleAdmin}).Find(&staff)
	for _, st := range staff {
		s.createNotification(st.ID, "New Redeem Request", "A student has requested to redeem "+item.Name+".", "REDEEM", "/admin/redeem")
	}
	s.DB.First(&u, "id = ?", u.ID)
	writeCreated(w, redeemOrderMap(order, item, u))
}

func (s *Server) createNotification(userID, title, message, typ, link string) {
	n := models.Notification{ID: newID(), UserID: userID, Title: title, Message: message, Type: typ}
	if link != "" {
		n.Link = &link
	}
	s.DB.Create(&n)
}

func (s *Server) listMyRedeemOrders(w http.ResponseWriter, r *http.Request) {
	s.redeemOrders(w, r, userID(r))
}

func (s *Server) listAllRedeemOrders(w http.ResponseWriter, r *http.Request) {
	s.redeemOrders(w, r, "")
}

func (s *Server) redeemOrders(w http.ResponseWriter, r *http.Request, filterUser string) {
	page, limit := queryInt(r, "page", 1), queryInt(r, "limit", 20)
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 20
	}
	q := s.DB.Model(&models.RedeemOrder{})
	if filterUser != "" {
		q = q.Where("user_id = ?", filterUser)
	}
	if st := r.URL.Query().Get("status"); st != "" {
		q = q.Where("status = ?", st)
	}
	var total int64
	q.Count(&total)
	var orders []models.RedeemOrder
	q.Order("created_at DESC").Offset((page - 1) * limit).Limit(limit).Find(&orders)
	rows := make([]map[string]any, 0, len(orders))
	for _, o := range orders {
		var item models.RedeemItem
		var u models.User
		s.DB.First(&item, "id = ?", o.ItemID)
		s.DB.First(&u, "id = ?", o.UserID)
		rows = append(rows, redeemOrderMap(o, item, u))
	}
	totalPages := int((total + int64(limit) - 1) / int64(limit))
	if totalPages < 1 {
		totalPages = 1
	}
	writeOK(w, map[string]any{"orders": rows, "pagination": map[string]any{"page": page, "limit": limit, "total": total, "totalPages": totalPages}})
}

func (s *Server) getRedeemOrder(w http.ResponseWriter, r *http.Request) {
	var o models.RedeemOrder
	if err := s.DB.First(&o, "id = ?", chi.URLParam(r, "id")).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Order not found")
		return
	}
	var item models.RedeemItem
	var u models.User
	s.DB.First(&item, "id = ?", o.ItemID)
	s.DB.First(&u, "id = ?", o.UserID)
	writeOK(w, redeemOrderMap(o, item, u))
}

func (s *Server) createRedeemItem(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Name        string         `json:"name"`
		Description *string        `json:"description"`
		PointsCost  int            `json:"pointsCost"`
		ItemType    string         `json:"itemType"`
		Metadata    map[string]any `json:"metadata"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	item := models.RedeemItem{ID: newID(), Name: in.Name, Description: in.Description, PointsCost: in.PointsCost, ItemType: in.ItemType, IsActive: true, Metadata: jsonValue(in.Metadata)}
	if err := s.DB.Create(&item).Error; err != nil {
		dbError(w, err)
		return
	}
	writeCreated(w, item)
}

func (s *Server) updateRedeemItem(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	var item models.RedeemItem
	if err := s.DB.First(&item, "id = ?", id).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Redeem item not found")
		return
	}
	var in map[string]any
	if !decodeJSON(w, r, &in) {
		return
	}
	updates := map[string]any{}
	for _, k := range []string{"name", "description", "isActive", "itemType"} {
		if v, ok := in[k]; ok {
			col := map[string]string{"isActive": "is_active", "itemType": "item_type"}[k]
			if col == "" {
				col = k
			}
			updates[col] = v
		}
	}
	if v, ok := in["pointsCost"]; ok {
		updates["points_cost"] = v
	}
	if v, ok := in["metadata"]; ok {
		updates["metadata"] = jsonValue(v)
	}
	if len(updates) > 0 {
		s.DB.Model(&models.RedeemItem{}).Where("id = ?", id).Updates(updates)
	}
	s.DB.First(&item, "id = ?", id)
	writeOK(w, item)
}

func (s *Server) updateRedeemOrder(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	var o models.RedeemOrder
	if err := s.DB.First(&o, "id = ?", id).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Order not found")
		return
	}
	var in struct {
		Status          string  `json:"status"`
		AdminNotes      *string `json:"adminNotes"`
		RejectionReason *string `json:"rejectionReason"`
		ReportURL       *string `json:"reportUrl"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	now := time.Now()
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		updates := map[string]any{"processed_at": now}
		if in.Status != "" {
			updates["status"] = in.Status
		}
		if in.AdminNotes != nil {
			updates["admin_notes"] = *in.AdminNotes
		}
		if in.RejectionReason != nil {
			updates["rejection_reason"] = *in.RejectionReason
		}
		if in.ReportURL != nil {
			updates["report_url"] = *in.ReportURL
		}
		if err := tx.Model(&models.RedeemOrder{}).Where("id = ?", id).Updates(updates).Error; err != nil {
			return err
		}
		if in.Status == models.RedeemRejected && o.Status != models.RedeemRejected {
			if _, err := s.addPoints(tx, o.UserID, o.PointsCost, "Refund for rejected order: "+o.ID, o.ID, "ORDER"); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		dbError(w, err)
		return
	}
	s.DB.First(&o, "id = ?", id)
	var item models.RedeemItem
	var u models.User
	s.DB.First(&item, "id = ?", o.ItemID)
	s.DB.First(&u, "id = ?", o.UserID)
	if in.Status != "" {
		msg := "Your redeem request for " + item.Name + " has been updated to " + in.Status + "."
		if in.Status == models.RedeemApproved {
			msg = "Your redeem request for " + item.Name + " has been APPROVED!"
		} else if in.Status == models.RedeemRejected {
			reason := "No reason provided"
			if in.RejectionReason != nil {
				reason = *in.RejectionReason
			}
			msg = "Your redeem request for " + item.Name + " has been REJECTED. reason: " + reason
		}
		s.createNotification(o.UserID, "Redeem Request Update", msg, "REDEEM", "/student/redeem")
	}
	writeOK(w, redeemOrderMap(o, item, u))
}
