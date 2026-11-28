const db = require('../db');

// Maps a MySQL row → API shape (id → _id, so frontend needs no changes)
function toApi(row) {
  if (!row) return null;
  const { id, ...rest } = row;
  return { _id: String(id), ...rest };
}

// 'agasobanuye' | 'original' | null (not set). Anything else → null.
const normalizeVersion = (v) => (v === 'agasobanuye' || v === 'original' ? v : null);
// Translator only makes sense for Agasobanuye titles.
const normalizeTranslator = (version, t) =>
  normalizeVersion(version) === 'agasobanuye' && typeof t === 'string' && t.trim() ? t.trim().slice(0, 100) : null;

const Content = {
  // ── Queries ────────────────────────────────────────────

  async findAll(filter = {}) {
    let sql = 'SELECT * FROM content WHERE 1=1';
    const params = [];

    if (filter.isPublished !== undefined) {
      sql += ' AND isPublished = ?';
      params.push(filter.isPublished ? 1 : 0);
    }
    if (filter.type) {
      sql += ' AND type = ?';
      params.push(filter.type);
    }
    if (filter.category) {
      sql += ' AND category LIKE ?';
      params.push(`%${filter.category}%`);
    }
    // version: 'agasobanuye' | 'original' | 'unset' (not classified yet)
    if (filter.version === 'agasobanuye' || filter.version === 'original') {
      sql += ' AND version = ?';
      params.push(filter.version);
    } else if (filter.version === 'unset') {
      sql += ' AND version IS NULL';
    }
    if (filter.search) {
      sql += ' AND (title LIKE ? OR description LIKE ? OR category LIKE ? OR translator LIKE ?)';
      params.push(`%${filter.search}%`, `%${filter.search}%`, `%${filter.search}%`, `%${filter.search}%`);
    }

    sql += ' ORDER BY createdAt DESC';
    // Optional cap — omitted means "all rows" (original behaviour).
    const limit = Number.parseInt(filter.limit, 10);
    if (Number.isInteger(limit) && limit > 0) {
      sql += ' LIMIT ?';
      params.push(Math.min(limit, 200));
    }
    const [rows] = await db.query(sql, params);
    return rows.map(toApi);
  },

  async findById(id) {
    const [rows] = await db.query('SELECT * FROM content WHERE id = ?', [id]);
    return toApi(rows[0] || null);
  },

  async create(data) {
    const { title, description, thumbnail, videoUrl, type, category, season, episode, isPublished } = data;
    const [result] = await db.query(
      `INSERT INTO content (title, description, thumbnail, videoUrl, type, category, season, episode, isPublished, version, translator)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, description, thumbnail, videoUrl, type, category, season ?? null, episode ?? null, isPublished ? 1 : 0,
       normalizeVersion(data.version), normalizeTranslator(data.version, data.translator)]
    );
    return this.findById(result.insertId);
  },

  async update(id, data) {
    const allowed = ['title', 'description', 'thumbnail', 'videoUrl', 'type', 'category', 'season', 'episode', 'isPublished'];
    const fields  = [];
    const params  = [];

    for (const key of allowed) {
      if (data[key] !== undefined) {
        fields.push(`${key} = ?`);
        params.push(key === 'isPublished' ? (data[key] ? 1 : 0) : (data[key] ?? null));
      }
    }

    if (data.version !== undefined) {
      fields.push('version = ?', 'translator = ?');
      params.push(normalizeVersion(data.version), normalizeTranslator(data.version, data.translator));
    }

    if (fields.length === 0) return this.findById(id);
    params.push(id);
    await db.query(`UPDATE content SET ${fields.join(', ')} WHERE id = ?`, params);
    return this.findById(id);
  },

  /** Set Agasobanuye / Original for many titles at once. Returns how many changed. */
  async setVersionMany(ids, version, translator) {
    const numeric = ids.map((x) => parseInt(x, 10)).filter((n) => Number.isInteger(n) && n > 0);
    if (!numeric.length) return 0;
    const v = normalizeVersion(version);
    const t = typeof translator === 'string' && translator.trim() ? translator.trim().slice(0, 100) : null;
    let sql, params;
    if (v !== 'agasobanuye') { sql = 'UPDATE content SET version = ?, translator = NULL WHERE id IN (?)'; params = [v, numeric]; }
    else if (t)              { sql = 'UPDATE content SET version = ?, translator = ? WHERE id IN (?)'; params = [v, t, numeric]; }
    else                     { sql = 'UPDATE content SET version = ? WHERE id IN (?)'; params = [v, numeric]; }
    const [result] = await db.query(sql, params);
    return result.affectedRows;
  },

  async togglePublish(id) {
    await db.query('UPDATE content SET isPublished = NOT isPublished WHERE id = ?', [id]);
    return this.findById(id);
  },

  async delete(id) {
    const [result] = await db.query('DELETE FROM content WHERE id = ?', [id]);
    return result.affectedRows > 0;
  },

  async count(filter = {}) {
    let sql = 'SELECT COUNT(*) AS n FROM content WHERE 1=1';
    const params = [];
    if (filter.isPublished !== undefined) { sql += ' AND isPublished = ?'; params.push(filter.isPublished ? 1 : 0); }
    if (filter.type)                       { sql += ' AND type = ?';        params.push(filter.type); }
    const [rows] = await db.query(sql, params);
    return rows[0].n;
  },
};

module.exports = Content;
