/*
 * Page-view counter for Studio → 📊 Analytics.
 * POST /api/track with JSON { vid, path, ref, lang } — sent by assets/js/site.js on every page the visitor opens.
 * Stores one record per view in Netlify Blobs (see ../lib/analytics.mjs). Never fails loudly: analytics must not
 * break the site.
 */
import { store, json, day, newKey, cleanVid, clip, geo, isBot, parseUA, sameOrigin } from '../lib/analytics.mjs';

export default async (req, context) => {
  if (req.method !== 'POST') return json(405, { ok: false });
  if (!sameOrigin(req)) return json(403, { ok: false });
  const ua = req.headers.get('user-agent') || '';
  if (isBot(ua)) return json(204, null);

  let data;
  try {
    data = JSON.parse((await req.text()).slice(0, 4000));
  } catch {
    return json(400, { ok: false });
  }
  const path = clip(data.path, 200);
  if (!path.startsWith('/')) return json(400, { ok: false });

  let ref = '';
  try {
    const r = new URL(clip(data.ref, 500));
    if (r.host !== new URL(req.url).host) ref = r.host.replace(/^www\./, '');
  } catch {}

  const t = Date.now();
  const view = {
    t,
    vid: cleanVid(data.vid),
    path,
    ref,
    src: clip(data.src, 60), // ?utm_source= / ?ref= on the landing URL
    lang: clip(data.lang, 20),
    ...parseUA(ua),
    ...geo(context),
  };
  try {
    await store().setJSON(`v/${day(t)}/${newKey(t)}`, view);
  } catch (e) {
    console.error('track: could not store the view', e.message);
  }
  return json(204, null);
};

export const config = { path: '/api/track' };
