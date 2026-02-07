import initSqlJs from 'sql.js';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = join(__dirname, 'clinic.db');

let db;
let SQL;

function save() {
  if (db) writeFileSync(dbPath, Buffer.from(db.export()));
}

export async function initDb() {
  SQL = await initSqlJs();
  const buf = existsSync(dbPath) ? readFileSync(dbPath) : null;
  db = buf ? new SQL.Database(buf) : new SQL.Database();
  db.run(`
    CREATE TABLE IF NOT EXISTS tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      token_number INTEGER NOT NULL,
      patient_name TEXT NOT NULL,
      mobile TEXT NOT NULL,
      visit_type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'waiting',
      appointment_time TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_tokens_date ON tokens(date);
    CREATE INDEX IF NOT EXISTS idx_tokens_status ON tokens(date, status);
  `);
  try {
    db.run(`ALTER TABLE tokens ADD COLUMN appointment_time TEXT DEFAULT ''`);
    save();
  } catch (_) {}
  try {
    db.run(`ALTER TABLE tokens ADD COLUMN doctor TEXT DEFAULT ''`);
    save();
  } catch (_) {}
  db.run(`
    CREATE TABLE IF NOT EXISTS sms_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_id INTEGER,
      event_type TEXT NOT NULL,
      mobile TEXT NOT NULL,
      payload TEXT,
      success INTEGER NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (token_id) REFERENCES tokens(id)
    );
  `);
  save();
  // Normalize existing status to waiting|completed only
  try {
    db.run(`UPDATE tokens SET status = 'waiting' WHERE status NOT IN ('waiting', 'completed')`);
    save();
  } catch (_) {}

  const wrapper = {
    prepare(sql) {
      return {
        get(...params) {
          const stmt = db.prepare(sql);
          stmt.bind(params);
          const row = stmt.step() ? stmt.getAsObject() : null;
          stmt.free();
          return row;
        },
        all(...params) {
          const stmt = db.prepare(sql);
          stmt.bind(params);
          const rows = [];
          while (stmt.step()) rows.push(stmt.getAsObject());
          stmt.free();
          return rows;
        },
        run(...params) {
          db.run(sql, params);
          save();
          const idRes = db.exec('SELECT last_insert_rowid()');
          const changesRes = db.exec('SELECT changes()');
          return {
            lastInsertRowid: idRes[0]?.values[0]?.[0] ?? 0,
            changes: changesRes[0]?.values[0]?.[0] ?? 0,
          };
        },
      };
    },
  };
  currentDb = wrapper;
  return wrapper;
}

let currentDb = null;
export function getDb() {
  return currentDb;
}

export default { initDb, getDb };
