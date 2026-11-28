// Internet Archive (archive.org) "feature_films" — PUBLIC DOMAIN ONLY.
// Used by the admin "Classics" page. Rights labels are set by uploaders on archive.org,
// so titles are imported as drafts for review.

const SEARCH = 'https://archive.org/advancedsearch.php';
const BASE_QUERY = 'collection:feature_films AND mediatype:movies AND licenseurl:*publicdomain*';
const PAGE_SIZE = 24;

class ArchiveError extends Error {
  constructor(message, status = 502) { super(message); this.status = status; }
}

const isValidIdentifier = (id) => typeof id === 'string' && /^[A-Za-z0-9._-]{1,120}$/.test(id);
// Public domain mark / CC0 / old CC "publicdomain" licence URLs.
const isPublicDomain = (licenseurl) =>
  !!licenseurl && /creativecommons\.org\/(publicdomain\/(mark|zero)\/|licenses\/publicdomain)/i.test(licenseurl);
const thumbUrl = (id) => `https://archive.org/services/img/${encodeURIComponent(id)}`;
const pageUrl  = (id) => `https://archive.org/details/${encodeURIComponent(id)}`;
const fileUrl  = (id, name) =>
  `https://archive.org/download/${encodeURIComponent(id)}/${name.split('/').map(encodeURIComponent).join('/')}`;

async function getJson(url) {
  let res;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { Accept: 'application/json' } });
  } catch {
    throw new ArchiveError('Could not reach archive.org. Try again in a moment.');
  }
  if (res.status === 429) throw new ArchiveError('archive.org is busy. Wait a few seconds and try again.', 429);
  if (!res.ok) throw new ArchiveError(`archive.org error (${res.status}).`);
  return res.json();
}

// Words only: keeps the archive.org query safe from special search syntax.
const searchTerms = (q) => String(q || '').replace(/[^\p{L}\p{N}\s'-]/gu, ' ').trim().split(/\s+/).filter(Boolean).slice(0, 8);
const yearOf = (v) => (v && /^\d{4}/.test(String(v)) ? Number(String(v).slice(0, 4)) : null);

async function searchClassics(q, page, sort) {
  const terms = searchTerms(q);
  const query = terms.length ? `${BASE_QUERY} AND (${terms.map((t) => `title:(${t})`).join(' AND ')})` : BASE_QUERY;
  const sortBy = sort === 'oldest' ? 'year asc' : sort === 'newest' ? 'publicdate desc' : 'downloads desc';
  const params = new URLSearchParams({ q: query, rows: String(PAGE_SIZE), page: String(Math.max(1, page)), output: 'json' });
  for (const f of ['identifier', 'title', 'year', 'downloads']) params.append('fl[]', f);
  params.append('sort[]', sortBy);
  const data = await getJson(`${SEARCH}?${params}`);
  return {
    total: data.response.numFound,
    items: data.response.docs.filter((d) => isValidIdentifier(d.identifier)).map((d) => ({
      identifier: d.identifier,
      title: String(d.title ?? d.identifier),
      year: yearOf(d.year),
      downloads: Number(d.downloads ?? 0),
      thumb: thumbUrl(d.identifier),
    })),
  };
}

// Plain text from archive.org's HTML descriptions.
const toText = (html) =>
  String(Array.isArray(html) ? html.join('\n') : html ?? '')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();

async function getClassic(identifier) {
  if (!isValidIdentifier(identifier)) throw new ArchiveError('Invalid archive.org identifier.', 400);
  const d = await getJson(`https://archive.org/metadata/${encodeURIComponent(identifier)}`);
  const m = d.metadata;
  if (!m) throw new ArchiveError('Not found on archive.org.', 404);
  const files = d.files || [];
  const mp4 = (f) => f.name.toLowerCase().endsWith('.mp4');
  // Best browser-friendly video: full h.264 first, then other MP4 derivatives.
  const ranked = ['h.264', 'h.264 IA', 'MPEG4', '512Kb MPEG4'];
  const video =
    ranked.map((fmt) => files.find((f) => f.format === fmt && mp4(f))).find(Boolean) ||
    files.filter(mp4).sort((a, b) => Number(b.size || 0) - Number(a.size || 0))[0];
  // Picture: a real JPEG the uploader added (largest), else archive.org's item tile.
  // (Items' "PNG" derivative is an audio waveform, and .thumbs/ frames are tiny.)
  const still = files
    .filter((f) => f.format === 'JPEG' && /\.jpe?g$/i.test(f.name) && !f.name.includes('.thumbs/') && f.name !== '__ia_thumb.jpg')
    .sort((a, b) => Number(b.size || 0) - Number(a.size || 0))[0];
  const licenseurl = typeof m.licenseurl === 'string' ? m.licenseurl : null;
  return {
    identifier,
    title: String(m.title ?? identifier),
    year: yearOf(m.year ?? m.date),
    description: toText(m.description).slice(0, 2000),
    licenseurl,
    publicDomain: isPublicDomain(licenseurl),
    runtime: typeof m.runtime === 'string' ? m.runtime : null,
    video: video ? {
      url: fileUrl(identifier, video.name),
      format: video.format || 'MP4',
      sizeMB: video.size ? Math.round(Number(video.size) / 1048576) : null,
      width: video.width ? Number(video.width) : null,
      height: video.height ? Number(video.height) : null,
    } : null,
    thumbnail: still ? fileUrl(identifier, still.name) : thumbUrl(identifier),
    thumbnailIsSmall: !still,
    page: pageUrl(identifier),
  };
}

// archive.org identifier from a video URL we created on import (null for anything else).
const identifierFromVideoUrl = (url) => (String(url).match(/^https:\/\/archive\.org\/download\/([A-Za-z0-9._-]+)\//) || [])[1] || null;

module.exports = { ArchiveError, PAGE_SIZE, searchClassics, getClassic, identifierFromVideoUrl };
