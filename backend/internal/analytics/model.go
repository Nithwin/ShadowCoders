package analytics

type OverviewMetrics struct {
	TotalUsers          int64   `json:"totalUsers"`
	TotalExams          int64   `json:"totalExams"`
	TotalSubmissions    int64   `json:"totalSubmissions"`
	TotalStudents       int64   `json:"totalStudents"`
	UsersThisWeek       int64   `json:"usersThisWeek"`
	ExamsThisWeek       int64   `json:"examsThisWeek"`
	SubmissionsThisWeek int64   `json:"submissionsThisWeek"`
	UserGrowth          float64 `json:"userGrowth"`
	ExamGrowth          float64 `json:"examGrowth"`
	SubmissionGrowth    float64 `json:"submissionGrowth"`
	AvgCompletionTime   float64 `json:"avgCompletionTime"`
}

type RecentActivityItem struct {
	ID          string  `json:"id"`
	StudentName string  `json:"studentName"`
	ExamTitle   string  `json:"examTitle"`
	Score       float64 `json:"score"`
	MaxScore    float64 `json:"maxScore"`
	Percentage  float64 `json:"percentage"`
	SubmittedAt any     `json:"submittedAt"`
}

type DashboardOverviewResponse struct {
	Overview       OverviewMetrics      `json:"overview"`
	RecentActivity []RecentActivityItem `json:"recentActivity"`
}

type LeaderboardEntry struct {
	Rank         int     `json:"rank"`
	StudentID    string  `json:"studentId"`
	StudentName  string  `json:"studentName"`
	StudentEmail string  `json:"studentEmail"`
	StudentRegNo *string `json:"studentRegNo"`
	PictureUrl   *string `json:"pictureUrl"`
	TotalExams   int64   `json:"totalExams"`
	AverageScore float64 `json:"averageScore"`
}
