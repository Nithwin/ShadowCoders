package api

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"time"

	"backend/internal/models"

	"github.com/go-chi/chi/v5"
	"gorm.io/gorm"
)

// ---------------- Code execution ----------------

type execResult struct {
	Stdout     string `json:"stdout"`
	Stderr     string `json:"stderr"`
	CompileOut string `json:"compileOutput"`
	Error      string `json:"error,omitempty"`
	Status     struct {
		ID          int    `json:"id"`
		Description string `json:"description"`
	} `json:"status"`
	Time   int `json:"time"`
	Memory int `json:"memory"`
}

func runInSandbox(ctx context.Context, language, code, input string) (stdout, stderr, compileOut, execErrMsg string, statusID int, description string) {
	dir, err := os.MkdirTemp("", "exec-*")
	if err != nil {
		return "", "", "", err.Error(), 11, "Internal Error"
	}
	defer os.RemoveAll(dir)

	var cmd *exec.Cmd
	switch strings.ToLower(language) {
	case "python", "python3":
		file := filepath.Join(dir, "main.py")
		os.WriteFile(file, []byte(code), 0o644)
		cmd = exec.CommandContext(ctx, "python3", file)
	case "javascript", "js", "node":
		file := filepath.Join(dir, "main.js")
		os.WriteFile(file, []byte(code), 0o644)
		cmd = exec.CommandContext(ctx, "node", file)
	case "c":
		file := filepath.Join(dir, "main.c")
		os.WriteFile(file, []byte(code), 0o644)
		build := exec.CommandContext(ctx, "gcc", file, "-O2", "-o", filepath.Join(dir, "main"))
		if out, err := build.CombinedOutput(); err != nil {
			return "", "", string(out), "", 6, "Compilation Error"
		}
		cmd = exec.CommandContext(ctx, filepath.Join(dir, "main"))
	case "cpp", "c++":
		file := filepath.Join(dir, "main.cpp")
		os.WriteFile(file, []byte(code), 0o644)
		build := exec.CommandContext(ctx, "g++", file, "-O2", "-std=c++17", "-o", filepath.Join(dir, "main"))
		if out, err := build.CombinedOutput(); err != nil {
			return "", "", string(out), "", 6, "Compilation Error"
		}
		cmd = exec.CommandContext(ctx, filepath.Join(dir, "main"))
	case "java":
		file := filepath.Join(dir, "Main.java")
		os.WriteFile(file, []byte(code), 0o644)
		build := exec.CommandContext(ctx, "javac", file)
		if out, err := build.CombinedOutput(); err != nil {
			return "", "", string(out), "", 6, "Compilation Error"
		}
		cmd = exec.CommandContext(ctx, "java", "-cp", dir, "Main")
	default:
		return "", "", "", "Unsupported language: " + language, 11, "Internal Error"
	}

	var outBuf, errBuf bytes.Buffer
	cmd.Stdout = &outBuf
	cmd.Stderr = &errBuf
	cmd.Stdin = strings.NewReader(input)
	err = cmd.Run()
	stdout, stderr = outBuf.String(), errBuf.String()
	if ctx.Err() == context.DeadlineExceeded {
		return stdout, stderr, "", "", 5, "Time Limit Exceeded"
	}
	if err != nil {
		return stdout, stderr, "", "", 11, "Runtime Error"
	}
	return stdout, stderr, "", "", 3, "Accepted"
}

func (s *Server) runCode(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Code     string `json:"code"`
		Language string `json:"language"`
		Input    string `json:"input"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	if in.Code == "" || in.Language == "" {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Code and language are required")
		return
	}
	if len(in.Code) > 50*1024 {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Code is too large (max 50KB)")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancel()
	start := time.Now()
	stdout, stderr, compileOut, execErr, statusID, desc := runInSandbox(ctx, in.Language, in.Code, in.Input)
	res := execResult{Stdout: stdout, Stderr: stderr, CompileOut: compileOut, Error: execErr, Time: int(time.Since(start).Milliseconds())}
	res.Status.ID, res.Status.Description = statusID, desc
	writeOK(w, res)
}

type testcase struct {
	Input          string `json:"input"`
	ExpectedOutput string `json:"expectedOutput"`
	IsHidden       bool   `json:"isHidden"`
	TimeoutMs      int    `json:"timeoutMs"`
}

func (s *Server) runAttemptCode(w http.ResponseWriter, r *http.Request) {
	var in struct {
		QuestionID  string `json:"questionId"`
		Code        string `json:"code"`
		Language    string `json:"language"`
		CustomInput string `json:"customInput"`
		RunAllTests bool   `json:"runAllTests"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	attemptID := chi.URLParam(r, "attemptId")
	var a models.Attempt
	if err := s.DB.First(&a, "id = ?", attemptID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Attempt not found")
		return
	}
	if a.StudentID != userID(r) {
		writeError(w, http.StatusForbidden, "FORBIDDEN", "Forbidden: You do not have access to this attempt")
		return
	}
	var q models.Question
	if err := s.DB.First(&q, "id = ?", in.QuestionID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Question not found")
		return
	}
	if q.ExamID == nil || *q.ExamID != a.ExamID {
		writeError(w, http.StatusForbidden, "FORBIDDEN", "Question is not part of this exam")
		return
	}
	if q.Type != models.QTypeCoding && q.Type != models.QTypeSQL {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "This is not a coding or SQL question")
		return
	}
	var cfg struct {
		ForbiddenKeywords string `json:"forbiddenKeywords"`
	}
	_ = json.Unmarshal(q.Config, &cfg)
	if blocked := findForbiddenKeyword(in.Code, cfg.ForbiddenKeywords); blocked != "" {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", `Forbidden keyword used: "`+blocked+`"`)
		return
	}

	// Persist latest code without overwriting grading info.
	var existing models.Response
	answer := jsonValue(map[string]any{"code": in.Code, "language": in.Language, "codeSizeBytes": len(in.Code)})
	if err := s.DB.Where("attempt_id = ? AND question_id = ?", attemptID, in.QuestionID).First(&existing).Error; err == nil {
		s.DB.Model(&models.Response{}).Where("id = ?", existing.ID).Update("answer", answer)
	} else {
		s.DB.Create(&models.Response{ID: newID(), AttemptID: attemptID, QuestionID: in.QuestionID, Type: q.Type, Answer: answer})
	}

	var tcs []testcase
	_ = json.Unmarshal(q.Testcases, &tcs)
	visible := make([]testcase, 0)
	for _, tc := range tcs {
		if in.RunAllTests || !tc.IsHidden || in.CustomInput != "" {
			visible = append(visible, tc)
		}
	}
	if in.CustomInput != "" {
		visible = []testcase{{Input: in.CustomInput}}
	}

	type testResult struct {
		Input          string `json:"input"`
		ExpectedOutput string `json:"expectedOutput"`
		ActualOutput   string `json:"actualOutput"`
		Passed         bool   `json:"passed"`
		Status         string `json:"status"`
		Error          string `json:"error,omitempty"`
	}
	passed := 0
	results := make([]testResult, 0, len(visible))
	for _, tc := range visible {
		ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
		stdout, _, compileOut, execErr, statusID, desc := runInSandbox(ctx, in.Language, in.Code, tc.Input)
		cancel()
		ok := statusID == 3 && strings.TrimSpace(stdout) == strings.TrimSpace(tc.ExpectedOutput)
		if in.CustomInput != "" {
			ok = statusID == 3
		}
		if ok {
			passed++
		} else if statusID == 3 {
			desc = "Wrong Answer"
		}
		errMsg := execErr
		if compileOut != "" {
			errMsg = compileOut
		}
		results = append(results, testResult{Input: tc.Input, ExpectedOutput: tc.ExpectedOutput, ActualOutput: stdout, Passed: ok, Status: desc, Error: errMsg})
	}
	message := "All tests passed!"
	if passed != len(visible) {
		message = fmt.Sprintf("%d/%d test cases passed.", passed, len(visible))
	}
	writeOK(w, map[string]any{"passed": passed, "total": len(visible), "testResults": results, "message": message})
}

// ---------------- Grading ----------------

func (s *Server) gradeEssay(w http.ResponseWriter, r *http.Request) {
	var in struct {
		ResponseID string `json:"responseId"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	var resp models.Response
	if err := s.DB.First(&resp, "id = ?", in.ResponseID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Response not found")
		return
	}
	var q models.Question
	s.DB.First(&q, "id = ?", resp.QuestionID)
	if q.Type != models.QTypeEssay {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "This is not an essay response")
		return
	}
	text := ""
	if resp.TextAnswer != nil {
		text = *resp.TextAnswer
	}
	if text == "" {
		var ans map[string]any
		_ = json.Unmarshal(resp.Answer, &ans)
		if v, ok := ans["textAnswer"].(string); ok {
			text = v
		} else if v, ok := ans["text"].(string); ok {
			text = v
		}
	}
	if strings.TrimSpace(text) == "" {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Essay is empty, cannot grade.")
		return
	}
	words := len(strings.Fields(text))
	score := q.Points * math.Min(1, float64(words)/300.0)
	score = math.Round(score*100) / 100
	feedback := fmt.Sprintf("Heuristic review: %d words. Add more depth and structure for a higher score.", words)
	eval := models.Evaluation{ID: newID(), ResponseID: resp.ID, Kind: "AI", Score: &score, Comments: &feedback, IsFinal: false}
	if err := s.DB.Create(&eval).Error; err != nil {
		dbError(w, err)
		return
	}
	writeOK(w, map[string]any{"jobId": eval.ID, "status": "SUCCEEDED", "score": score, "feedback": feedback})
}

func (s *Server) queueStatus(w http.ResponseWriter, r *http.Request) {
	writeOK(w, map[string]any{"waiting": 0, "active": 0, "completed": 0, "failed": 0, "estimatedWaitMs": 0})
}

func (s *Server) overrideGrade(w http.ResponseWriter, r *http.Request) {
	responseID := chi.URLParam(r, "responseId")
	var in struct {
		Score    *float64 `json:"score"`
		Feedback string   `json:"feedback"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	if in.Score == nil {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Valid score is required")
		return
	}
	var resp models.Response
	if err := s.DB.First(&resp, "id = ?", responseID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Response not found")
		return
	}
	var q models.Question
	s.DB.First(&q, "id = ?", resp.QuestionID)
	verdict := "PARTIAL"
	if *in.Score == 0 {
		verdict = "FAIL"
	} else if *in.Score >= q.Points {
		verdict = "PASS"
	}
	feedback := in.Feedback
	if feedback == "" {
		feedback = "Manual grade override by administrator"
	}
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&models.Response{}).Where("id = ?", responseID).Updates(map[string]any{
			"earned_points": *in.Score, "verdict": verdict, "feedback": feedback, "grading_mode": "MANUAL",
		}).Error; err != nil {
			return err
		}
		var total float64
		tx.Model(&models.Response{}).Where("attempt_id = ?", resp.AttemptID).Select("COALESCE(SUM(earned_points),0)").Scan(&total)
		return tx.Model(&models.Attempt{}).Where("id = ?", resp.AttemptID).Update("score", total).Error
	})
	if err != nil {
		dbError(w, err)
		return
	}
	s.DB.First(&resp, "id = ?", responseID)
	writeOK(w, resp)
}

// ---------------- AI generation (deterministic fallback) ----------------

func (s *Server) aiGenerateQuestions(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Topic          string   `json:"topic"`
		Language       string   `json:"language"`
		MCQCount       int      `json:"mcqCount"`
		CodingCount    int      `json:"codingCount"`
		SQLCount       int      `json:"sqlCount"`
		EssayCount     int      `json:"essayCount"`
		FillCount      int      `json:"fillCount"`
		ReadingCount   int      `json:"readingCount"`
		ListeningCount int      `json:"listeningCount"`
		SpeakingCount  int      `json:"speakingCount"`
		Difficulty     string   `json:"difficulty"`
		Points         *float64 `json:"points"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	if strings.TrimSpace(in.Topic) == "" {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "A topic is required")
		return
	}
	points := 1.0
	if in.Points != nil && *in.Points > 0 {
		points = *in.Points
	}
	questions := make([]map[string]any, 0)
	order := 1
	add := func(m map[string]any) {
		m["order"] = order
		m["points"] = points
		order++
		questions = append(questions, m)
	}
	for i := 0; i < in.MCQCount; i++ {
		add(map[string]any{
			"type": "MCQ", "prompt": fmt.Sprintf("%s — multiple choice question %d", in.Topic, i+1),
			"options":          []map[string]any{{"id": "a", "text": "Option A"}, {"id": "b", "text": "Option B"}, {"id": "c", "text": "Option C"}, {"id": "d", "text": "Option D"}},
			"correctOptionIds": []string{"a"},
		})
	}
	for i := 0; i < in.CodingCount; i++ {
		add(map[string]any{
			"type": "CODING", "prompt": fmt.Sprintf("%s — coding problem %d", in.Topic, i+1), "starterCode": "",
			"testcases": []map[string]any{{"input": "", "expectedOutput": "", "isHidden": false, "timeoutMs": 2000}},
		})
	}
	for i := 0; i < in.SQLCount; i++ {
		add(map[string]any{
			"type": "SQL", "prompt": fmt.Sprintf("%s — SQL task %d", in.Topic, i+1),
			"config":    map[string]any{"ddl": "CREATE TABLE sample (id INT, name TEXT);"},
			"testcases": []map[string]any{{"input": "INSERT INTO sample VALUES (1, 'x');", "expectedOutput": "", "isHidden": false, "timeoutMs": 5000}},
		})
	}
	for i := 0; i < in.EssayCount; i++ {
		add(map[string]any{"type": "ESSAY", "prompt": fmt.Sprintf("%s — essay prompt %d", in.Topic, i+1), "wordLimit": 500})
	}
	for i := 0; i < in.FillCount; i++ {
		add(map[string]any{"type": "FILL", "prompt": fmt.Sprintf("%s — fill in the blanks %d", in.Topic, i+1), "clozeTemplate": "____", "blanks": []string{"answer"}})
	}
	for i := 0; i < in.ReadingCount; i++ {
		add(map[string]any{"type": "READING", "prompt": fmt.Sprintf("%s — reading passage %d", in.Topic, i+1)})
	}
	for i := 0; i < in.ListeningCount; i++ {
		add(map[string]any{"type": "LISTENING", "prompt": fmt.Sprintf("%s — listening question %d", in.Topic, i+1), "options": []map[string]any{{"id": "a", "text": "A"}, {"id": "b", "text": "B"}}, "correctOptionIds": []string{"a"}})
	}
	for i := 0; i < in.SpeakingCount; i++ {
		add(map[string]any{"type": "SPEAKING", "prompt": fmt.Sprintf("%s — speaking prompt %d", in.Topic, i+1), "maxDurationSec": 120})
	}
	if len(questions) == 0 {
		writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", "At least one question type must be requested")
		return
	}
	writeOK(w, questions)
}

func (s *Server) generateQuestionPool(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Topic        string   `json:"topic"`
		Count        int      `json:"count"`
		Difficulties []string `json:"difficulties"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	if in.Count < 1 {
		in.Count = 5
	}
	if len(in.Difficulties) == 0 {
		in.Difficulties = []string{models.DifficultyVeryEasy, models.DifficultyEasy, models.DifficultyMedium, models.DifficultyHard}
	}
	created := 0
	for _, d := range in.Difficulties {
		for i := 0; i < in.Count; i++ {
			p := models.QuestionPool{ID: newID(), Topic: in.Topic, Difficulty: d, IsUsed: false, Data: jsonValue(map[string]any{
				"type": "MCQ", "prompt": fmt.Sprintf("%s (difficulty: %s, #%d)", in.Topic, d, i+1),
				"options": []map[string]any{{"id": "a", "text": "A"}, {"id": "b", "text": "B"}}, "correctOptionIds": []string{"a"},
			})}
			if err := s.DB.Create(&p).Error; err == nil {
				created++
			}
		}
	}
	writeOK(w, map[string]any{"message": "Generation completed", "details": map[string]any{"created": created}})
}

// ---------------- Adaptive ----------------

func (s *Server) nextAdaptiveQuestion(w http.ResponseWriter, r *http.Request) {
	examID := chi.URLParam(r, "examId")
	studentID := userID(r)
	var exam models.Exam
	if err := s.DB.First(&exam, "id = ?", examID).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Exam not found")
		return
	}
	var attempt models.Attempt
	if err := s.DB.Where("exam_id = ? AND student_id = ?", examID, studentID).Order("attempt_no DESC").First(&attempt).Error; err != nil {
		writeError(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Attempt not found")
		return
	}
	var session models.DynamicExamSession
	if err := s.DB.Where("student_id = ? AND exam_id = ?", studentID, examID).First(&session).Error; err != nil {
		session = models.DynamicExamSession{ID: newID(), StudentID: studentID, ExamID: examID, CurrentDifficulty: models.DifficultyMedium}
		s.DB.Create(&session)
	}
	limit := 5
	if exam.DynamicQuestionCount != nil {
		limit = *exam.DynamicQuestionCount
	}
	var assigned []string
	if !attempt.OrderMap.IsEmpty() {
		_ = json.Unmarshal(attempt.OrderMap, &assigned)
	}
	if len(assigned) >= limit {
		writeOK(w, map[string]any{"finished": true, "message": "You have completed the required number of questions."})
		return
	}
	var questions []models.Question
	s.DB.Where("exam_id = ?", examID).Order("\"order\" ASC").Find(&questions)
	assignedSet := map[string]bool{}
	for _, id := range assigned {
		assignedSet[id] = true
	}
	var next *models.Question
	for i := range questions {
		if !assignedSet[questions[i].ID] {
			next = &questions[i]
			break
		}
	}
	if next == nil {
		writeOK(w, map[string]any{"finished": true, "message": "You have completed the required number of questions."})
		return
	}
	assigned = append(assigned, next.ID)
	s.DB.Model(&models.Attempt{}).Where("id = ?", attempt.ID).Update("order_map", jsonValue(assigned))
	s.DB.Model(&models.DynamicExamSession{}).Where("id = ?", session.ID).Updates(map[string]any{"questions_answered": len(assigned), "history": jsonValue(assigned)})
	m := toMap(next)
	delete(m, "correctOptionIds")
	delete(m, "blanks")
	if next.Type != models.QTypeCoding && next.Type != models.QTypeSQL {
		delete(m, "testcases")
	}
	writeOK(w, map[string]any{"finished": false, "question": m})
}

// ---------------- LeetCode ----------------

const leetcodeQuery = `query getUserProfile($username: String!) {
  matchedUser(username: $username) {
    username
    submitStats: submitStatsGlobal { acSubmissionNum { difficulty count submissions } }
  }
  userContestRanking(username: $username) {
    attendedContestsCount rating globalRanking topPercentage
  }
}`

func fetchLeetcode(username string) (map[string]any, error) {
	body, _ := json.Marshal(map[string]any{"query": leetcodeQuery, "variables": map[string]any{"username": username}})
	req, _ := http.NewRequest(http.MethodPost, "https://leetcode.com/graphql", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", "Mozilla/5.0")
	req.Header.Set("Referer", "https://leetcode.com")
	client := &http.Client{Timeout: 12 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	var parsed struct {
		Data struct {
			MatchedUser struct {
				SubmitStats struct {
					ACSubmissionNum []struct {
						Difficulty string `json:"difficulty"`
						Count      int    `json:"count"`
					} `json:"acSubmissionNum"`
				} `json:"submitStats"`
			} `json:"matchedUser"`
			UserContestRanking *struct {
				AttendedContestsCount int     `json:"attendedContestsCount"`
				Rating                float64 `json:"rating"`
				GlobalRanking         int     `json:"globalRanking"`
				TopPercentage         float64 `json:"topPercentage"`
			} `json:"userContestRanking"`
		} `json:"data"`
	}
	if err := json.Unmarshal(raw, &parsed); err != nil {
		return nil, err
	}
	if parsed.Data.MatchedUser.SubmitStats.ACSubmissionNum == nil {
		return nil, fmt.Errorf("user not found")
	}
	counts := map[string]int{}
	for _, e := range parsed.Data.MatchedUser.SubmitStats.ACSubmissionNum {
		counts[e.Difficulty] = e.Count
	}
	stats := map[string]any{
		"easy": counts["Easy"], "medium": counts["Medium"], "hard": counts["Hard"], "total": counts["All"],
		"lastUpdated": time.Now(),
	}
	if c := parsed.Data.UserContestRanking; c != nil {
		stats["contest"] = map[string]any{"attended": c.AttendedContestsCount, "rating": math.Round(c.Rating), "globalRanking": c.GlobalRanking, "topPercentage": c.TopPercentage}
	} else {
		stats["contest"] = nil
	}
	return stats, nil
}

func (s *Server) leetcodeSync(w http.ResponseWriter, r *http.Request) {
	var in struct {
		UserID string `json:"userId"`
	}
	_ = decodeJSONNoFail(r, &in)
	q := s.DB.Where("leetcode_id IS NOT NULL AND leetcode_id <> ''")
	if in.UserID != "" {
		q = q.Where("id = ?", in.UserID)
	}
	var users []models.User
	q.Find(&users)
	result := map[string]any{"total": len(users), "success": 0, "failed": 0, "errors": []string{}}
	errs := []string{}
	for _, u := range users {
		if u.LeetcodeID == nil {
			continue
		}
		stats, err := fetchLeetcode(*u.LeetcodeID)
		if err != nil {
			result["failed"] = result["failed"].(int) + 1
			errs = append(errs, "Failed to fetch data for user "+*u.LeetcodeID)
			continue
		}
		s.DB.Model(&models.User{}).Where("id = ?", u.ID).Update("leetcode_stats", jsonValue(stats))
		result["success"] = result["success"].(int) + 1
	}
	result["errors"] = errs
	writeOK(w, result)
}

func (s *Server) leetcodeStats(w http.ResponseWriter, r *http.Request) {
	var users []models.User
	s.DB.Where("leetcode_id IS NOT NULL AND leetcode_id <> ''").Find(&users)
	rows := make([]map[string]any, 0, len(users))
	for _, u := range users {
		rows = append(rows, map[string]any{"id": u.ID, "name": u.Name, "reg_no": u.RegNo, "leetcodeId": u.LeetcodeID, "leetcodeStats": rawJSON(u.LeetcodeStats)})
	}
	writeOK(w, rows)
}

// ---------------- System resources ----------------

func (s *Server) systemResources(w http.ResponseWriter, r *http.Request) {
	hostname, _ := os.Hostname()
	memTotal, memAvailable := readMeminfo()
	load := readLoadavg()
	var fs syscall.Statfs_t
	_ = syscall.Statfs("/", &fs)
	diskTotal := fs.Blocks * uint64(fs.Bsize)
	diskFree := fs.Bavail * uint64(fs.Bsize)
	diskUsed := diskTotal - diskFree
	fmt.Println(runtime.Version())
	writeOK(w, map[string]any{
		"cpu": map[string]any{
			"manufacturer": runtime.GOARCH, "brand": runtime.GOOS, "cores": runtime.NumCPU(),
			"physicalCores": runtime.NumCPU(), "processors": runtime.NumCPU(), "speed": "Unknown",
			"usage": cpuUsage(load[0]), "load": load,
		},
		"memory": map[string]any{
			"total": memTotal, "used": memTotal - memAvailable, "free": memAvailable, "active": memTotal - memAvailable,
			"available": memAvailable, "usage": percent(memTotal-memAvailable, memTotal), "swapTotal": 0, "swapUsed": 0, "swapFree": 0,
		},
		"disk": []map[string]any{{
			"total": diskTotal, "used": diskUsed, "free": diskFree, "usage": percent(diskUsed, diskTotal),
			"filesystem": "/", "type": "local",
		}},
		"network": []map[string]any{}, "uptime": time.Since(processStart).Seconds(),
		"platform": runtime.GOOS + "/" + runtime.GOARCH, "hostname": hostname, "timestamp": time.Now(),
	})
}

var processStart = time.Now()

func percent(used, total uint64) float64 {
	if total == 0 {
		return 0
	}
	return float64(used) / float64(total) * 100
}

func cpuUsage(load float64) float64 {
	cores := float64(runtime.NumCPU())
	if cores == 0 {
		return 0
	}
	return math.Min(100, load/cores*100)
}

func readMeminfo() (total, available uint64) {
	data, err := os.ReadFile("/proc/meminfo")
	if err != nil {
		return 0, 0
	}
	for _, line := range strings.Split(string(data), "\n") {
		fields := strings.Fields(line)
		if len(fields) < 2 {
			continue
		}
		v, _ := strconv.ParseUint(fields[1], 10, 64)
		switch fields[0] {
		case "MemTotal:":
			total = v * 1024
		case "MemAvailable:":
			available = v * 1024
		}
	}
	return
}

func readLoadavg() []float64 {
	data, err := os.ReadFile("/proc/loadavg")
	if err != nil {
		return []float64{0, 0, 0}
	}
	fields := strings.Fields(string(data))
	out := make([]float64, 3)
	for i := 0; i < 3 && i < len(fields); i++ {
		out[i], _ = strconv.ParseFloat(fields[i], 64)
	}
	return out
}
