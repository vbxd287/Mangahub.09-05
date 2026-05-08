// src/api/socket.ts

export const setupWebSocket = () => {
  // Kết nối tới địa chỉ Backend bạn đã chạy
  const socket = new WebSocket("ws://localhost:8080/ws");

  socket.onopen = () => {
    console.log("Connected to WebSocket Server");
    // Gửi một tin nhắn chào sân
    socket.send("Hello from React Frontend!");
  };

  socket.onmessage = (event) => {
    console.log("Message from server: ", event.data);
    // Ở đây bạn có thể xử lý logic như hiện thông báo (Toast) cho người dùng
  };

  socket.onclose = () => {
    console.log("Disconnected from WebSocket Server");
  };

  socket.onerror = (error) => {
    console.error("WebSocket Error: ", error);
  };

  return socket;
};