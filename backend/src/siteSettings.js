// Editable site text, stored as JSON in backend/data/site-settings.json.
// No database involved.
const fs   = require('fs/promises');
const path = require('path');

const DEFAULT_SETTINGS = {
  heroHeadline: 'Stories Beyond Borders',
  heroIntro:
    'Discover unforgettable African stories, powerful performances, and global entertainment — all in one place.',
};
const LIMITS = { heroHeadline: 60, heroIntro: 220 };

const DIR  = path.join(__dirname, '../data');
const FILE = path.join(DIR, 'site-settings.json');

async function getSiteSettings() {
  try {
    const saved = JSON.parse(await fs.readFile(FILE, 'utf8'));
    return {
      heroHeadline: typeof saved.heroHeadline === 'string' && saved.heroHeadline.trim() ? saved.heroHeadline : DEFAULT_SETTINGS.heroHeadline,
      heroIntro:    typeof saved.heroIntro === 'string' && saved.heroIntro.trim()       ? saved.heroIntro    : DEFAULT_SETTINGS.heroIntro,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function validateSettings(body = {}) {
  const clean = (v) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '');
  const headline = clean(body.heroHeadline);
  const intro    = clean(body.heroIntro);
  if (!headline) return { error: 'Headline is required.' };
  if (!intro)    return { error: 'The line under the headline is required.' };
  if (headline.length > LIMITS.heroHeadline) return { error: `Headline must be at most ${LIMITS.heroHeadline} characters.` };
  if (intro.length > LIMITS.heroIntro)       return { error: `The line under the headline must be at most ${LIMITS.heroIntro} characters.` };
  return { value: { heroHeadline: headline, heroIntro: intro } };
}

async function saveSiteSettings(value) {
  await fs.mkdir(DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`; // write-then-rename: never half-written
  await fs.writeFile(tmp, JSON.stringify(value, null, 2), 'utf8');
  await fs.rename(tmp, FILE);
  return value;
}

module.exports = { DEFAULT_SETTINGS, LIMITS, getSiteSettings, validateSettings, saveSiteSettings };
