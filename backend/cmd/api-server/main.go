package main

import (
	"fmt"
	"net"
	"net/http"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

// Cấu hình WebSocket Upgrader
var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

func main() {
	r := gin.Default()

	// CORS cấu hình cho Frontend
	r.Use(cors.Default())

	// Chạy TCP và UDP ở chế độ Goroutine (chạy ngầm)
	go startTCP()
	go startUDP()

	// Route cho WebSocket
	r.GET("/ws", handleWS)

	// API Login
	r.POST("/auth/login", func(c *gin.Context) {
		var req struct {
			Username string `json:"username"`
			Password string `json:"password"`
		}

		if err := c.BindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
			return
		}

		if req.Username == "admin" && req.Password == "123" {
			c.JSON(http.StatusOK, gin.H{"token": "real-token"})
			return
		}

		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid username or password"})
	})

	// API Manga
	r.GET("/manga", func(c *gin.Context) {
		c.JSON(http.StatusOK, []gin.H{
			{"id": "1", "title": "One Piece", "author": "Oda"},
			{"id": "2", "title": "Naruto", "author": "Kishimoto"},
		})
	})

	// Khởi động Web Server ở cổng 8080
	fmt.Println("Server MangaHub dang chay tai localhost:8080")
	r.Run(":8080")
}

// --- CAC HAM XU LY GIAO THUC ---

// 1. WebSocket: Dung cho giao tiep thoi gian thuc giua Web va Server
func handleWS(c *gin.Context) {
	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		return
	}
	defer conn.Close()
	fmt.Println("Co ket noi WebSocket moi")

	for {
		_, msg, err := conn.ReadMessage()
		if err != nil {
			break
		}
		fmt.Printf("[WS] Nhan: %s\n", string(msg))
		conn.WriteMessage(websocket.TextMessage, []byte("Server nhan duoc: "+string(msg)))
	}
}

// 2. TCP: Giao thuc tin cay, huong ket noi (Cong 9000)
func startTCP() {
	l, err := net.Listen("tcp", ":9000")
	if err != nil {
		return
	}
	fmt.Println("TCP Server dang lang nghe tren cong 9000")
	for {
		conn, err := l.Accept()
		if err != nil {
			continue
		}
		go func(c net.Conn) {
			defer c.Close()
			buf := make([]byte, 1024)
			n, _ := c.Read(buf)
			fmt.Printf("[TCP] Nhan du lieu: %s\n", string(buf[:n]))
		}(conn)
	}
}

// 3. UDP: Giao thuc nhanh, khong can ket noi (Cong 9001)
func startUDP() {
	addr, _ := net.ResolveUDPAddr("udp", ":9001")
	conn, err := net.ListenUDP("udp", addr)
	if err != nil {
		return
	}
	fmt.Println("UDP Server dang lang nghe tren cong 9001")
	defer conn.Close()
	buf := make([]byte, 1024)
	for {
		n, remoteAddr, _ := conn.ReadFromUDP(buf)
		fmt.Printf("[UDP] Nhan tu %v: %s\n", remoteAddr, string(buf[:n]))
	}
}
