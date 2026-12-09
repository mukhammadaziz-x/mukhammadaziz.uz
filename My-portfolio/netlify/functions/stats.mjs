/*
 * Read side of the analytics, for Studio → 📊 Analytics.
 * GET /api/stats with "Authorization: Bearer <GitHub token>" — the token Studio already holds after sign-in.
 * Only a token that belongs to the site owner's GitHub account (ANALYTICS_OWNER, default mukhammadaziz-x) is accepted.
 *
 * Returns the whole history (so Studio can show every visit of a returning visitor, however long ago), with the
 * time-on-page records already joined to their page views, plus the contact messages. Studio does the counting.
 *
 * Storage stays small to read: a finished day is folded into d/YYYY-MM-DD, and a finished month into m/YYYY-MM.
 * Folding writes the combined blob first and deletes the parts after; records are de-duplicated, so a fold that
 * was interrupted halfway is simply finished on the next read.
 */
import { getStore } from '@netlify/blobs';
import { json, day } from '../lib/analytics.mjs';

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

const recKey = (r) => [r.t, r.vid, r.pid, r.kind, r.ms, r.path].join('|');
function dedupe(list) {
  const seen = new Set();
  return list.filter((r) => r && !seen.has(recKey(r)) && seen.add(recKey(r)));
}

async function loadAll(s) {
  const now = Date.now();
  const yesterday = day(now - DAY_MS);
  const doneMonth = yesterday.slice(0, 7); // months before this one are finished
  const getJSON = (k) => s.get(k, { type: 'json' }).catch(() => null);
  const keysOf = async (prefix) => (await s.list({ prefix })).blobs.map((b) => b.key);

  const [mKeys, dKeys, vKeys] = await Promise.all([keysOf('m/'), keysOf('d/'), keysOf('v/')]);
  const months = new Map();
  const days = new Map();
  (await mapLimit(mKeys, 10, getJSON)).forEach((list, i) => months.set(mKeys[i].slice(2), Array.isArray(list) ? list : []));
  (await mapLimit(dKeys, 10, getJSON)).forEach((list, i) => days.set(dKeys[i].slice(2), Array.isArray(list) ? list : []));

  // Single page views: today and yesterday stay as they are; older days are folded into d/<day>.
  const live = [];
  const vByDay = new Map();
  for (const k of vKeys) {
    const d = k.slice(2, 12);
    if (!vByDay.has(d)) vByDay.set(d, []);
    vByDay.get(d).push(k);
  }
  for (const [d, keys] of vByDay) {
    const recs = (await mapLimit(keys, 20, getJSON)).filter(Boolean);
    if (d >= yesterday) {
      live.push(...recs);
      continue;
    }
    const list = dedupe([...(days.get(d) || []), ...recs]);
    await s.setJSON(`d/${d}`, list);
    days.set(d, list);
    await mapLimit(keys, 20, (k) => s.delete(k).catch(() => {}));
  }

  // Days of finished months are folded into m/<month>.
  const byMonth = new Map();
  for (const d of days.keys()) {
    const m = d.slice(0, 7);
    if (m >= doneMonth) continue;
    if (!byMonth.has(m)) byMonth.set(m, []);
    byMonth.get(m).push(d);
  }
  for (const [m, ds] of byMonth) {
    const list = dedupe([...(months.get(m) || []), ...ds.flatMap((d) => days.get(d))]);
    await s.setJSON(`m/${m}`, list);
    months.set(m, list);
    await mapLimit(ds, 20, (d) => s.delete(`d/${d}`).catch(() => {}));
    ds.forEach((d) => days.delete(d));
  }

  return dedupe([...[...months.values()].flat(), ...[...days.values()].flat(), ...live]);
}

export default async (req) => {
  if (req.method !== 'GET') return json(405, { ok: false, error: 'Method not allowed' });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!(await isOwner(token))) return json(401, { ok: false, error: 'Sign in to Studio with the site owner’s GitHub token.' });

  try {
    // Strong consistency reads the very latest writes; if this environment can't offer it, read normally
    // (folding is de-duplicated, so either way is safe).
    let s = getStore({ name: 'analytics', consistency: 'strong' });
    let records;
    try {
      records = await loadAll(s);
    } catch (e) {
      if (!/consisten|uncachedEdgeURL/i.test(e.message)) throw e;
      s = getStore('analytics');
      records = await loadAll(s);
    }

    // Join "time on page" records to their page view (largest value per view), and keep only the fields Studio uses.
    const spent = new Map();
    for (const r of records) if (r.kind === 'time' && r.pid) spent.set(r.pid, Math.max(spent.get(r.pid) || 0, r.ms || 0));
    const views = records
      .filter((r) => r.kind !== 'time' && r.path)
      .map((v) => ({
        t: v.t, vid: v.vid, path: v.path, ref: v.ref, src: v.src, ms: (v.pid && spent.get(v.pid)) || 0,
        device: v.device, browser: v.browser, os: v.os, model: v.model, country: v.country, countryName: v.countryName, city: v.city,
        ...(v.bot ? { bot: true } : {}),
      }))
      .sort((a, b) => a.t - b.t);

    const cKeys = (await s.list({ prefix: 'c/' })).blobs.map((b) => b.key).sort().reverse().slice(0, 1000);
    const contacts = (await mapLimit(cKeys, 20, (k) => s.get(k, { type: 'json' }).catch(() => null))).filter(Boolean);

    return json(200, { ok: true, today: day(), first: views.length ? day(views[0].t) : day(), views, contacts });
  } catch (e) {
    console.error('stats:', e.message);
    return json(500, { ok: false, error: 'Could not read analytics: ' + e.message });
  }
};

export const config = { path: '/api/stats' };
