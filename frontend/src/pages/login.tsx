import { useState } from "react";
import "../../css/login.css";

interface LoginProps {
  onLogin: () => void;
}

async function loginApi(username: string, password: string) {
  const res = await fetch("http://localhost:8080/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) throw new Error("Login failed");
  return res.json();
}

async function registerApi(username: string, email: string, password: string) {
  const res = await fetch("http://localhost:8080/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, email, password }),
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || "Register failed");
  }
  return res.json();
}

export default function Login({ onLogin }: LoginProps) {
  const [mode, setMode] = useState<"login" | "register">("login");

  // Login state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  // Register state
  const [regUsername, setRegUsername] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await loginApi(username, password);

      localStorage.setItem("token", data.token);

      // THÊM DÒNG NÀY
      localStorage.setItem("username", username);

      onLogin();

    } catch {
      setError("Invalid username or password.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (regPassword !== regConfirm) {
      setError("Passwords do not match.");
      return;
    }

    if (regPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      const data = await registerApi(
        regUsername,
        regEmail,
        regPassword
      );

      localStorage.setItem("token", data.token);

      // THÊM DÒNG NÀY
      localStorage.setItem("username", regUsername);

      onLogin();

    } catch (err: any) {
      setError(err.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (m: "login" | "register") => {
    setMode(m);
    setError("");
  };

  return (
    <div className="login-bg">
      <div className="login-glow" />
      <div className="login-card">
        <div className="login-brand">
          <span className="login-brand-icon">⬡</span>
          <span className="login-brand-name">manga<span>hub</span></span>
        </div>

        {/* Toggle */}
        <div className="login-toggle">
          <button
            className={`login-toggle-btn ${mode === "login" ? "active" : ""}`}
            onClick={() => switchMode("login")}
            type="button"
          >
            Sign In
          </button>
          <button
            className={`login-toggle-btn ${mode === "register" ? "active" : ""}`}
            onClick={() => switchMode("register")}
            type="button"
          >
            Register
          </button>
        </div>

        {/* Login Form */}
        {mode === "login" && (
          <form onSubmit={handleLogin} className="login-form">
            <div className="login-field">
              <label>Username</label>
              <input
                type="text"
                placeholder="your username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div className="login-field">
              <label>Password</label>
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {error && <div className="login-error">{error}</div>}
            <button className="login-submit" type="submit" disabled={loading}>
              {loading ? <span className="login-spinner" /> : "Sign In"}
            </button>
            <p className="login-switch">
              Don't have an account?{" "}
              <button type="button" onClick={() => switchMode("register")}>
                Register here
              </button>
            </p>
          </form>
        )}

        {/* Register Form */}
        {mode === "register" && (
          <form onSubmit={handleRegister} className="login-form">
            <div className="login-field">
              <label>Username</label>
              <input
                type="text"
                placeholder="choose a username"
                value={regUsername}
                onChange={(e) => setRegUsername(e.target.value)}
                required
                autoFocus
                minLength={3}
              />
            </div>
            <div className="login-field">
              <label>Email</label>
              <input
                type="email"
                placeholder="your@email.com"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                required
              />
            </div>
            <div className="login-field">
              <label>Password</label>
              <input
                type="password"
                placeholder="min 6 characters"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>
            <div className="login-field">
              <label>Confirm Password</label>
              <input
                type="password"
                placeholder="••••••••"
                value={regConfirm}
                onChange={(e) => setRegConfirm(e.target.value)}
                required
              />
            </div>
            {error && <div className="login-error">{error}</div>}
            <button className="login-submit" type="submit" disabled={loading}>
              {loading ? <span className="login-spinner" /> : "Create Account"}
            </button>
            <p className="login-switch">
              Already have an account?{" "}
              <button type="button" onClick={() => switchMode("login")}>
                Sign in here
              </button>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}