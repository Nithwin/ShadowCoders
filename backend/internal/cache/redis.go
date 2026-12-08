package cache

import (
	"context"
	"fmt"
	"strconv"
	"time"

	"backend/internal/config"

	"github.com/redis/go-redis/v9"
)

// Client wraps Redis with the small set of primitives used by the API. It is
// safe to leave nil; every helper degrades to a no-op or in-memory fallback.
type Client struct {
	rdb *redis.Client
}

// Connect opens a Redis connection and verifies it with PING.
func Connect(cfg config.Config) (*Client, error) {
	addr := cfg.RedisAddr
	if cfg.RedisURL != "" {
		opts, err := redis.ParseURL(cfg.RedisURL)
		if err != nil {
			return nil, fmt.Errorf("parse REDIS_URL: %w", err)
		}
		addr = opts.Addr
		opts.Password = cfg.RedisPassword
		opts.DB = cfg.RedisDB
		rdb := redis.NewClient(opts)
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		if err := rdb.Ping(ctx).Err(); err != nil {
			_ = rdb.Close()
			return nil, fmt.Errorf("ping redis: %w", err)
		}
		return &Client{rdb: rdb}, nil
	}

	rdb := redis.NewClient(&redis.Options{
		Addr:     addr,
		Password: cfg.RedisPassword,
		DB:       cfg.RedisDB,
	})
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	if err := rdb.Ping(ctx).Err(); err != nil {
		_ = rdb.Close()
		return nil, fmt.Errorf("ping redis: %w", err)
	}
	return &Client{rdb: rdb}, nil
}

// Close releases the underlying connection pool.
func (c *Client) Close() error {
	if c == nil || c.rdb == nil {
		return nil
	}
	return c.rdb.Close()
}

// Healthy reports whether Redis responds to PING.
func (c *Client) Healthy(ctx context.Context) bool {
	if c == nil || c.rdb == nil {
		return false
	}
	return c.rdb.Ping(ctx).Err() == nil
}

// AllowIncrement performs a fixed-window increment and returns the new count and
// remaining TTL. Redis is authoritative for the window.
func (c *Client) AllowIncrement(ctx context.Context, key string, window time.Duration) (int64, time.Duration, error) {
	if c == nil || c.rdb == nil {
		return 0, 0, fmt.Errorf("redis unavailable")
	}
	pipe := c.rdb.TxPipeline()
	incr := pipe.Incr(ctx, key)
	pipe.Expire(ctx, key, window)
	if _, err := pipe.Exec(ctx); err != nil {
		return 0, 0, err
	}
	ttl, _ := c.rdb.TTL(ctx, key).Result()
	return incr.Val(), ttl, nil
}

// TryLock acquires a short-lived distributed lock. The boolean is false when
// the lock is already held.
func (c *Client) TryLock(ctx context.Context, key string, ttl time.Duration) (bool, error) {
	if c == nil || c.rdb == nil {
		return true, nil
	}
	ok, err := c.rdb.SetNX(ctx, key, strconv.FormatInt(time.Now().UnixNano(), 10), ttl).Result()
	if err != nil {
		return false, err
	}
	return ok, nil
}

// Unlock releases a lock if it exists.
func (c *Client) Unlock(ctx context.Context, key string) {
	if c == nil || c.rdb == nil {
		return
	}
	_ = c.rdb.Del(ctx, key).Err()
}

// MarkOnce records an idempotency key. It returns false when the key was already
// recorded within the TTL window.
func (c *Client) MarkOnce(ctx context.Context, key string, ttl time.Duration) (bool, error) {
	if c == nil || c.rdb == nil {
		return true, nil
	}
	return c.rdb.SetNX(ctx, key, "1", ttl).Result()
}

// Set stores a string value with a TTL.
func (c *Client) Set(ctx context.Context, key, value string, ttl time.Duration) error {
	if c == nil || c.rdb == nil {
		return nil
	}
	return c.rdb.Set(ctx, key, value, ttl).Err()
}

// Get returns a stored string value.
func (c *Client) Get(ctx context.Context, key string) (string, bool) {
	if c == nil || c.rdb == nil {
		return "", false
	}
	value, err := c.rdb.Get(ctx, key).Result()
	if err != nil {
		return "", false
	}
	return value, true
}
