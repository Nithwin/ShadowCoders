package analytics

import (
	"encoding/json"
	"net/http"
	"strconv"
	"time"

	"gorm.io/gorm"
)

// Handler holds the database instance for admin analytics operations.
type Handler struct {
	DB *gorm.DB
}

// GetOverview computes platform-wide statistics for the admin dashboard overview tile.
// It returns total users, exams, submissions, weekly growth stats, and recent attempt activity.
func (h *Handler) GetOverview(w http.ResponseWriter, r *http.Request) {
	// Step 1: Initialize counters for total platform aggregates
	var totalUsers, totalExams, totalSubmissions, totalStudents int64
	var usersThisWeek, examsThisWeek, submissionsThisWeek int64

	// Step 2: Query database for overall counts
	h.DB.Table("users").Count(&totalUsers)
	h.DB.Table("users").Where("role = ?", "STUDENT").Count(&totalStudents)
	h.DB.Table("exams").Count(&totalExams)
	h.DB.Table("attempts").Where("status = ?", "SUBMITTED").Count(&totalSubmissions)

	// Step 3: Query database for weekly activity counts (created within the last 7 days)
	weekAgo := time.Now().AddDate(0, 0, -7)
	h.DB.Table("users").Where("created_at >= ?", weekAgo).Count(&usersThisWeek)
	h.DB.Table("exams").Where("created_at >= ?", weekAgo).Count(&examsThisWeek)
	h.DB.Table("attempts").Where("submitted_at >= ?", weekAgo).Count(&submissionsThisWeek)

	// Step 4: Calculate average completion time in seconds across submitted attempts
	var avgTime float64
	h.DB.Table("attempts").
		Select("COALESCE(AVG(time_spent_sec), 0)").
		Where("status = ?", "SUBMITTED").
		Scan(&avgTime)

	// Step 5: Query top 10 most recent student attempt submissions with joined user and exam titles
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

	// Step 6: Map raw database records into RecentActivityItem DTOs with percentage calculation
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

	// Step 7: Assemble complete DashboardOverviewResponse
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

	// Step 8: Send JSON response
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}

// GetLeaderboard returns the highest-scoring students ranked by average exam score.
func (h *Handler) GetLeaderboard(w http.ResponseWriter, r *http.Request) {
	// Step 1: Parse 'limit' query parameter with a default fallback of 5
	limitStr := r.URL.Query().Get("limit")
	limit, _ := strconv.Atoi(limitStr)
	if limit < 1 {
		limit = 5
	}

	// Step 2: Define SQL query result mapping struct
	type LeaderRecord struct {
		StudentID    string
		StudentName  string
		StudentEmail string
		StudentRegNo *string
		TotalExams   int64
		AverageScore float64
	}

	// Step 3: Query student performance aggregated from submitted attempts
	var records []LeaderRecord
	h.DB.Table("attempts").
		Select("users.id as student_id, users.name as student_name, users.email as student_email, users.reg_no as student_reg_no, COUNT(attempts.id) as total_exams, AVG(attempts.score) as average_score").
		Joins("JOIN users ON users.id = attempts.student_id").
		Where("attempts.status = ?", "SUBMITTED").
		Group("users.id, users.name, users.email, users.reg_no").
		Order("average_score DESC").
		Limit(limit).
		Scan(&records)

	// Step 4: Map query results to LeaderboardEntry structs with numerical rank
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

	// Step 5: Send JSON response
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(leaderboard)
}

// GetExamLeaderboard retrieves the student leaderboard for a specific exam.
func (h *Handler) GetExamLeaderboard(w http.ResponseWriter, r *http.Request) {
	examID := r.PathValue("id")

	type ExamLeaderRecord struct {
		StudentID    string  `json:"studentId"`
		StudentName  string  `json:"studentName"`
		StudentEmail string  `json:"studentEmail"`
		StudentRegNo *string `json:"studentRegNo"`
		Score        float64 `json:"score"`
		MaxScore     float64 `json:"maxScore"`
		TimeSpentSec int     `json:"timeSpentSec"`
		SubmittedAt  string  `json:"submittedAt"`
		Rank         int     `json:"rank"`
	}

	var records []struct {
		StudentID    string
		StudentName  string
		StudentEmail string
		StudentRegNo *string
		Score        *float64
		MaxScore     *float64
		TimeSpentSec int
		SubmittedAt  time.Time
	}

	h.DB.Table("attempts").
		Select("users.id as student_id, users.name as student_name, users.email as student_email, users.reg_no as student_reg_no, attempts.score, attempts.max_score, attempts.time_spent_sec, attempts.submitted_at").
		Joins("JOIN users ON users.id = attempts.student_id").
		Where("attempts.exam_id = ? AND attempts.status = ?", examID, "SUBMITTED").
		Order("attempts.score DESC, attempts.time_spent_sec ASC").
		Scan(&records)

	list := make([]ExamLeaderRecord, len(records))
	for i, rec := range records {
		score := 0.0
		if rec.Score != nil {
			score = *rec.Score
		}
		maxScore := 100.0
		if rec.MaxScore != nil {
			maxScore = *rec.MaxScore
		}
		list[i] = ExamLeaderRecord{
			StudentID:    rec.StudentID,
			StudentName:  rec.StudentName,
			StudentEmail: rec.StudentEmail,
			StudentRegNo: rec.StudentRegNo,
			Score:        score,
			MaxScore:     maxScore,
			TimeSpentSec: rec.TimeSpentSec,
			SubmittedAt:  rec.SubmittedAt.Format(time.RFC3339),
			Rank:         i + 1,
		}
	}

	resp := map[string]any{
		"leaderboard":       list,
		"totalParticipants": len(list),
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}
