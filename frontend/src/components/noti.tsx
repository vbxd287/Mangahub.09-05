import { useEffect, useState } from "react";

type NotificationData = {
  type: string;
  message: string;
  manga_id?: string;
};

export default function NotificationPopup() {

  const [notification, setNotification] =
    useState<NotificationData | null>(null);

  useEffect(() => {

    const socket = new WebSocket(
      "ws://localhost:8080/ws?username=NotificationClient"
    );

    socket.onopen = () => {
      console.log("✅ Notification WS Connected");
    };

    socket.onmessage = (event) => {

      console.log("RAW:", event.data);

      try {

        const data = JSON.parse(event.data);

        // CHỈ nhận UDP notification
        if (data.type !== "NOTE !!!!") {
          return;
        }

        setNotification({
          type: data.type,
          message: data.message,
          manga_id: data.manga_id,
        });

        setTimeout(() => {
          setNotification(null);
        }, 4000);

      } catch (err) {
        console.error(err);
      }
    };

    socket.onerror = (err) => {
      console.log("WS ERROR", err);
    };

    socket.onclose = () => {
      console.log("❌ Notification WS Closed");
    };

    return () => {
      socket.close();
    };

  }, []);

  if (!notification) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: "20px",
        right: "20px",
        zIndex: 99999,
        background: "#1f1f1f",
        color: "white",
        padding: "20px",
        borderRadius: "12px",
        width: "320px",
        boxShadow: "0 0 20px rgba(0,0,0,0.4)",
      }}
    >
      <h2 style={{ marginBottom: "10px" }}>
        📢 Notification from Admin
      </h2>

      <p style={{ fontWeight: "bold" }}>
        {notification.message}
      </p>

      <p style={{ opacity: 0.7, marginTop: "8px" }}>
        Manga: {notification.manga_id}
      </p>

      <button
        onClick={() => setNotification(null)}
        style={{
          marginTop: "15px",
          padding: "8px 14px",
          borderRadius: "8px",
          border: "none",
          cursor: "pointer",
        }}
      >
        OK
      </button>
    </div>
  );
}