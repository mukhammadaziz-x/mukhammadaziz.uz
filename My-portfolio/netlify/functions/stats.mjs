/*
 * Read side of the analytics, for Studio → 📊 Analytics.
 * GET /api/stats?days=30 with "Authorization: Bearer <GitHub token>" — the token Studio already holds after sign-in.
 * Only a token that belongs to the site owner's GitHub account (ANALYTICS_OWNER, default mukhammadaziz-x) is accepted.
 * Returns the raw page views and contact messages of the period; Studio does the counting.
 * Finished days are folded into one blob each (d/YYYY-MM-DD) so later reads stay fast.
 */
import { store, json, day } from '../lib/analytics.mjs';

const OWNER = (process.env.ANALYTICS_OWNER || 'mukhammadaziz-x').toLowerCase();
const DAY_MS = 86400000;
const verified = new Map(); // sha256(token) → time it was checked; reused for 10 minutes

async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Buffer.from(b).toString('hex');
}

async function isOwner(token) {
  if (!token) return false;
  const h = await sha256(token);
  const at = verified.get(h);
  if (at && Date.now() - at < 10 * 60 * 1000) return true;
  const r = await fetch('https://api.github.com/user', {
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'site-analytics' },
  }).catch(() => null);
  if (!r || !r.ok) return false;
  const me = await r.json().catch(() => ({}));
  if (String(me.login || '').toLowerCase() !== OWNER) return false;
  verified.set(h, Date.now());
  return true;
}

// Runs fn over items, at most `limit` at a time.
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

async function loadDay(s, d, finished) {
  if (finished) {
    const folded = await s.get(`d/${d}`, { type: 'json' });
    if (Array.isArray(folded)) return folded;
  }
  const { blobs } = await s.list({ prefix: `v/${d}/` });
  const views = (await mapLimit(blobs, 20, (b) => s.get(b.key, { type: 'json' }).catch(() => null))).filter(Boolean);
  if (finished) {
    await s.setJSON(`d/${d}`, views);
    await mapLimit(blobs, 20, (b) => s.delete(b.key).catch(() => {}));
  }
  return views;
}

export default async (req) => {
  if (req.method !== 'GET') return json(405, { ok: false, error: 'Method not allowed' });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!(await isOwner(token))) return json(401, { ok: false, error: 'Sign in to Studio with the site owner’s GitHub token.' });

  const days = Math.min(90, Math.max(1, parseInt(new URL(req.url).searchParams.get('days'), 10) || 30));
  const now = Date.now();
  const yesterday = day(now - DAY_MS);
  const dates = Array.from({ length: days }, (_, i) => day(now - (days - 1 - i) * DAY_MS));

  try {
    const s = store();
    const perDay = await mapLimit(dates, 8, (d) => loadDay(s, d, d < yesterday));
    const views = perDay.flat().sort((a, b) => a.t - b.t);

    const { blobs } = await s.list({ prefix: 'c/' });
    const recent = blobs.map((b) => b.key).sort().reverse().slice(0, 500);
    const contacts = (await mapLimit(recent, 20, (k) => s.get(k, { type: 'json' }).catch(() => null))).filter(Boolean);

    return json(200, { ok: true, from: dates[0], to: dates[dates.length - 1], views, contacts });
  } catch (e) {
    console.error('stats:', e.message);
    return json(500, { ok: false, error: 'Could not read analytics: ' + e.message });
  }
};

export const config = { path: '/api/stats' };
