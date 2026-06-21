const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, '..', 'hub.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    price TEXT NOT NULL,
    stock_count INTEGER DEFAULT 0,
    role_id TEXT
  );

  CREATE TABLE IF NOT EXISTS keys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    key_value TEXT NOT NULL,
    redeemed INTEGER DEFAULT 0,
    redeemed_by TEXT,
    FOREIGN KEY (product_id) REFERENCES products(id)
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    product_id INTEGER NOT NULL,
    status TEXT DEFAULT 'pending',
    key_id INTEGER,
    timestamp INTEGER NOT NULL,
    FOREIGN KEY (product_id) REFERENCES products(id),
    FOREIGN KEY (key_id) REFERENCES keys(id)
  );
`);

// Migrate: add gamepass_link if it doesn't exist yet
try { db.exec('ALTER TABLE products ADD COLUMN gamepass_link TEXT'); } catch {}

module.exports = db;
