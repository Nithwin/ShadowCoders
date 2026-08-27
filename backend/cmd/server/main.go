package main

import (
	"backend/internal/auth"
	"backend/internal/router"
	"backend/pkg/database"
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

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

	port := os.Getenv("PORT")

	server := &http.Server{
		Addr:    fmt.Sprintf(":%s", port),
		Handler: mux,
	}

	fmt.Println("Server running in localhost:", port)

	ctx, stop := signal.NotifyContext(
		context.Background(),
		os.Interrupt,
		syscall.SIGTERM,
	)
	defer stop()

	go func() {
		if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("listen: %s\n", err)
		}
	}()

	<-ctx.Done()

	shutDownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	if err = server.Shutdown(shutDownCtx); err != nil {
		log.Fatal("Server Shutdown:", err)
	}
}
