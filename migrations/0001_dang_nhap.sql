-- Bảng cho phần đăng nhập. Không lưu tên, email hay mật khẩu.
CREATE TABLE users (
  id TEXT PRIMARY KEY,               -- mã ngẫu nhiên của web
  google_sub TEXT NOT NULL UNIQUE,   -- mã tài khoản do Google cấp
  created_at INTEGER NOT NULL,       -- mili giây từ 1970, giờ UTC
  last_login_at INTEGER NOT NULL
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,       -- chỉ lưu bản băm SHA-256 của mã phiên
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE TABLE progress (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,                -- JSON: progress, days, pet
  version INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
