const express = require('express');
const path    = require('path');
const multer  = require('multer');
const Content = require('../models/Content');
const Message = require('../models/Message');
const SiteSettings = require('../siteSettings');

const router = express.Router();

// ── Multer: thumbnail uploads ──────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../../uploads')),
  filename:    (req, file, cb) => cb(null, `thumb_${Date.now()}${path.extname(file.originalname)}`),
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) return cb(new Error('Images only'));
    cb(null, true);
  },
});

// Upload thumbnail → return URL
router.post('/upload', upload.single('thumbnail'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
  const url = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
  res.json({ url });
});

// Dashboard stats
router.get('/stats', async (req, res) => {
  try {
    const [total, movies, series, published, unreadMessages] = await Promise.all([
      Content.count(),
      Content.count({ type: 'movie' }),
      Content.count({ type: 'series' }),
      Content.count({ isPublished: true }),
      Message.countUnread(),
    ]);
    res.json({ total, movies, series, published, unpublished: total - published, unreadMessages });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// List ALL content (including unpublished)
router.get('/content', async (req, res) => {
  try {
    const { type, search, version } = req.query;
    const items = await Content.findAll({
      ...(type    && { type }),
      ...(search  && { search }),
      ...(version && { version }),
    });
    res.json(items);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Create content
router.post('/content', async (req, res) => {
  try {
    const required = ['title', 'description', 'thumbnail', 'videoUrl', 'type', 'category'];
    for (const f of required) {
      if (!req.body[f]) return res.status(400).json({ message: `${f} is required` });
    }
    const item = await Content.create(req.body);
    res.status(201).json(item);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update content
// Bulk: mark many titles as Agasobanuye / Original (or clear). Must come before /content/:id.
router.put('/content/version', async (req, res) => {
  const { ids, version, translator } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) return res.status(400).json({ message: 'Select at least one title' });
  if (ids.length > 500) return res.status(400).json({ message: 'Too many titles at once (max 500)' });
  if (version !== 'agasobanuye' && version !== 'original' && version !== null)
    return res.status(400).json({ message: 'Unknown version' });
  try {
    res.json({ updated: await Content.setVersionMany(ids.map(String), version, translator) });
  } catch (err) {
    console.error('Bulk version error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/content/:id', async (req, res) => {
  try {
    const item = await Content.update(req.params.id, req.body);
    if (!item) return res.status(404).json({ message: 'Content not found' });
    res.json(item);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Toggle publish/unpublish
router.put('/content/:id/publish', async (req, res) => {
  try {
    const item = await Content.togglePublish(req.params.id);
    if (!item) return res.status(404).json({ message: 'Content not found' });
    res.json(item);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete content
router.delete('/content/:id', async (req, res) => {
  try {
    const deleted = await Content.delete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Content not found' });
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ── Contact messages ────────────────────────────────────────

// List messages (filterable by status/category/search)
router.get('/messages', async (req, res) => {
  try {
    const { status, category, search } = req.query;
    const items = await Message.findAll({
      ...(status   && { status }),
      ...(category && { category }),
      ...(search   && { search }),
    });
    res.json(items);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get single message
router.get('/messages/:id', async (req, res) => {
  try {
    const item = await Message.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Message not found' });
    res.json(item);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Mark read/unread
router.put('/messages/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['read', 'unread'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    const item = await Message.setStatus(req.params.id, status);
    if (!item) return res.status(404).json({ message: 'Message not found' });
    res.json(item);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete message
router.delete('/messages/:id', async (req, res) => {
  try {
    const deleted = await Message.delete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Message not found' });
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ── Editable homepage text ─────────────────────────────────
router.get('/settings', async (req, res) => {
  res.json({
    settings: await SiteSettings.getSiteSettings(),
    defaults: SiteSettings.DEFAULT_SETTINGS,
    limits:   SiteSettings.LIMITS,
  });
});

router.put('/settings', async (req, res) => {
  const { value, error } = SiteSettings.validateSettings(req.body);
  if (error) return res.status(400).json({ message: error });
  try {
    res.json({ settings: await SiteSettings.saveSiteSettings(value) });
  } catch (err) {
    console.error('Settings save error:', err);
    res.status(500).json({ message: 'Could not save settings' });
  }
});

// ── Classics: public-domain films from archive.org ─────────
const Archive = require('../archive');
const db      = require('../db');

async function archiveIdsOnSite() {
  const [rows] = await db.query("SELECT videoUrl FROM content WHERE videoUrl LIKE 'https://archive.org/download/%'");
  return new Set(rows.map((r) => Archive.identifierFromVideoUrl(r.videoUrl)).filter(Boolean));
}

// Browse: ?q=&page=1&sort=popular|oldest|newest
router.get('/classics/search', async (req, res) => {
  const sort = ['popular', 'oldest', 'newest'].includes(req.query.sort) ? req.query.sort : 'popular';
  const page = Math.min(500, Math.max(1, Number(req.query.page) || 1));
  try {
    const [r, added] = await Promise.all([Archive.searchClassics(req.query.q || '', page, sort), archiveIdsOnSite()]);
    res.json({ total: r.total, page, pageSize: Archive.PAGE_SIZE, items: r.items.map((i) => ({ ...i, added: added.has(i.identifier) })) });
  } catch (err) {
    res.status(err.status || 502).json({ message: err.message || 'Search failed' });
  }
});

// Details of one film: ?id=identifier
router.get('/classics/item', async (req, res) => {
  try { res.json(await Archive.getClassic(String(req.query.id || ''))); }
  catch (err) { res.status(err.status || 502).json({ message: err.message || 'Lookup failed' }); }
});

// Add as a DRAFT. Everything is re-read from archive.org and re-checked here.
router.post('/classics/import', async (req, res) => {
  try {
    const identifier = String((req.body || {}).identifier || '');
    const category = String((req.body || {}).category || '').trim().slice(0, 100) || 'Classics';
    if ((await archiveIdsOnSite()).has(identifier)) return res.status(409).json({ message: 'This film is already on Iwacuflix.' });
    const d = await Archive.getClassic(identifier);
    if (!d.publicDomain) return res.status(422).json({ message: 'Not marked public domain on archive.org, so it can\u2019t be added.' });
    if (!d.video) return res.status(422).json({ message: 'This item has no browser-playable MP4 video.' });
    if (d.video.url.length > 500 || d.thumbnail.length > 500) return res.status(422).json({ message: 'This item\u2019s file links are too long to store.' });
    const item = await Content.create({
      title: d.title.slice(0, 255),
      description: d.description || `${d.year ? `A ${d.year} ` : 'A '}public domain film from the Internet Archive.`,
      thumbnail: d.thumbnail,
      videoUrl: d.video.url,
      type: 'movie',
      category,
      isPublished: false,     // draft: review, then publish from Manage
      version: 'original',    // original language → Worldwide
    });
    res.status(201).json({ item });
  } catch (err) {
    if (err instanceof Archive.ArchiveError) return res.status(err.status).json({ message: err.message });
    console.error('Classics import error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
