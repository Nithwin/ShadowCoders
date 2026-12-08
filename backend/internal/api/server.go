package api

import (
	"context"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"backend/internal/cache"
	"backend/internal/config"
	"backend/pkg/jwt"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"gorm.io/gorm"
)

// Server holds shared dependencies for all HTTP handlers.
type Server struct {
	DB    *gorm.DB
	Cfg   config.Config
	Cache *cache.Client
}

type chiRouter = chi.Router

func chiNewRouter() *chi.Mux { return chi.NewRouter() }

func NewServer(db *gorm.DB, cfg config.Config, cacheClient *cache.Client) *Server {
	return &Server{DB: db, Cfg: cfg, Cache: cacheClient}
}

func (s *Server) Router() http.Handler { return s.routes() }

func (s *Server) routes() http.Handler {
	r := chiNewRouter()

	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(recoverer)
	r.Use(s.requestLogger)
	r.Use(secureHeaders)
	r.Use(s.cors)
	r.Use(middleware.Timeout(30 * time.Second))
	r.Use(s.rateLimitRedis(100, 15*time.Minute))

	r.Get("/healthz", s.health)

	static := http.StripPrefix("/uploads/", http.FileServer(http.Dir(s.Cfg.UploadsDir)))
	r.Handle("/uploads/*", static)

	// Mount the API under /api/v1 (frontend) and /api (legacy compatibility).
	r.Route("/api/v1", s.apiRoutes)
	r.Route("/api", s.apiRoutes)

	return r
}

func (s *Server) apiRoutes(r chiRouter) {
	r.Get("/healthz", s.health)
	r.Get("/test-cors", func(w http.ResponseWriter, r *http.Request) {
		writeOK(w, map[string]any{"message": "CORS test successful", "origin": r.Header.Get("Origin"), "timestamp": time.Now()})
	})

	// ---- public / auth ----
	r.Post("/auth/register", s.register)
	r.Post("/auth/login", s.login)
	r.Post("/auth/refresh", s.refresh)
	r.Post("/auth/logout", s.logout)
	r.Get("/users/{id}/picture", s.getUserPicture)

	// ---- authenticated ----
	r.Group(func(r chiRouter) {
		r.Use(s.authRequired)
		r.Get("/auth/me", s.me)
		r.Patch("/auth/me", s.updateMe)
		r.Post("/auth/change-password", s.changePassword)
		r.Post("/auth/me/picture", s.uploadProfilePicture)

		r.Get("/settings", s.getSettings)
		r.Put("/settings", s.updateSettings)

		r.Get("/notifications", s.listNotifications)
		r.Put("/notifications/{id}/read", s.markNotificationRead)
		r.Put("/notifications/read-all", s.markAllNotificationsRead)

		// student exam/attempt surface
		r.Get("/student/exams", s.listStudentExams)
		r.Get("/student/exams/{examId}", s.getExamForStudent)
		r.Post("/student/exams/{examId}/start", s.startAttempt)
		r.Get("/student/exams/{examId}/leaderboard", s.examLeaderboard)
		r.Get("/student/attempts", s.listStudentAttempts)
		r.Get("/student/attempts/{attemptId}", s.getAttemptDetails)
		r.Get("/student/attempts/{attemptId}/question/{questionId}", s.getAttemptQuestion)
		r.Get("/student/attempts/{attemptId}/results", s.getAttemptResults)
		r.Post("/student/attempts/{attemptId}/responses", s.submitResponse)
		r.Post("/student/attempts/{attemptId}/submit", s.submitAttempt)
		r.Post("/student/attempts/{attemptId}/run-code", s.runAttemptCode)

		r.Get("/student/analytics/insights", s.studentInsights)
		r.Get("/student/activity", s.studentActivity)
		r.Get("/student/stats", s.studentStats)

		r.Get("/adaptive/{examId}/next-question", s.nextAdaptiveQuestion)

		r.Post("/student/assets", s.createStudentAsset)
		r.Post("/execution/run", s.runCode)
		r.Post("/proctoring/events", s.recordProctoringEvent)
		r.Get("/proctoring/events/{attemptId}", s.listProctoringEvents)
		r.Get("/proctoring/stats/{attemptId}", s.proctoringStats)
		r.Get("/proctoring/recent/{attemptId}", s.recentProctoringEvents)
		r.Post("/reports", s.createReport)

		// ---- staff/admin ----
		r.Group(func(r chiRouter) {
			r.Use(requireStaff)
			r.Get("/users", s.listUsers)
			r.Post("/users", s.createUser)
			r.Get("/users/{id}", s.getUser)
			r.Put("/users/{id}", s.updateUser)
			r.Delete("/users/{id}", s.deleteUser)

			r.Post("/admin/exams", s.createExam)
			r.Get("/admin/exams", s.listExams)
			r.Get("/admin/exams/stats", s.examStats)
			r.Get("/admin/exams/{examId}", s.getExam)
			r.Put("/admin/exams/{examId}", s.updateExam)
			r.Delete("/admin/exams/{examId}", s.deleteExam)
			r.Post("/admin/exams/{examId}/assign", s.assignExam)
			r.Delete("/admin/exams/{examId}/assignments/{assignmentId}", s.deleteAssignment)
			r.Post("/admin/exams/{examId}/publish", s.publishExam)
			r.Post("/admin/exams/{examId}/generate", s.generateExam)
			r.Patch("/admin/exams/{examId}/release-results", s.releaseResults)
			r.Get("/admin/exams/{examId}/export", s.exportExamResults)

			r.Get("/admin/exams/{examId}/questions", s.listExamQuestions)
			r.Post("/admin/exams/{examId}/questions", s.addQuestions)
			r.Put("/admin/questions/{questionId}", s.updateQuestion)
			r.Delete("/admin/questions/{questionId}", s.deleteQuestion)

			r.Get("/admin/exams/{examId}/sections", s.listSections)
			r.Post("/admin/exams/{examId}/sections", s.createSection)
			r.Post("/admin/sections/{sectionId}/questions", s.addQuestionsToSection)
			r.Put("/admin/sections/{sectionId}", s.updateSection)
			r.Delete("/admin/sections/{sectionId}", s.deleteSection)
			r.Delete("/admin/sections/{sectionId}/questions/{questionId}", s.removeQuestionFromSection)

			r.Get("/admin/attempts/exam/{examId}", s.listAttemptsForExam)
			r.Get("/admin/attempts/{attemptId}", s.getAttemptForAdmin)
			r.Post("/admin/attempts/reset", s.resetAttempts)
			r.Post("/admin/attempts/resume", s.resumeAttempts)
			r.Post("/admin/attempts/{attemptId}/force-submit", s.forceSubmitAttempt)
			r.Post("/admin/attempts/{attemptId}/re-evaluate", s.reevaluateAttempt)
			r.Post("/admin/attempts/{attemptId}/apply-reevaluation", s.applyReevaluation)

			r.Get("/admin/exams/{examId}/analytics", s.examAnalytics)
			r.Get("/admin/exams/{examId}/analytics/statistics", s.examStatistics)
			r.Get("/admin/exams/{examId}/analytics/questions", s.questionMetrics)
			r.Get("/admin/exams/{examId}/analytics/trends", s.performanceTrends)
			r.Get("/admin/exams/{examId}/analytics/time", s.timeAnalysis)
			r.Get("/admin/analytics/leaderboard", s.globalLeaderboard)
			r.Get("/admin/analytics/overview", s.dashboardOverview)

			r.Post("/admin/exams/{examId}/template", s.createTemplateFromExam)
			r.Post("/admin/templates/{templateId}/exam", s.createExamFromTemplate)
			r.Get("/admin/templates", s.listTemplates)
			r.Get("/admin/templates/{templateId}", s.getTemplate)
			r.Delete("/admin/templates/{templateId}", s.deleteTemplate)

			r.Post("/admin/ai/generate-questions", s.aiGenerateQuestions)
			r.Post("/generation/pool/bulk", s.generateQuestionPool)
			r.Post("/grading/essay", s.gradeEssay)
			r.Get("/queue/status", s.queueStatus)
			r.Put("/grading/response/{responseId}/override", s.overrideGrade)
			r.Post("/admin/responses/{responseId}/evaluate", s.createEvaluation)

			r.Post("/leetcode/sync", s.leetcodeSync)
			r.Get("/leetcode/stats", s.leetcodeStats)

			r.Get("/reports", s.listReports)
			r.Patch("/reports/{reportId}/status", s.updateReportStatus)

			r.Get("/admin/rubrics", s.listRubrics)
			r.Post("/admin/rubrics", s.createRubric)
			r.Get("/admin/rubrics/{rubricId}", s.getRubric)
			r.Put("/admin/rubrics/{rubricId}", s.updateRubric)
			r.Delete("/admin/rubrics/{rubricId}", s.deleteRubric)

			r.Post("/admin/assets", s.createAdminAsset)
		})
	})
}

func (s *Server) health(w http.ResponseWriter, r *http.Request) {
	sqlDB, err := s.DB.DB()
	if err != nil || sqlDB.Ping() != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]any{"status": "unhealthy", "database": map[string]any{"connected": false}})
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()
	redisConnected := s.Cache != nil && s.Cache.Healthy(ctx)
	writeOK(w, map[string]any{
		"status":   "healthy",
		"database": map[string]any{"connected": true, "timestamp": time.Now()},
		"redis":    map[string]any{"connected": redisConnected},
	})
}

func (s *Server) requestLogger(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		ww := middleware.NewWrapResponseWriter(w, r.ProtoMajor)
		next.ServeHTTP(ww, r)
		elapsed := time.Since(start)
		args := []any{
			"method", r.Method,
			"path", r.URL.Path,
			"status", ww.Status(),
			"ms", elapsed.Milliseconds(),
			"bytes", ww.BytesWritten(),
			"request_id", middleware.GetReqID(r.Context()),
		}
		if uid := userID(r); uid != "" {
			args = append(args, "user_id", uid)
		}
		if ww.Status() >= 500 {
			slog.Error("request", args...)
			return
		}
		slog.Info("request", args...)
	})
}

func recoverer(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if rec := recover(); rec != nil {
				slog.Error("panic", "error", rec)
				writeError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "An unexpected error occurred")
			}
		}()
		next.ServeHTTP(w, r)
	})
}

func (s *Server) cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		allowed := origin != "" && (containsString(s.Cfg.CORSOrigins, origin) || isLocalOrigin(origin))
		if allowed {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Vary", "Origin")
			w.Header().Set("Access-Control-Allow-Credentials", "true")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, Idempotency-Key")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func isLocalOrigin(origin string) bool {
	for _, p := range []string{"http://localhost", "http://127.0.0.1", "http://192.168.", "http://10.", "https://localhost"} {
		if strings.HasPrefix(origin, p) {
			return true
		}
	}
	return false
}

func (s *Server) authRequired(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		auth := r.Header.Get("Authorization")
		if !strings.HasPrefix(auth, "Bearer ") {
			writeError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized")
			return
		}
		claims, err := jwt.ValidateAccessToken(strings.TrimPrefix(auth, "Bearer "))
		if err != nil {
			writeError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized")
			return
		}
		ctx := context.WithValue(r.Context(), ctxUserID, claims.UserID)
		ctx = context.WithValue(ctx, ctxRole, claims.Role)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func requireStaff(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ro := role(r)
		if ro != "STAFF" && ro != "ADMIN" {
			writeError(w, http.StatusForbidden, "FORBIDDEN", "Forbidden")
			return
		}
		next.ServeHTTP(w, r)
	})
}

// rateLimit is a small fixed-window limiter keyed by client IP.
func secureHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		w.Header().Set("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()")
		next.ServeHTTP(w, r)
	})
}

func (s *Server) rateLimitRedis(max int, window time.Duration) func(http.Handler) http.Handler {
	type bucket struct {
		count int
		reset time.Time
	}
	var mu sync.Mutex
	buckets := map[string]*bucket{}

	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.Method == http.MethodOptions ||
				strings.Contains(r.URL.Path, "/student/attempts/") ||
				strings.Contains(r.URL.Path, "/proctoring/") {
				next.ServeHTTP(w, r)
				return
			}

			ip := r.RemoteAddr
			if s.Cache != nil {
				ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
				count, ttl, err := s.Cache.AllowIncrement(ctx, "ratelimit:"+ip, window)
				cancel()
				if err == nil {
					if count > int64(max) {
						w.Header().Set("Retry-After", strconv.Itoa(int(ttl.Seconds())))
						writeError(w, http.StatusTooManyRequests, "TOO_MANY_REQUESTS", "Too many requests, please try again later.")
						return
					}
					next.ServeHTTP(w, r)
					return
				}
			}

			mu.Lock()
			b, ok := buckets[ip]
			if !ok || time.Now().After(b.reset) {
				b = &bucket{reset: time.Now().Add(window)}
				buckets[ip] = b
			}
			b.count++
			limited := b.count > max
			mu.Unlock()
			if limited {
				writeError(w, http.StatusTooManyRequests, "TOO_MANY_REQUESTS", "Too many requests, please try again later.")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}
