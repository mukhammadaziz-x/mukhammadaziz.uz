/*
 * Page-view counter for Studio → 📊 Analytics. Sent by assets/js/site.js to /api/p (the old /api/track still works):
 *   { vid, pid, path, ref, src, lang, model }   when the visitor opens a page (pid: an id for this one page view)
 *   { kind: 'time', vid, pid, ms }              how long that page was on screen, sent when the visitor leaves it
 * As a POST body, or — the fallback that works in every browser — as GET ?d=<the same JSON> from an image request.
 * One record per message in Netlify Blobs (see ../lib/analytics.mjs); Studio joins the two by pid.
 * Suspected bots are stored too, marked bot: true, so a wrong guess never loses a real visitor.
 * Never fails loudly: analytics must not break the site.
 */
import { store, json, day, newKey, cleanVid, clip, geo, isBot, parseUA, sameOrigin } from '../lib/analytics.mjs';

const done = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

export default async (req, context) => {
  if (req.method !== 'POST' && req.method !== 'GET') return json(405, { ok: false });
  if (!sameOrigin(req)) return json(403, { ok: false });

  let data;
  try {
    const raw = req.method === 'GET' ? new URL(req.url).searchParams.get('d') || '' : await req.text();
    data = JSON.parse(raw.slice(0, 4000));
  } catch {
    return json(400, { ok: false });
  }
  if (!data || typeof data !== 'object') return json(400, { ok: false });

  const ua = req.headers.get('user-agent') || '';
  const bot = isBot(ua) || undefined;
  const t = Date.now();
  const save = async (rec) => {
    try {
      await store().setJSON(`v/${day(t)}/${newKey(t)}`, rec);
    } catch (e) {
      console.error('track: could not store', e.message);
    }
    return done();
  };

  if (data.kind === 'time') {
    const ms = Math.round(Number(data.ms));
    const pid = cleanVid(data.pid);
    if (!pid || !(ms >= 1000 && ms <= 4 * 3600 * 1000)) return json(400, { ok: false });
    return save({ t, kind: 'time', vid: cleanVid(data.vid), pid, ms });
  }

  const path = clip(data.path, 200);
  if (!path.startsWith('/')) return json(400, { ok: false });

  let ref = '';
  try {
    const r = new URL(clip(data.ref, 500));
    if (r.host !== new URL(req.url).host) ref = r.host.replace(/^www\./, '');
  } catch {}

  const device = parseUA(ua);
  const model = clip(data.model, 60); // from the browser's client hints, where it gives one
  return save({
    t,
    vid: cleanVid(data.vid),
    pid: cleanVid(data.pid),
    path,
    ref,
    src: clip(data.src, 60), // ?utm_source= / ?ref= on the landing URL
    lang: clip(data.lang, 20),
    ...device,
    model: model || device.model,
    ...geo(context),
    bot,
  });
};

export const config = { path: ['/api/p', '/api/track'] };
