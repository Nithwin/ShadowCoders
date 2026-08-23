package cache

import (
	"context"
	"fmt"
	"os"
	"time"

	"github.com/redis/go-redis/v9"
)

type RedisCache struct {
	client *redis.Client
	ctx    context.Context
}

var GlobalCache *RedisCache

func InitRedis() *RedisCache {
	addr := getEnv("REDIS_ADDR", "127.0.0.1:6379")
	password := getEnv("REDIS_PASSWORD", "")

	rdb := redis.NewClient(&redis.Options{
		Addr:     addr,
		Password: password,
		DB:       0, // default DB
	})

	ctx := context.Background()

	// Ping Redis server to verify connectivity
	_, err := rdb.Ping(ctx).Result()
	if err != nil {
		fmt.Printf("⚠️ Redis server connection failed (%v) — Application will run with direct PostgreSQL fallback.\n", err)
	} else {
		fmt.Println("⚡ Connected to Redis Caching Server successfully!")
	}

	GlobalCache = &RedisCache{
		client: rdb,
		ctx:    ctx,
	}

	return GlobalCache
}

// Get retrieves cached JSON string by key
func (c *RedisCache) Get(key string) (string, error) {
	if c == nil || c.client == nil {
		return "", fmt.Errorf("redis cache unavailable")
	}

	val, err := c.client.Get(c.ctx, key).Result()
	if err == redis.Nil {
		return "", fmt.Errorf("cache miss")
	} else if err != nil {
		return "", err
	}

	return val, nil
}

// Set stores JSON string in Redis with a TTL (expiration duration)
func (c *RedisCache) Set(key string, value string, ttl time.Duration) error {
	if c == nil || c.client == nil {
		return nil
	}

	return c.client.Set(c.ctx, key, value, ttl).Err()
}

// Del deletes key from Redis
func (c *RedisCache) Del(key string) error {
	if c == nil || c.client == nil {
		return nil
	}

	return c.client.Del(c.ctx, key).Err()
}

// FlushPrefix deletes all keys matching a prefix (e.g. "exams:*")
func (c *RedisCache) FlushPrefix(prefix string) error {
	if c == nil || c.client == nil {
		return nil
	}

	keys, err := c.client.Keys(c.ctx, prefix+"*").Result()
	if err != nil || len(keys) == 0 {
		return nil
	}

	return c.client.Del(c.ctx, keys...).Err()
}

func getEnv(key, fallback string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return fallback
}
