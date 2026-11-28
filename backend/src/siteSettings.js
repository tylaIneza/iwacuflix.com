// Editable site settings, stored as JSON in backend/data/site-settings.json.
// No database involved.
const fs   = require('fs/promises');
const path = require('path');

const DEFAULT_SETTINGS = {
  heroHeadline: 'Stories Beyond Borders',
  heroIntro:
    'Discover unforgettable African stories, powerful performances, and global entertainment — all in one place.',
  africanMode: 'auto',          // 'auto' | 'categories' | 'hidden'
  africanCategories: [],        // used when africanMode is 'categories'
};
const LIMITS = { heroHeadline: 60, heroIntro: 220, africanCategories: 10 };
const MODES  = ['auto', 'categories', 'hidden'];

const DIR  = path.join(__dirname, '../data');
const FILE = path.join(DIR, 'site-settings.json');

const text = (v, fallback) => (typeof v === 'string' && v.trim() ? v : fallback);
const cleanList = (v) =>
  Array.isArray(v)
    ? [...new Set(v.filter((x) => typeof x === 'string').map((x) => x.trim()).filter((x) => x && x.length <= 100))]
    : [];

async function getSiteSettings() {
  try {
    const saved = JSON.parse(await fs.readFile(FILE, 'utf8'));
    return {
      heroHeadline:      text(saved.heroHeadline, DEFAULT_SETTINGS.heroHeadline),
      heroIntro:         text(saved.heroIntro, DEFAULT_SETTINGS.heroIntro),
      africanMode:       MODES.includes(saved.africanMode) ? saved.africanMode : 'auto',
      africanCategories: cleanList(saved.africanCategories).slice(0, LIMITS.africanCategories),
    };
  } catch {
    return { ...DEFAULT_SETTINGS, africanCategories: [] };
  }
}

function validateSettings(body = {}) {
  const clean = (v) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '');
  const headline = clean(body.heroHeadline);
  const intro    = clean(body.heroIntro);
  const mode     = body.africanMode ?? 'auto';
  const cats     = cleanList(body.africanCategories);
  if (!headline) return { error: 'Headline is required.' };
  if (!intro)    return { error: 'The line under the headline is required.' };
  if (headline.length > LIMITS.heroHeadline) return { error: `Headline must be at most ${LIMITS.heroHeadline} characters.` };
  if (intro.length > LIMITS.heroIntro)       return { error: `The line under the headline must be at most ${LIMITS.heroIntro} characters.` };
  if (!MODES.includes(mode)) return { error: 'Unknown African Cinema option.' };
  if (mode === 'categories' && cats.length === 0) return { error: 'Choose at least one category for the African Cinema section.' };
  if (cats.length > LIMITS.africanCategories) return { error: `Choose at most ${LIMITS.africanCategories} categories.` };
  return { value: { heroHeadline: headline, heroIntro: intro, africanMode: mode, africanCategories: cats } };
}

async function saveSiteSettings(value) {
  await fs.mkdir(DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`; // write-then-rename: never half-written
  await fs.writeFile(tmp, JSON.stringify(value, null, 2), 'utf8');
  await fs.rename(tmp, FILE);
  return value;
}

module.exports = { DEFAULT_SETTINGS, LIMITS, getSiteSettings, validateSettings, saveSiteSettings };
