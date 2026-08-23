package main

import (
	"backend/internal/attempts"
	"backend/internal/auth"
	"backend/internal/exams"
	"backend/pkg/database"
	"encoding/json"
	"fmt"
	"time"

	"golang.org/x/crypto/bcrypt"
)

func main() {
	// 1. Connect to PostgreSQL
	db, err := database.ConnectDB()
	if err != nil {
		panic(err)
	}

	// 2. Auto-migrate tables
	err = db.AutoMigrate(
		&auth.User{},
		&auth.RefreshToken{},
		&exams.Exam{},
		&exams.Question{},
		&attempts.Attempt{},
		&attempts.Response{},
	)
	if err != nil {
		panic(err)
	}

	// 3. Create or Update Admin User
	adminEmail := "admin@admin.com"
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte("admin"), bcrypt.DefaultCost)
	if err != nil {
		panic(err)
	}

	var adminUser auth.User
	err = db.Where("email = ?", adminEmail).First(&adminUser).Error
	if err != nil {
		adminUser = auth.User{
			Email:    adminEmail,
			Password: string(hashedPassword),
			Name:     "System Administrator",
			Role:     "ADMIN",
			RegNo:    "ADMIN001",
		}
		if err := db.Create(&adminUser).Error; err != nil {
			panic(fmt.Sprintf("Failed to create admin user: %v", err))
		}
		fmt.Println("✅ Created Admin User: admin@admin.com / admin")
	} else {
		adminUser.Role = "ADMIN"
		adminUser.Password = string(hashedPassword)
		db.Save(&adminUser)
		fmt.Println("✅ Updated existing Admin User: admin@admin.com / admin")
	}

	// 4. Create Sample Exam if not exists
	var existingExam exams.Exam
	err = db.Where("title = ?", "Data Structures & Algorithms Midterm Exam 2026").First(&existingExam).Error
	if err == nil {
		fmt.Println("✅ Sample exam already exists:", existingExam.ID)
		return
	}

	desc := "Comprehensive exam testing Binary Search Trees, Time Complexity, and Algorithm Design."
	maxAtt := 3
	maxTab := 5

	sampleExam := exams.Exam{
		Title:              "Data Structures & Algorithms Midterm Exam 2026",
		Description:        &desc,
		StartAt:            time.Now().Add(-1 * time.Hour), // LIVE now
		EndAt:              time.Now().Add(7 * 24 * time.Hour),
		DurationMins:       60,
		TimingMode:         "OVERALL_ONLY",
		SectionLockPolicy:  "NONE",
		RandomizeQuestions: false,
		Status:             "PUBLISHED",
		MaxAttempts:        &maxAtt,
		MaxTabSwitches:     &maxTab,
		ReleaseResults:     true,
		EnableProctoring:   false,
	}

	if err := db.Create(&sampleExam).Error; err != nil {
		panic(fmt.Sprintf("Failed to create sample exam: %v", err))
	}
	fmt.Println("✅ Created Sample Exam ID:", sampleExam.ID)

	// 5. Add Sample Questions to the Exam
	// Q1: MCQ Question
	mcqOptions, _ := json.Marshal([]map[string]string{
		{"id": "opt1", "text": "O(N log N)"},
		{"id": "opt2", "text": "O(N^2)"},
		{"id": "opt3", "text": "O(N)"},
		{"id": "opt4", "text": "O(1)"},
	})
	mcqCorrect, _ := json.Marshal([]string{"opt2"})
	optsStr := string(mcqOptions)
	corrStr := string(mcqCorrect)
	q1Prompt := "What is the worst-case time complexity of QuickSort?"

	q1 := exams.Question{
		ExamID:           &sampleExam.ID,
		Order:            1,
		Type:             "MCQ",
		Points:           5.0,
		Difficulty:       "MEDIUM",
		Prompt:           &q1Prompt,
		Options:          &optsStr,
		CorrectOptionIds: &corrStr,
	}
	db.Create(&q1)

	// Q2: CODING Question
	starterCode := "package main\n\nimport \"fmt\"\n\nfunc main() {\n    fmt.Println(\"Hello, World!\")\n}"
	testcases, _ := json.Marshal([]map[string]string{
		{"input": "5", "expectedOutput": "5"},
	})
	tcStr := string(testcases)
	q2Prompt := "Write a Go function to compute the Nth Fibonacci number."

	q2 := exams.Question{
		ExamID:      &sampleExam.ID,
		Order:       2,
		Type:        "CODING",
		Points:      15.0,
		Difficulty:  "HARD",
		Prompt:      &q2Prompt,
		StarterCode: &starterCode,
		Testcases:   &tcStr,
	}
	db.Create(&q2)

	// Q3: ESSAY Question
	wordLimit := 300
	q3Prompt := "Explain the difference between a Process and a Thread in Operating Systems."

	q3 := exams.Question{
		ExamID:     &sampleExam.ID,
		Order:      3,
		Type:       "ESSAY",
		Points:     10.0,
		Difficulty: "EASY",
		Prompt:     &q3Prompt,
		WordLimit:  &wordLimit,
	}
	db.Create(&q3)

	fmt.Println("✅ Added 3 Sample Questions (MCQ, CODING, ESSAY) to Exam:", sampleExam.ID)
}
