package main

import (
	"fmt"
	"io"
	"net"
	"net/http"

	"mangahub/config"
	"mangahub/models"
	"mangahub/routes"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
	"github.com/joho/godotenv"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

func main() {
	// 1. Load .env
	if err := godotenv.Load(); err != nil {
		fmt.Println("⚠️  No .env file found")
	}

	// 2. Connect DB
	config.ConnectDB()

	// 3. Auto migrate — thêm UserProgress vào đây
	config.DB.AutoMigrate(
		&models.User{},
		&models.Manga{},
		&models.Chapter{},
		&models.UserProgress{}, // <-- MỚI
	)
	fmt.Println("✅ Database migrated")

	var count int64
	config.DB.Model(&models.Manga{}).Count(&count)
	if count == 0 {
		SeedMangaFromMangaDex()
	}

	// 4. Gin router
	r := gin.Default()
	r.Use(cors.Default())

	// 5. Auth routes (register + login với JWT thật)
	routes.AuthRoutes(r)

	// 6. Manga routes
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

	// 7. User progress routes
	r.POST("/users/library", func(c *gin.Context) {
		var progress models.UserProgress
		if err := c.BindJSON(&progress); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid data"})
			return
		}
		// Upsert: nếu đã có thì update, chưa có thì tạo mới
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

	// 8. External manga (MangaDex)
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

	// 9. WebSocket
	r.GET("/ws", handleWS)

	// 10. TCP + UDP
	go startTCP()
	go startUDP()

	fmt.Println("🚀 MangaHub Server running at localhost:8080")
	r.Run(":8080")
}

func handleWS(c *gin.Context) {
	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		return
	}
	defer conn.Close()
	fmt.Println("[WS] New connection")
	for {
		_, msg, err := conn.ReadMessage()
		if err != nil {
			break
		}
		fmt.Printf("[WS] %s\n", string(msg))
		conn.WriteMessage(websocket.TextMessage, []byte("Server received: "+string(msg)))
	}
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
