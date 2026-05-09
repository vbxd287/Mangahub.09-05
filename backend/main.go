package main

import (
	"fmt"
	"net"
	"net/http"

	"mangahub/config"
	"mangahub/models"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
	"github.com/joho/godotenv"
)

// WebSocket config
var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

func main() {

	// LOAD ENV
	err := godotenv.Load()

	if err != nil {
		fmt.Println("Failed to load .env")
	}

	// CONNECT DATABASE
	config.ConnectDB()

	// AUTO MIGRATE
	config.DB.AutoMigrate(
		&models.User{},
		&models.Manga{},
		&models.Chapter{},
	)

	r := gin.Default()

	// CORS
	r.Use(cors.Default())

	// TCP + UDP
	go startTCP()
	go startUDP()

	// WEBSOCKET
	r.GET("/ws", handleWS)

	// LOGIN API
	r.POST("/auth/login", func(c *gin.Context) {

		var req struct {
			Username string `json:"username"`
			Password string `json:"password"`
		}

		if err := c.BindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"error": "invalid request",
			})
			return
		}

		var user models.User

		result := config.DB.Where(
			"username = ? AND password = ?",
			req.Username,
			req.Password,
		).First(&user)

		if result.Error != nil {
			c.JSON(http.StatusUnauthorized, gin.H{
				"error": "invalid username or password",
			})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"message": "login success",
			"token":   "real-token",
			"user":    user,
		})
	})

	// GET ALL MANGA
	r.GET("/manga", func(c *gin.Context) {

		var mangas []models.Manga

		config.DB.Find(&mangas)

		c.JSON(http.StatusOK, mangas)
	})

	// CREATE MANGA
	r.POST("/manga", func(c *gin.Context) {

		var manga models.Manga

		if err := c.BindJSON(&manga); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"error": "invalid data",
			})
			return
		}

		config.DB.Create(&manga)

		c.JSON(http.StatusOK, manga)
	})

	fmt.Println("MangaHub Server running at localhost:8080")

	r.Run(":8080")
}

// WEBSOCKET
func handleWS(c *gin.Context) {

	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)

	if err != nil {
		return
	}

	defer conn.Close()

	fmt.Println("New WebSocket connection")

	for {

		_, msg, err := conn.ReadMessage()

		if err != nil {
			break
		}

		fmt.Printf("[WS] %s\n", string(msg))

		conn.WriteMessage(
			websocket.TextMessage,
			[]byte("Server received: "+string(msg)),
		)
	}
}

// TCP SERVER
func startTCP() {

	l, err := net.Listen("tcp", ":9000")

	if err != nil {
		return
	}

	fmt.Println("TCP Server running on port 9000")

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

// UDP SERVER
func startUDP() {

	addr, _ := net.ResolveUDPAddr("udp", ":9001")

	conn, err := net.ListenUDP("udp", addr)

	if err != nil {
		return
	}

	defer conn.Close()

	fmt.Println("UDP Server running on port 9001")

	buf := make([]byte, 1024)

	for {

		n, remoteAddr, _ := conn.ReadFromUDP(buf)

		fmt.Printf(
			"[UDP] From %v: %s\n",
			remoteAddr,
			string(buf[:n]),
		)
	}
}
