# syntax=docker/dockerfile:1

FROM golang:1.27-alpine AS builder
WORKDIR /src

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/exam-api ./cmd/server

FROM alpine:3.22
RUN apk add --no-cache ca-certificates tzdata python3 nodejs gcc g++ musl-dev openjdk17-jdk \
    && addgroup -S app && adduser -S app -G app
WORKDIR /app
COPY --from=builder /out/exam-api /app/exam-api
RUN mkdir -p /app/uploads && chown -R app:app /app
USER app
EXPOSE 8080
ENTRYPOINT ["/app/exam-api"]
