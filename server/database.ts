import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import path from 'node:path';

export function openDatabase(filename = process.env.DATABASE_PATH || path.resolve('.data/study-timer.sqlite')) {
  mkdirSync(path.dirname(filename), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(filename);
  chmodSync(filename, 0o600);
  db.exec(`PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL, password_hash TEXT, role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('admin','user')),
      created_at TEXT NOT NULL, last_sign_in_at TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), date TEXT NOT NULL,
      start_time TEXT NOT NULL, end_time TEXT NOT NULL, duration INTEGER NOT NULL CHECK(duration >= 0),
      main_task TEXT NOT NULL, topic TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT
    );
    CREATE INDEX IF NOT EXISTS sessions_user_created ON sessions(user_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS user_settings (
      user_id TEXT PRIMARY KEY REFERENCES users(id), timer TEXT NOT NULL, theme TEXT NOT NULL,
      sound TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS todos (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), date TEXT NOT NULL,
      title TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', completed INTEGER NOT NULL DEFAULT 0 CHECK(completed IN (0,1)),
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS todos_user_date ON todos(user_id, date, created_at);
    CREATE TABLE IF NOT EXISTS calendar_events (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), date TEXT NOT NULL,
      title TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS calendar_events_user_date ON calendar_events(user_id,date,created_at);
    CREATE TABLE IF NOT EXISTS release_seen (
      user_id TEXT PRIMARY KEY REFERENCES users(id), through_id INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS auth_sessions (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS registration_limits (
      key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS registration_challenges (
      id TEXT PRIMARY KEY, ip_hash TEXT NOT NULL, issued_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
      subject TEXT NOT NULL, message TEXT NOT NULL, created_at TEXT NOT NULL, read_at TEXT
    );
    CREATE TABLE IF NOT EXISTS feedback_replies (
      id TEXT PRIMARY KEY, feedback_id TEXT NOT NULL REFERENCES feedback(id),
      sender_id TEXT NOT NULL REFERENCES users(id), sender_role TEXT NOT NULL DEFAULT 'admin' CHECK(sender_role IN ('admin','user')), message TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS feedback_replies_thread ON feedback_replies(feedback_id,created_at,id);
    CREATE INDEX IF NOT EXISTS feedback_created ON feedback(created_at DESC,id DESC);
    CREATE INDEX IF NOT EXISTS feedback_user_created ON feedback(user_id,created_at);
    CREATE TABLE IF NOT EXISTS registration_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL UNIQUE REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS registration_seen (
      admin_id TEXT PRIMARY KEY REFERENCES users(id), through_id INTEGER NOT NULL DEFAULT 0
    );
  `);
  const replyColumns=db.prepare('PRAGMA table_info(feedback_replies)').all();
  if(replyColumns.some(column=>column.name==='admin_id'))db.exec('ALTER TABLE feedback_replies RENAME COLUMN admin_id TO sender_id');
  if(!replyColumns.some(column=>column.name==='sender_role'))db.exec("ALTER TABLE feedback_replies ADD COLUMN sender_role TEXT NOT NULL DEFAULT 'admin' CHECK(sender_role IN ('admin','user'))");
  const eventColumns=db.prepare('PRAGMA table_info(calendar_events)').all();
  if(!eventColumns.some(column=>column.name==='flag_color'))db.exec("ALTER TABLE calendar_events ADD COLUMN flag_color TEXT NOT NULL DEFAULT 'red' CHECK(flag_color IN ('red','blue','teal','orange','green'))");
  const todoColumns=db.prepare('PRAGMA table_info(todos)').all();
  if(!todoColumns.some(column=>column.name==='sort_order'))db.exec('ALTER TABLE todos ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0');
  const columns=db.prepare('PRAGMA table_info(sessions)').all();
  if(!columns.some(column=>column.name==='break_seconds')) db.exec('ALTER TABLE sessions ADD COLUMN break_seconds INTEGER CHECK(break_seconds IS NULL OR break_seconds >= 0)');
  const userColumns=db.prepare('PRAGMA table_info(users)').all();
  if(!userColumns.some(column=>column.name==='is_active'))db.exec('ALTER TABLE users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1))');
  if(!userColumns.some(column=>column.name==='deleted_at'))db.exec('ALTER TABLE users ADD COLUMN deleted_at TEXT');
  return db;
}
export type Database = ReturnType<typeof openDatabase>;
