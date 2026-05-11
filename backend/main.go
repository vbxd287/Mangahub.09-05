package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"mangahub/config"
	pb "mangahub/gen/manga/proto"
	grpcserver "mangahub/grpc"
	"mangahub/models"
	"mangahub/routes"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/gorilla/websocket"
	"github.com/joho/godotenv"
	"golang.org/x/crypto/bcrypt"
	"google.golang.org/grpc"
	"google.golang.org/grpc/reflection"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

type ChatMessage struct {
	Username string `json:"username"`
	Text     string `json:"text"`
	Time     string `json:"time"`
}

type Hub struct {
	clients map[*websocket.Conn]string
	mu      sync.Mutex
}

var hub = &Hub{
	clients: make(map[*websocket.Conn]string),
}

func (h *Hub) broadcast(msg ChatMessage) {
	data, _ := json.Marshal(msg)
	h.mu.Lock()
	defer h.mu.Unlock()
	for conn := range h.clients {
		conn.WriteMessage(websocket.TextMessage, data)
	}
}

func (h *Hub) add(conn *websocket.Conn, username string) {
	h.mu.Lock()
	h.clients[conn] = username
	h.mu.Unlock()
}

func (h *Hub) remove(conn *websocket.Conn) {
	h.mu.Lock()
	delete(h.clients, conn)
	h.mu.Unlock()
}

// Parse JWT từ Authorization header, trả về userID
func getUserIDFromToken(c *gin.Context) (uint, bool) {
	authHeader := c.GetHeader("Authorization")
	if authHeader == "" || !strings.HasPrefix(authHeader, "Bearer ") {
		return 0, false
	}
	tokenStr := strings.TrimPrefix(authHeader, "Bearer ")
	secret := os.Getenv("JWT_SECRET")
	if secret == "" {
		secret = "mangahub-secret-key"
	}
	token, err := jwt.Parse(tokenStr, func(t *jwt.Token) (interface{}, error) {
		return []byte(secret), nil
	})
	if err != nil || !token.Valid {
		return 0, false
	}
	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok {
		return 0, false
	}
	idFloat, ok := claims["id"].(float64)
	if !ok {
		return 0, false
	}
	return uint(idFloat), true
}

func main() {
	if err := godotenv.Load(); err != nil {
		fmt.Println("⚠️  No .env file found")
	}

	config.ConnectDB()
	config.DB.AutoMigrate(
		&models.User{},
		&models.Manga{},
		&models.Chapter{},
		&models.UserProgress{},
	)
	fmt.Println("✅ Database migrated")

	var count int64
	config.DB.Model(&models.Manga{}).Count(&count)
	if count == 0 {
		SeedMangaFromMangaDex()
	}

	go func() {
		lis, err := net.Listen("tcp", ":50051")
		if err != nil {
			fmt.Printf("❌ gRPC listen error: %v\n", err)
			return
		}
		s := grpc.NewServer()
		pb.RegisterMangaServiceServer(s, &grpcserver.MangaServer{})
		reflection.Register(s)
		fmt.Println("⚡ gRPC server running at :50051")
		if err := s.Serve(lis); err != nil {
			fmt.Printf("❌ gRPC serve error: %v\n", err)
		}
	}()

	r := gin.Default()
	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"http://localhost:5173", "http://localhost:3000"},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Authorization"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))
	routes.AuthRoutes(r)

	// ===== USER PROFILE =====

	// Lấy thông tin user hiện tại
	r.GET("/users/me", func(c *gin.Context) {
		userID, ok := getUserIDFromToken(c)
		if !ok {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
			return
		}
		var user models.User
		if err := config.DB.First(&user, userID).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "user not found"})
			return
		}
		c.JSON(http.StatusOK, gin.H{
			"id":       user.ID,
			"username": user.Username,
			"email":    user.Email,
			"avatar":   user.Avatar,
			"role":     user.Role,
		})
	})

	// Cập nhật avatar
	r.PUT("/users/me", func(c *gin.Context) {
		userID, ok := getUserIDFromToken(c)
		if !ok {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
			return
		}
		var input struct {
			Avatar string `json:"avatar"`
		}
		if err := c.ShouldBindJSON(&input); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid data"})
			return
		}
		config.DB.Model(&models.User{}).Where("id = ?", userID).Update("avatar", input.Avatar)
		c.JSON(http.StatusOK, gin.H{"message": "profile updated"})
	})

	// Đổi password
	r.PUT("/users/password", func(c *gin.Context) {
		userID, ok := getUserIDFromToken(c)
		if !ok {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
			return
		}
		var input struct {
			OldPassword string `json:"oldPassword"`
			NewPassword string `json:"newPassword"`
		}
		if err := c.ShouldBindJSON(&input); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid data"})
			return
		}
		var user models.User
		if err := config.DB.First(&user, userID).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "user not found"})
			return
		}
		if !user.CheckPassword(input.OldPassword) {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "incorrect current password"})
			return
		}
		if len(input.NewPassword) < 6 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "password must be at least 6 characters"})
			return
		}
		hashed, _ := bcrypt.GenerateFromPassword([]byte(input.NewPassword), bcrypt.DefaultCost)
		config.DB.Model(&models.User{}).Where("id = ?", userID).Update("password", string(hashed))
		c.JSON(http.StatusOK, gin.H{"message": "password updated"})
	})

	// Manga routes
	r.GET("/manga", func(c *gin.Context) {
		var mangas []models.Manga
		config.DB.Find(&mangas)
		c.JSON(http.StatusOK, mangas)
	})

	r.POST("/manga", func(c *gin.Context) {
		var manga models.Manga
		if err := c.BindJSON(&manga); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid data"})
			return
		}
		config.DB.Create(&manga)
		c.JSON(http.StatusOK, manga)
	})

	r.GET("/manga/:id", func(c *gin.Context) {
		id := c.Param("id")
		var manga models.Manga
		if err := config.DB.First(&manga, id).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "manga not found"})
			return
		}
		c.JSON(http.StatusOK, manga)
	})

	r.GET("/manga/:id/chapters", func(c *gin.Context) {
		id := c.Param("id")
		var manga models.Manga
		if err := config.DB.First(&manga, id).Error; err != nil {
			c.JSON(404, gin.H{"error": "manga not found"})
			return
		}
		url := fmt.Sprintf(
			"https://api.mangadex.org/manga/%s/feed?translatedLanguage[]=en&order[chapter]=asc&limit=50",
			manga.MangaDexID,
		)
		resp, err := http.Get(url)
		if err != nil {
			c.JSON(500, gin.H{"error": "failed to fetch chapters"})
			return
		}
		defer resp.Body.Close()
		var result map[string]interface{}
		json.NewDecoder(resp.Body).Decode(&result)
		chapters := []gin.H{}
		if data, ok := result["data"].([]interface{}); ok {
			for _, item := range data {
				ch := item.(map[string]interface{})
				attrs := ch["attributes"].(map[string]interface{})
				chapters = append(chapters, gin.H{
					"id":      ch["id"],
					"chapter": attrs["chapter"],
					"title":   attrs["title"],
					"pages":   attrs["pages"],
				})
			}
		}
		c.JSON(200, chapters)
	})

	r.GET("/chapter/:id/pages", func(c *gin.Context) {
		chapterID := c.Param("id")
		url := fmt.Sprintf("https://api.mangadex.org/at-home/server/%s", chapterID)
		resp, err := http.Get(url)
		if err != nil {
			c.JSON(500, gin.H{"error": "failed to fetch pages"})
			return
		}
		defer resp.Body.Close()
		var result map[string]interface{}
		if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
			c.JSON(500, gin.H{"error": "failed to parse response"})
			return
		}
		baseURL, ok := result["baseUrl"].(string)
		if !ok {
			c.JSON(500, gin.H{"error": "no baseUrl"})
			return
		}
		chapter, ok := result["chapter"].(map[string]interface{})
		if !ok {
			c.JSON(500, gin.H{"error": "no chapter data"})
			return
		}
		hash, _ := chapter["hash"].(string)
		dataArr, _ := chapter["data"].([]interface{})
		pages := []string{}
		for _, p := range dataArr {
			if filename, ok := p.(string); ok {
				pages = append(pages, fmt.Sprintf("%s/data/%s/%s", baseURL, hash, filename))
			}
		}
		c.JSON(200, gin.H{"pages": pages})
	})

	r.POST("/users/library", func(c *gin.Context) {
		var progress models.UserProgress
		if err := c.BindJSON(&progress); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid data"})
			return
		}
		config.DB.Where(models.UserProgress{UserID: progress.UserID, MangaID: progress.MangaID}).
			Assign(models.UserProgress{
				Status:         progress.Status,
				CurrentChapter: progress.CurrentChapter,
			}).
			FirstOrCreate(&progress)
		c.JSON(http.StatusOK, progress)
	})

	r.GET("/users/library", func(c *gin.Context) {
		userID := c.Query("user_id")
		var list []models.UserProgress
		config.DB.Preload("Manga").Where("user_id = ?", userID).Find(&list)
		c.JSON(http.StatusOK, list)
	})

	r.PUT("/users/progress", func(c *gin.Context) {
		var input struct {
			UserID         uint   `json:"userId"`
			MangaID        uint   `json:"mangaId"`
			CurrentChapter int    `json:"currentChapter"`
			Status         string `json:"status"`
		}
		if err := c.BindJSON(&input); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid data"})
			return
		}
		config.DB.Model(&models.UserProgress{}).
			Where("user_id = ? AND manga_id = ?", input.UserID, input.MangaID).
			Updates(map[string]interface{}{
				"current_chapter": input.CurrentChapter,
				"status":          input.Status,
			})
		c.JSON(http.StatusOK, gin.H{"message": "progress updated"})
	})

	r.GET("/external-manga", func(c *gin.Context) {
		resp, err := http.Get("https://api.mangadex.org/manga?limit=10")
		if err != nil {
			c.JSON(500, gin.H{"error": "failed to fetch manga"})
			return
		}
		defer resp.Body.Close()
		body, _ := io.ReadAll(resp.Body)
		c.Data(200, "application/json", body)
	})

	// ===== WEBSOCKET CHAT =====
	r.GET("/ws", func(c *gin.Context) {
		username := c.Query("username")
		if username == "" {
			username = "Anonymous"
		}
		conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
		if err != nil {
			return
		}
		defer conn.Close()
		hub.add(conn, username)
		fmt.Printf("[WS] %s joined\n", username)
		hub.broadcast(ChatMessage{
			Username: "System",
			Text:     fmt.Sprintf("%s joined the chat 👋", username),
			Time:     time.Now().Format("15:04"),
		})
		for {
			_, raw, err := conn.ReadMessage()
			if err != nil {
				break
			}
			var incoming struct {
				Text string `json:"text"`
			}
			if err := json.Unmarshal(raw, &incoming); err != nil || incoming.Text == "" {
				continue
			}
			fmt.Printf("[WS] %s: %s\n", username, incoming.Text)
			hub.broadcast(ChatMessage{
				Username: username,
				Text:     incoming.Text,
				Time:     time.Now().Format("15:04"),
			})
		}
		hub.remove(conn)
		fmt.Printf("[WS] %s left\n", username)
		hub.broadcast(ChatMessage{
			Username: "System",
			Text:     fmt.Sprintf("%s left the chat", username),
			Time:     time.Now().Format("15:04"),
		})
	})

	go startTCP()
	go startUDP()

	fmt.Println("🚀 MangaHub Server running at localhost:8080")
	r.Run(":8080")
}

func startTCP() {
	l, err := net.Listen("tcp", ":9000")
	if err != nil {
		return
	}
	fmt.Println("📡 TCP Server running on port 9000")
	for {
		conn, err := l.Accept()
		if err != nil {
			continue
		}
		go func(c net.Conn) {
			defer c.Close()
			buf := make([]byte, 1024)
			n, _ := c.Read(buf)
			fmt.Printf("[TCP] %s\n", string(buf[:n]))
		}(conn)
	}
}

func startUDP() {
	addr, _ := net.ResolveUDPAddr("udp", ":9001")
	conn, err := net.ListenUDP("udp", addr)
	if err != nil {
		return
	}
	defer conn.Close()
	fmt.Println("📡 UDP Server running on port 9001")
	buf := make([]byte, 1024)
	for {
		n, remoteAddr, _ := conn.ReadFromUDP(buf)
		fmt.Printf("[UDP] From %v: %s\n", remoteAddr, string(buf[:n]))
	}
}
