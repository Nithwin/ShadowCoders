package api

import (
	"math"
	"net/http"
	"sort"
	"time"

	"backend/internal/models"

	"github.com/go-chi/chi/v5"
)

func (s *Server) examStatistics(w http.ResponseWriter, r *http.Request) {
	stats, ok := s.examStatisticsData(chi.URLParam(r, "examId"))
	if !ok {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Exam not found")
		return
	}
	writeOK(w, stats)
}

func (s *Server) examStatisticsData(examID string) (map[string]any, bool) {
	var exam models.Exam
	if err := s.DB.First(&exam, "id = ?", examID).Error; err != nil {
		return nil, false
	}
	var attempts []models.Attempt
	s.DB.Where("exam_id = ? AND status = ?", examID, models.AttemptSubmitted).Find(&attempts)
	var totalAttempts, totalQuestions int64
	s.DB.Model(&models.Attempt{}).Where("exam_id = ?", examID).Count(&totalAttempts)
	s.DB.Model(&models.Question{}).Where("exam_id = ?", examID).Count(&totalQuestions)

	examInfo := map[string]any{"id": exam.ID, "title": exam.Title, "durationMins": exam.DurationMins, "startAt": exam.StartAt, "endAt": exam.EndAt}
	if len(attempts) == 0 {
		return map[string]any{"exam": examInfo, "totalAttempts": totalAttempts, "submittedAttempts": 0, "totalQuestions": totalQuestions,
			"averageScore": 0, "averagePercentage": 0, "highestScore": 0, "lowestScore": 0, "averageTimeSpent": 0, "completionRate": 0}, true
	}
	var sumScore, sumMax, sumPct, sumTime float64
	highest, lowest := -1.0, math.MaxFloat64
	for _, a := range attempts {
		sc, mx := valOrZero(a.Score), valOrZero(a.MaxScore)
		pct := 0.0
		if mx > 0 {
			pct = sc / mx * 100
		}
		sumScore += sc
		sumMax += mx
		sumPct += pct
		sumTime += float64(a.TimeSpentSec)
		if sc > highest {
			highest = sc
		}
		if sc < lowest {
			lowest = sc
		}
	}
	n := float64(len(attempts))
	completion := 0.0
	if totalAttempts > 0 {
		completion = float64(len(attempts)) / float64(totalAttempts) * 100
	}
	return map[string]any{
		"exam": examInfo, "totalAttempts": totalAttempts, "submittedAttempts": len(attempts), "totalQuestions": totalQuestions,
		"averageScore": round2(sumScore / n), "averagePercentage": round2(sumPct / n),
		"highestScore": round2(highest), "lowestScore": round2(lowest), "averageTimeSpent": math.Round(sumTime / n),
		"completionRate": round2(completion),
	}, true
}

func round2(v float64) float64 { return math.Round(v*100) / 100 }

func (s *Server) questionMetrics(w http.ResponseWriter, r *http.Request) {
	writeOK(w, s.questionMetricsData(chi.URLParam(r, "examId")))
}

func (s *Server) questionMetricsData(examID string) []map[string]any {
	var questions []models.Question
	s.DB.Where("exam_id = ? AND status = ?", examID, models.QuestionActive).Order("\"order\" ASC").Find(&questions)
	out := make([]map[string]any, 0, len(questions))
	for _, q := range questions {
		var responses []models.Response
		s.DB.Where("question_id = ?", q.ID).Find(&responses)
		valid := make([]models.Response, 0)
		percentages := make([]float64, 0)
		totalTime := 0
		for _, resp := range responses {
			var a models.Attempt
			if err := s.DB.First(&a, "id = ? AND exam_id = ? AND status = ?", resp.AttemptID, examID, models.AttemptSubmitted).Error; err != nil {
				continue
			}
			valid = append(valid, resp)
			earned := valOrZero(resp.EarnedPoints)
			if q.Points > 0 {
				percentages = append(percentages, earned/q.Points*100)
			}
			totalTime += a.TimeSpentSec
		}
		prompt := ""
		if q.Prompt != nil {
			prompt = *q.Prompt
			if len(prompt) > 100 {
				prompt = prompt[:100]
			}
		}
		total := len(valid)
		avgScore, avgPct, passRate, avgTime := 0.0, 0.0, 0.0, 0
		if total > 0 {
			sumEarned := 0.0
			passed := 0
			for _, resp := range valid {
				earned := valOrZero(resp.EarnedPoints)
				sumEarned += earned
				if q.Points > 0 && earned/q.Points >= 0.5 {
					passed++
				}
			}
			avgScore = sumEarned / float64(total)
			if q.Points > 0 {
				avgPct = avgScore / q.Points * 100
			}
			passRate = float64(passed) / float64(total) * 100
			avgTime = totalTime / total
		}
		out = append(out, map[string]any{
			"questionId": q.ID, "questionOrder": q.Order, "questionPrompt": prompt, "questionType": q.Type,
			"totalPoints": q.Points, "totalAttempts": total, "averageScore": round2(avgScore), "averagePercentage": round2(avgPct),
			"passRate": round2(passRate), "averageTimeSpent": avgTime, "difficulty": difficultyIndex(percentages),
			"discriminationIndex": nil,
		})
	}
	return out
}

func difficultyIndex(percentages []float64) any {
	if len(percentages) == 0 {
		return nil
	}
	sum := 0.0
	for _, p := range percentages {
		sum += p
	}
	return math.Round((1-(sum/float64(len(percentages)))/100)*1000) / 1000
}

func (s *Server) performanceTrends(w http.ResponseWriter, r *http.Request) {
	examID := chi.URLParam(r, "examId")
	var attempts []models.Attempt
	s.DB.Where("exam_id = ? AND status = ?", examID, models.AttemptSubmitted).Order("submitted_at ASC").Find(&attempts)
	out := make([]map[string]any, 0, len(attempts))
	for i, a := range attempts {
		var u models.User
		s.DB.First(&u, "id = ?", a.StudentID)
		sc, mx := valOrZero(a.Score), valOrZero(a.MaxScore)
		pct := 0.0
		if mx > 0 {
			pct = sc / mx * 100
		}
		name := u.Email
		if u.Name != nil {
			name = *u.Name
		}
		out = append(out, map[string]any{
			"attemptNumber": i + 1, "studentId": a.StudentID, "studentName": name, "studentRegNo": u.RegNo,
			"score": round2(sc), "maxScore": round2(mx), "percentage": round2(pct), "submittedAt": a.SubmittedAt,
		})
	}
	writeOK(w, out)
}

func (s *Server) timeAnalysis(w http.ResponseWriter, r *http.Request) {
	examID := chi.URLParam(r, "examId")
	var questions []models.Question
	s.DB.Where("exam_id = ? AND status = ?", examID, models.QuestionActive).Order("\"order\" ASC").Find(&questions)
	out := make([]map[string]any, 0, len(questions))
	for _, q := range questions {
		var responses []models.Response
		s.DB.Where("question_id = ?", q.ID).Find(&responses)
		var times []int
		for _, resp := range responses {
			var a models.Attempt
			if err := s.DB.First(&a, "id = ? AND exam_id = ? AND status = ?", resp.AttemptID, examID, models.AttemptSubmitted).Error; err != nil {
				continue
			}
			if a.TimeSpentSec > 0 {
				times = append(times, a.TimeSpentSec)
			}
		}
		avg, min, max, median := 0, 0, 0, 0
		if len(times) > 0 {
			sort.Ints(times)
			sum := 0
			for _, t := range times {
				sum += t
			}
			avg = sum / len(times)
			min = times[0]
			max = times[len(times)-1]
			if len(times)%2 == 0 {
				median = (times[len(times)/2-1] + times[len(times)/2]) / 2
			} else {
				median = times[len(times)/2]
			}
		}
		out = append(out, map[string]any{
			"questionId": q.ID, "questionOrder": q.Order, "questionType": q.Type, "averageTimeSpent": avg,
			"minTimeSpent": min, "maxTimeSpent": max, "medianTimeSpent": median, "totalResponses": len(times),
		})
	}
	writeOK(w, out)
}

func (s *Server) examAnalytics(w http.ResponseWriter, r *http.Request) {
	examID := chi.URLParam(r, "examId")
	stats, ok := s.examStatisticsData(examID)
	if !ok {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Exam not found")
		return
	}
	writeOK(w, map[string]any{
		"statistics": stats, "questionMetrics": s.questionMetricsData(examID),
		"performanceTrends": s.performanceTrendsData(examID), "timeAnalysis": s.timeAnalysisData(examID),
	})
}

func (s *Server) performanceTrendsData(examID string) []map[string]any {
	var attempts []models.Attempt
	s.DB.Where("exam_id = ? AND status = ?", examID, models.AttemptSubmitted).Order("submitted_at ASC").Find(&attempts)
	out := make([]map[string]any, 0, len(attempts))
	for i, a := range attempts {
		var u models.User
		s.DB.First(&u, "id = ?", a.StudentID)
		sc, mx := valOrZero(a.Score), valOrZero(a.MaxScore)
		pct := 0.0
		if mx > 0 {
			pct = sc / mx * 100
		}
		name := u.Email
		if u.Name != nil {
			name = *u.Name
		}
		out = append(out, map[string]any{"attemptNumber": i + 1, "studentId": a.StudentID, "studentName": name, "studentRegNo": u.RegNo, "score": round2(sc), "maxScore": round2(mx), "percentage": round2(pct), "submittedAt": a.SubmittedAt})
	}
	return out
}

func (s *Server) timeAnalysisData(examID string) []map[string]any {
	var questions []models.Question
	s.DB.Where("exam_id = ? AND status = ?", examID, models.QuestionActive).Order("\"order\" ASC").Find(&questions)
	out := make([]map[string]any, 0, len(questions))
	for _, q := range questions {
		var responses []models.Response
		s.DB.Where("question_id = ?", q.ID).Find(&responses)
		var times []int
		for _, resp := range responses {
			var a models.Attempt
			if err := s.DB.First(&a, "id = ? AND exam_id = ? AND status = ?", resp.AttemptID, examID, models.AttemptSubmitted).Error; err == nil && a.TimeSpentSec > 0 {
				times = append(times, a.TimeSpentSec)
			}
		}
		avg, min, max, median := 0, 0, 0, 0
		if len(times) > 0 {
			sort.Ints(times)
			sum := 0
			for _, t := range times {
				sum += t
			}
			avg = sum / len(times)
			min, max = times[0], times[len(times)-1]
			if len(times)%2 == 0 {
				median = (times[len(times)/2-1] + times[len(times)/2]) / 2
			} else {
				median = times[len(times)/2]
			}
		}
		out = append(out, map[string]any{"questionId": q.ID, "questionOrder": q.Order, "questionType": q.Type, "averageTimeSpent": avg, "minTimeSpent": min, "maxTimeSpent": max, "medianTimeSpent": median, "totalResponses": len(times)})
	}
	return out
}

func (s *Server) globalLeaderboard(w http.ResponseWriter, r *http.Request) {
	limit := queryInt(r, "limit", 10)
	var users []models.User
	s.DB.Where("role = ?", models.RoleStudent).Find(&users)
	rows := make([]map[string]any, 0)
	for _, u := range users {
		var attempts []models.Attempt
		s.DB.Where("student_id = ? AND status = ?", u.ID, models.AttemptSubmitted).Find(&attempts)
		if len(attempts) == 0 {
			continue
		}
		totalScore, totalMax := 0.0, 0.0
		for _, a := range attempts {
			totalScore += valOrZero(a.Score)
			totalMax += valOrZero(a.MaxScore)
		}
		avg := 0.0
		if totalMax > 0 {
			avg = totalScore / totalMax * 100
		}
		name := u.Email
		if u.Name != nil {
			name = *u.Name
		}
		rows = append(rows, map[string]any{"studentId": u.ID, "studentName": name, "studentEmail": u.Email, "studentRegNo": u.RegNo, "pictureUrl": u.PictureURL, "totalExams": len(attempts), "averageScore": round2(avg)})
	}
	sort.SliceStable(rows, func(i, j int) bool { return rows[i]["averageScore"].(float64) > rows[j]["averageScore"].(float64) })
	if len(rows) > limit {
		rows = rows[:limit]
	}
	for i := range rows {
		rows[i]["rank"] = i + 1
	}
	writeOK(w, rows)
}

func (s *Server) dashboardOverview(w http.ResponseWriter, r *http.Request) {
	now := time.Now()
	weekAgo := now.Add(-7 * 24 * time.Hour)
	var totalUsers, totalExams, totalSubmissions, totalStudents int64
	s.DB.Model(&models.User{}).Count(&totalUsers)
	s.DB.Model(&models.Exam{}).Count(&totalExams)
	s.DB.Model(&models.Attempt{}).Where("status = ?", models.AttemptSubmitted).Count(&totalSubmissions)
	s.DB.Model(&models.User{}).Where("role = ?", models.RoleStudent).Count(&totalStudents)

	var usersWeek, examsWeek, submissionsWeek int64
	s.DB.Model(&models.User{}).Where("created_at >= ?", weekAgo).Count(&usersWeek)
	s.DB.Model(&models.Exam{}).Where("created_at >= ?", weekAgo).Count(&examsWeek)
	s.DB.Model(&models.Attempt{}).Where("status = ? AND submitted_at >= ?", models.AttemptSubmitted, weekAgo).Count(&submissionsWeek)

	growth := func(current, weekly int64) float64 {
		prev := current - weekly
		if prev == 0 {
			if weekly > 0 {
				return 100
			}
			return 0
		}
		return math.Round(float64(weekly)/float64(prev)*100*100) / 100
	}
	var completed []models.Attempt
	s.DB.Where("status = ? AND time_spent_sec > 0", models.AttemptSubmitted).Find(&completed)
	avgTime := 0
	if len(completed) > 0 {
		sum := 0
		for _, a := range completed {
			sum += a.TimeSpentSec
		}
		avgTime = sum / len(completed)
	}
	var recent []models.Attempt
	s.DB.Where("status = ? AND submitted_at >= ?", models.AttemptSubmitted, weekAgo).Order("submitted_at DESC").Limit(10).Find(&recent)
	recentRows := make([]map[string]any, 0, len(recent))
	for _, a := range recent {
		var u models.User
		var e models.Exam
		s.DB.First(&u, "id = ?", a.StudentID)
		s.DB.First(&e, "id = ?", a.ExamID)
		name := u.Email
		if u.Name != nil {
			name = *u.Name
		}
		sc, mx := valOrZero(a.Score), valOrZero(a.MaxScore)
		pct := 0.0
		if mx > 0 {
			pct = math.Round(sc / mx * 100)
		}
		recentRows = append(recentRows, map[string]any{"id": a.ID, "studentName": name, "examTitle": e.Title, "score": sc, "maxScore": mx, "percentage": pct, "submittedAt": a.SubmittedAt})
	}
	writeOK(w, map[string]any{
		"overview": map[string]any{
			"totalUsers": totalUsers, "totalExams": totalExams, "totalSubmissions": totalSubmissions, "totalStudents": totalStudents,
			"usersThisWeek": usersWeek, "examsThisWeek": examsWeek, "submissionsThisWeek": submissionsWeek,
			"userGrowth": growth(totalUsers, usersWeek), "examGrowth": growth(totalExams, examsWeek), "submissionGrowth": growth(totalSubmissions, submissionsWeek),
			"avgCompletionTime": avgTime,
		},
		"recentActivity": recentRows,
	})
}

func (s *Server) studentInsights(w http.ResponseWriter, r *http.Request) {
	studentID := userID(r)
	var attempts []models.Attempt
	s.DB.Where("student_id = ? AND status = ?", studentID, models.AttemptSubmitted).Find(&attempts)
	if len(attempts) == 0 {
		writeOK(w, map[string]any{"totalExams": 0, "averageScore": 0, "rank": nil, "totalStudents": 0, "strengthAreas": []string{}, "weakAreas": []string{}, "streak": 0})
		return
	}
	sumPct := 0.0
	for _, a := range attempts {
		mx := valOrZero(a.MaxScore)
		if mx > 0 {
			sumPct += valOrZero(a.Score) / mx * 100
		}
	}
	avg := sumPct / float64(len(attempts))

	type perf struct{ earned, total float64 }
	byType := map[string]*perf{}
	var responses []models.Response
	ids := make([]string, 0, len(attempts))
	for _, a := range attempts {
		ids = append(ids, a.ID)
	}
	if len(ids) > 0 {
		s.DB.Where("attempt_id IN ?", ids).Find(&responses)
	}
	for _, resp := range responses {
		p := byType[resp.Type]
		if p == nil {
			p = &perf{}
			byType[resp.Type] = p
		}
		p.earned += valOrZero(resp.EarnedPoints)
		p.total++
	}
	type row struct {
		Type string
		Avg  float64
	}
	rows := make([]row, 0, len(byType))
	for t, p := range byType {
		a := 0.0
		if p.total > 0 {
			a = p.earned / p.total * 100
		}
		rows = append(rows, row{t, a})
	}
	sort.SliceStable(rows, func(i, j int) bool { return rows[i].Avg > rows[j].Avg })
	strengths, weak := []string{}, []string{}
	for i, row := range rows {
		if i < 2 {
			strengths = append(strengths, row.Type)
		}
		if i >= len(rows)-2 {
			weak = append(weak, row.Type)
		}
	}

	// Rank among students by average percentage.
	var students []models.User
	s.DB.Where("role = ?", models.RoleStudent).Find(&students)
	type sr struct {
		ID  string
		Avg float64
	}
	var scores []sr
	for _, u := range students {
		var as []models.Attempt
		s.DB.Where("student_id = ? AND status = ?", u.ID, models.AttemptSubmitted).Find(&as)
		if len(as) == 0 {
			continue
		}
		ts, tm := 0.0, 0.0
		for _, a := range as {
			ts += valOrZero(a.Score)
			tm += valOrZero(a.MaxScore)
		}
		v := 0.0
		if tm > 0 {
			v = ts / tm * 100
		}
		scores = append(scores, sr{u.ID, v})
	}
	sort.SliceStable(scores, func(i, j int) bool { return scores[i].Avg > scores[j].Avg })
	rank := any(nil)
	for i, sc := range scores {
		if sc.ID == studentID {
			rank = i + 1
			break
		}
	}
	writeOK(w, map[string]any{"totalExams": len(attempts), "averageScore": round2(avg), "rank": rank, "totalStudents": len(scores), "strengthAreas": strengths, "weakAreas": weak, "streak": 0})
}

func (s *Server) studentActivity(w http.ResponseWriter, r *http.Request) {
	year := time.Now().Year()
	var attempts []models.Attempt
	s.DB.Where("student_id = ? AND status = ?", userID(r), models.AttemptSubmitted).Find(&attempts)
	counts := map[string]int{}
	for _, a := range attempts {
		if a.SubmittedAt != nil && a.SubmittedAt.Year() == year {
			counts[a.SubmittedAt.Format("2006-01-02")]++
		}
	}
	out := make([]map[string]any, 0, 366)
	for d := time.Date(year, 1, 1, 0, 0, 0, 0, time.UTC); d.Year() == year; d = d.AddDate(0, 0, 1) {
		key := d.Format("2006-01-02")
		out = append(out, map[string]any{"date": key, "count": counts[key]})
	}
	writeOK(w, out)
}

func (s *Server) studentStats(w http.ResponseWriter, r *http.Request) {
	var attempts []models.Attempt
	s.DB.Where("student_id = ? AND status = ?", userID(r), models.AttemptSubmitted).Find(&attempts)
	totalScore, totalMax := 0.0, 0.0
	days := map[string]bool{}
	for _, a := range attempts {
		totalScore += valOrZero(a.Score)
		totalMax += valOrZero(a.MaxScore)
		if a.SubmittedAt != nil {
			days[a.SubmittedAt.Format("2006-01-02")] = true
		}
	}
	avg := 0.0
	if totalMax > 0 {
		avg = totalScore / totalMax * 100
	}
	// Current streak ending today/yesterday.
	streak, longest, cur := 0, 0, 0
	dates := make([]string, 0, len(days))
	for d := range days {
		dates = append(dates, d)
	}
	sort.Strings(dates)
	prev := time.Time{}
	for _, d := range dates {
		t, _ := time.Parse("2006-01-02", d)
		if !prev.IsZero() && t.Sub(prev) == 24*time.Hour {
			cur++
		} else {
			cur = 1
		}
		if cur > longest {
			longest = cur
		}
		prev = t
	}
	today := time.Now().Format("2006-01-02")
	check := time.Now()
	for days[check.Format("2006-01-02")] || (streak == 0 && days[check.AddDate(0, 0, -1).Format("2006-01-02")]) {
		if days[check.Format("2006-01-02")] {
			streak++
			check = check.AddDate(0, 0, -1)
		} else {
			check = check.AddDate(0, 0, -1)
		}
		if check.Format("2006-01-02") == today && !days[today] && streak == 0 {
			break
		}
		if streak > 4000 {
			break
		}
	}
	writeOK(w, map[string]any{"totalExams": len(attempts), "averageScore": math.Round(avg), "currentStreak": streak, "longestStreak": longest, "totalScore": math.Round(totalScore), "totalMaxScore": math.Round(totalMax)})
}
