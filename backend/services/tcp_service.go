package services

import (
	"fmt"
	"net"
)

func StartTCP() {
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

		go handleTCP(conn)
	}
}

func handleTCP(c net.Conn) {
	defer c.Close()

	buf := make([]byte, 1024)

	n, _ := c.Read(buf)

	fmt.Printf("[TCP] %s\n", string(buf[:n]))
}
