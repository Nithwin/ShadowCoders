package main

import (
	"backend/internal/auth"
	"backend/internal/router"
	"backend/pkg/database"
	"fmt"
	"log"
	"net/http"

	"github.com/joho/godotenv"
)

func main() {
	err := godotenv.Load(".env")
	if err != nil {
		log.Fatal("Error loading .env file")
	}

	db, err := database.ConnectDB()
	if err != nil {
		fmt.Println("Error connecting to database")
		panic(err)
	}

	err = db.AutoMigrate(
		&auth.User{})

	fmt.Println("Table migrated")

	if err != nil {
		fmt.Println("Error auto-migrating database")
		panic(err)
	}

	mux := http.NewServeMux()

	router.RegisterRoutes(mux, db)

	fmt.Println("Server running in localhost:8080")
	if err := http.ListenAndServe(":8080", mux); err != nil {
		panic(err)
	}

}
