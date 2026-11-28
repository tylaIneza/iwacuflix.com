// One-time, ADDITIVE migration: adds `version` and `translator` to the content table.
// Safe to run more than once — it only adds what is missing and never changes data.
// Run from backend/:  npm run migrate:version
require('dotenv').config();
const mysql = require('mysql2/promise');

(async () => {
  const dbName = process.env.DB_NAME || 'iwacuflix';
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST     || 'localhost',
    port:     Number(process.env.DB_PORT) || 3306,
    user:     process.env.DB_USER     || 'root',
    password: process.env.DB_PASSWORD || '',
    database: dbName,
  });
  try {
    const [cols] = await conn.query(
      `SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'content'`, [dbName]);
    const have = new Set(cols.map((c) => c.COLUMN_NAME));
    if (!have.size) throw new Error(`Table "content" not found in database "${dbName}".`);

    if (!have.has('version')) {
      await conn.query(`ALTER TABLE content ADD COLUMN version ENUM('original','agasobanuye') NULL DEFAULT NULL`);
      console.log('➕ Added column content.version');
    } else console.log('✓ content.version already exists');

    if (!have.has('translator')) {
      await conn.query(`ALTER TABLE content ADD COLUMN translator VARCHAR(100) NULL DEFAULT NULL`);
      console.log('➕ Added column content.translator');
    } else console.log('✓ content.translator already exists');

    const [idx] = await conn.query(`SHOW INDEX FROM content WHERE Key_name = 'idx_version'`);
    if (!idx.length) { await conn.query(`ALTER TABLE content ADD INDEX idx_version (version)`); console.log('➕ Added index idx_version'); }
    else console.log('✓ index idx_version already exists');

    console.log('✅ Done. Existing titles are "not set" until you mark them in Admin → Manage.');
  } finally {
    await conn.end();
  }
})().catch((err) => { console.error('❌ Migration failed:', err.message); process.exit(1); });
