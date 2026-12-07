package jwt

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"os"
	"time"

	jwtlib "github.com/golang-jwt/jwt/v5"
)

const (
	accessTokenTTL  = 3 * time.Hour
	refreshTokenTTL = 7 * 24 * time.Hour
)

var secretKey []byte

func Init(secret string) {
	if secret == "" {
		secret = os.Getenv("JWT_SECRET")
	}
	secretKey = []byte(secret)
}

func key() []byte {
	if len(secretKey) == 0 {
		secretKey = []byte(os.Getenv("JWT_SECRET"))
	}
	return secretKey
}

type Claims struct {
	UserID  string `json:"userId"`
	Role    string `json:"role"`
	TokenID string `json:"tid,omitempty"`
	jwtlib.RegisteredClaims
}

func GenerateAccessToken(userID, role string) (string, error) {
	now := time.Now()
	claims := Claims{
		UserID: userID,
		Role:   role,
		RegisteredClaims: jwtlib.RegisteredClaims{
			Subject:   userID,
			ExpiresAt: jwtlib.NewNumericDate(now.Add(accessTokenTTL)),
			IssuedAt:  jwtlib.NewNumericDate(now),
		},
	}
	return jwtlib.NewWithClaims(jwtlib.SigningMethodHS256, claims).SignedString(key())
}

func ValidateAccessToken(tokenStr string) (*Claims, error) {
	token, err := jwtlib.ParseWithClaims(tokenStr, &Claims{}, func(t *jwtlib.Token) (any, error) {
		if _, ok := t.Method.(*jwtlib.SigningMethodHMAC); !ok {
			return nil, errors.New("unexpected signing method")
		}
		return key(), nil
	})
	if err != nil || !token.Valid {
		return nil, errors.New("invalid token")
	}
	claims, ok := token.Claims.(*Claims)
	if !ok || claims.Subject == "" {
		return nil, errors.New("invalid token claims")
	}
	if claims.UserID == "" {
		claims.UserID = claims.Subject
	}
	return claims, nil
}

type RefreshClaims struct {
	UserID  string `json:"sub"`
	TokenID string `json:"tid"`
	jwtlib.RegisteredClaims
}

// GenerateRefreshToken returns a signed refresh JWT and its token id.
func GenerateRefreshToken(userID string) (raw string, tokenID string, expiresAt time.Time, err error) {
	b := make([]byte, 16)
	if _, err = rand.Read(b); err != nil {
		return "", "", time.Time{}, err
	}
	tokenID = hex.EncodeToString(b)
	expiresAt = time.Now().Add(refreshTokenTTL)
	claims := RefreshClaims{
		UserID:  userID,
		TokenID: tokenID,
		RegisteredClaims: jwtlib.RegisteredClaims{
			Subject:   userID,
			ExpiresAt: jwtlib.NewNumericDate(expiresAt),
			IssuedAt:  jwtlib.NewNumericDate(time.Now()),
		},
	}
	raw, err = jwtlib.NewWithClaims(jwtlib.SigningMethodHS256, claims).SignedString(key())
	return raw, tokenID, expiresAt, err
}

func ParseRefreshToken(raw string) (*RefreshClaims, error) {
	token, err := jwtlib.ParseWithClaims(raw, &RefreshClaims{}, func(t *jwtlib.Token) (any, error) {
		if _, ok := t.Method.(*jwtlib.SigningMethodHMAC); !ok {
			return nil, errors.New("unexpected signing method")
		}
		return key(), nil
	})
	if err != nil || !token.Valid {
		return nil, errors.New("invalid refresh token")
	}
	claims, ok := token.Claims.(*RefreshClaims)
	if !ok || claims.UserID == "" {
		return nil, errors.New("invalid refresh token claims")
	}
	return claims, nil
}
