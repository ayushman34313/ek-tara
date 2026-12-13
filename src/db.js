const fs = require('node:fs');
const path = require('node:path');
const { hashSecret } = require('./auth');

const DATA_DIR = path.join(__dirname, '..', 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

function initDatabase(customDbPath) {
  const { DatabaseSync } = require('node:sqlite');
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  const dbPath = customDbPath || path.join(DATA_DIR, 'ektara.db');
  const db = new DatabaseSync(dbPath);

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      age INTEGER NOT NULL CHECK(age >= 18),
      height_cm REAL NOT NULL,
      height_display TEXT NOT NULL,
      weight_kg REAL NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      phone TEXT DEFAULT '',
      instagram_private TEXT DEFAULT '',
      display_name TEXT DEFAULT '',
      instagram_public TEXT DEFAULT '',
      short_intro TEXT DEFAULT '',
      about_me_letter TEXT DEFAULT '',
      hobbies TEXT DEFAULT '',
      conversation_starters TEXT DEFAULT '',
      connection_type TEXT DEFAULT '',
      share_display_name INTEGER NOT NULL DEFAULT 1,
      share_about_me INTEGER NOT NULL DEFAULT 1,
      share_short_intro INTEGER NOT NULL DEFAULT 1,
      share_hobbies INTEGER NOT NULL DEFAULT 1,
      share_starters INTEGER NOT NULL DEFAULT 1,
      share_connection_type INTEGER NOT NULL DEFAULT 1,
      share_instagram INTEGER NOT NULL DEFAULT 0,
      consent_age_terms INTEGER NOT NULL DEFAULT 1,
      consent_share_intro INTEGER NOT NULL DEFAULT 0,
      available_dates TEXT NOT NULL DEFAULT '[]',
      access_code_hash TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      admin_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS connections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_a_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      student_b_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'proposed',
      student_a_response TEXT NOT NULL DEFAULT 'pending',
      student_b_response TEXT NOT NULL DEFAULT 'pending',
      mutual_dates TEXT NOT NULL DEFAULT '[]',
      proposed_date TEXT DEFAULT '',
      proposed_time TEXT DEFAULT '',
      proposed_spot TEXT DEFAULT '',
      student_a_date_confirmed INTEGER NOT NULL DEFAULT 0,
      student_b_date_confirmed INTEGER NOT NULL DEFAULT 0,
      admin_note TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS testimonials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_name TEXT NOT NULL,
      is_anonymous INTEGER NOT NULL DEFAULT 0,
      story_text TEXT NOT NULL,
      photo_filename TEXT DEFAULT '',
      permission_granted INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS feedback_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      reporter_email TEXT DEFAULT '',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      admin_note TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deletion_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      reason TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      resolved_at TEXT DEFAULT ''
    );
  `);

  const adminUser = process.env.EK_TARA_ADMIN_USER || 'nita_admin';
  const adminPass = process.env.EK_TARA_ADMIN_PASS || 'EkTaraNITA@2026!';
  const existingAdmin = db.prepare('SELECT id FROM admins WHERE username = ?').get(adminUser);
  if (!existingAdmin) {
    db.prepare('INSERT INTO admins (username, password_hash, created_at) VALUES (?, ?, ?)')
      .run(adminUser, hashSecret(adminPass), new Date().toISOString());
  }

  return db;
}

function safeJsonParseArray(str) {
  try {
    const parsed = JSON.parse(str || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Returns ONLY the partner-facing introduction fields that a student
 * explicitly consented to share. Never includes private details
 * (full_name, email, phone, height, weight, instagram_private).
 */
function buildConsentedIntroView(student, includeInstagramIfMutuallyAccepted = false) {
  if (!student || !student.consent_share_intro) {
    return {
      hasConsentedIntro: false,
      displayName: 'A Fellow NITA Student',
      message: 'This student has chosen to keep their detailed introduction private until further coordination.'
    };
  }

  return {
    hasConsentedIntro: true,
    displayName: student.share_display_name && student.display_name
      ? student.display_name
      : 'A Fellow NITA Student',
    shortIntro: student.share_short_intro ? student.short_intro : '',
    aboutMeLetter: student.share_about_me ? student.about_me_letter : '',
    hobbies: student.share_hobbies ? student.hobbies : '',
    conversationStarters: student.share_starters ? student.conversation_starters : '',
    connectionType: student.share_connection_type ? student.connection_type : '',
    instagramPublic: (includeInstagramIfMutuallyAccepted && student.share_instagram && student.instagram_public)
      ? student.instagram_public
      : ''
  };
}

module.exports = {
  initDatabase,
  safeJsonParseArray,
  buildConsentedIntroView,
  UPLOADS_DIR
};
