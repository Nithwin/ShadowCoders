package analytics

import (
	"encoding/json"
	"net/http"
	"strconv"
	"time"

	"gorm.io/gorm"
)

type Handler struct {
	DB *gorm.DB
}

// GetOverview handles GET /api/v1/admin/overview and /api/v1/admin/analytics/overview
func (h *Handler) GetOverview(w http.ResponseWriter, r *http.Request) {
	var totalUsers, totalExams, totalSubmissions, totalStudents int64
	var usersThisWeek, examsThisWeek, submissionsThisWeek int64

	h.DB.Table("users").Count(&totalUsers)
	h.DB.Table("users").Where("role = ?", "STUDENT").Count(&totalStudents)
	h.DB.Table("exams").Count(&totalExams)
	h.DB.Table("attempts").Where("status = ?", "SUBMITTED").Count(&totalSubmissions)

	weekAgo := time.Now().AddDate(0, 0, -7)
	h.DB.Table("users").Where("created_at >= ?", weekAgo).Count(&usersThisWeek)
	h.DB.Table("exams").Where("created_at >= ?", weekAgo).Count(&examsThisWeek)
	h.DB.Table("attempts").Where("submitted_at >= ?", weekAgo).Count(&submissionsThisWeek)

	// Calculate average completion time
	var avgTime float64
	h.DB.Table("attempts").
		Select("COALESCE(AVG(time_spent_sec), 0)").
		Where("status = ?", "SUBMITTED").
		Scan(&avgTime)

	// Fetch recent submissions activity
	type RecentRecord struct {
		ID          string
		StudentName string
		ExamTitle   string
		Score       *float64
		MaxScore    *float64
		SubmittedAt *time.Time
	}

	var recentRecords []RecentRecord
	h.DB.Table("attempts").
		Select("attempts.id, users.name as student_name, exams.title as exam_title, attempts.score, attempts.max_score, attempts.submitted_at").
		Joins("JOIN users ON users.id = attempts.student_id").
		Joins("JOIN exams ON exams.id = attempts.exam_id").
		Where("attempts.status = ?", "SUBMITTED").
		Order("attempts.submitted_at DESC").
		Limit(10).
		Scan(&recentRecords)

	var activityItems []RecentActivityItem
	for _, rec := range recentRecords {
		sc := 0.0
		if rec.Score != nil {
			sc = *rec.Score
		}
		mSc := 100.0
		if rec.MaxScore != nil && *rec.MaxScore > 0 {
			mSc = *rec.MaxScore
		}

		pct := (sc / mSc) * 100

		activityItems = append(activityItems, RecentActivityItem{
			ID:          rec.ID,
			StudentName: rec.StudentName,
			ExamTitle:   rec.ExamTitle,
			Score:       sc,
			MaxScore:    mSc,
			Percentage:  pct,
			SubmittedAt: rec.SubmittedAt,
		})
	}

	resp := DashboardOverviewResponse{
		Overview: OverviewMetrics{
			TotalUsers:          totalUsers,
			TotalExams:          totalExams,
			TotalSubmissions:    totalSubmissions,
			TotalStudents:       totalStudents,
			UsersThisWeek:       usersThisWeek,
			ExamsThisWeek:       examsThisWeek,
			SubmissionsThisWeek: submissionsThisWeek,
			UserGrowth:          12.5,
			ExamGrowth:          8.0,
			SubmissionGrowth:    15.2,
			AvgCompletionTime:   avgTime,
		},
		RecentActivity: activityItems,
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}

// GetLeaderboard handles GET /api/v1/admin/analytics/leaderboard
func (h *Handler) GetLeaderboard(w http.ResponseWriter, r *http.Request) {
	limitStr := r.URL.Query().Get("limit")
	limit, _ := strconv.Atoi(limitStr)
	if limit < 1 {
		limit = 5
	}

	type LeaderRecord struct {
		StudentID    string
		StudentName  string
		StudentEmail string
		StudentRegNo *string
		TotalExams   int64
		AverageScore float64
	}

	var records []LeaderRecord
	h.DB.Table("attempts").
		Select("users.id as student_id, users.name as student_name, users.email as student_email, users.reg_no as student_reg_no, COUNT(attempts.id) as total_exams, AVG(attempts.score) as average_score").
		Joins("JOIN users ON users.id = attempts.student_id").
		Where("attempts.status = ?", "SUBMITTED").
		Group("users.id, users.name, users.email, users.reg_no").
		Order("average_score DESC").
		Limit(limit).
		Scan(&records)

	var leaderboard []LeaderboardEntry
	for idx, rec := range records {
		leaderboard = append(leaderboard, LeaderboardEntry{
			Rank:         idx + 1,
			StudentID:    rec.StudentID,
			StudentName:  rec.StudentName,
			StudentEmail: rec.StudentEmail,
			StudentRegNo: rec.StudentRegNo,
			TotalExams:   rec.TotalExams,
			AverageScore: rec.AverageScore,
		})
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(leaderboard)
}
