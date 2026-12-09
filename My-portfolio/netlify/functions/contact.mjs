/*
 * Contact form → Telegram, and a copy for Studio → 📊 Analytics.
 * POST /api/contact with JSON { name, email, message, vid, "bot-field" }.
 * The bot token never reaches the browser: it lives only in Netlify environment variables
 *   TELEGRAM_BOT_TOKEN  — from @BotFather
 *   TELEGRAM_CHAT_ID    — your chat id (where messages arrive)
 * The message is also saved in Netlify Blobs with the visitor's anonymous id, so Studio can put the name and email
 * the visitor typed next to that visitor's page views. It counts as delivered if either Telegram or the copy worked.
 */
import { store, newKey, cleanVid, geo, parseUA } from '../lib/analytics.mjs';

const LIMITS = { name: 100, email: 200, message: 3500 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export default async (req, context) => {
  if (req.method !== 'POST') return json(405, { ok: false, error: 'Method not allowed' });

  // Only accept submissions from this site's own pages.
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin) return json(403, { ok: false, error: 'Forbidden' });

  let data;
  try {
    data = await req.json();
  } catch {
    return json(400, { ok: false, error: 'Invalid request' });
  }

  // Honeypot: bots fill the hidden field. Pretend success so they don't retry.
  if (String(data['bot-field'] ?? '').trim()) return json(200, { ok: true });

  const name = String(data.name ?? '').trim();
  const email = String(data.email ?? '').trim();
  const message = String(data.message ?? '').trim();
  if (!name || !email || !message) return json(400, { ok: false, error: 'Please fill in all fields.' });
  if (!EMAIL_RE.test(email)) return json(400, { ok: false, error: 'Please enter a valid email.' });
  if (name.length > LIMITS.name || email.length > LIMITS.email || message.length > LIMITS.message) {
    return json(400, { ok: false, error: 'The message is too long.' });
  }

  // Saved first, so the message is not lost even if Telegram is down.
  let saved = false;
  try {
    const t = Date.now();
    // The device too, so Studio can list this person even if their page views never arrived.
    const ua = parseUA(req.headers.get('user-agent') || '');
    await store().setJSON(`c/${newKey(t)}`, { t, vid: cleanVid(data.vid), name, email, message, ...ua, ...geo(context) });
    saved = true;
  } catch (e) {
    console.error('contact: could not save the message', e.message);
  }

  const sent = await sendTelegram(`📬 New message from mukhammadaziz.uz\n\n👤 Name: ${name}\n✉️ Email: ${email}\n\n💬 ${message}`);
  if (!sent && !saved) return json(502, { ok: false, error: 'Could not deliver the message.' });
  return json(200, { ok: true });
};

// Plain text (no parse_mode), so nothing the visitor types can inject formatting or links.
async function sendTelegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.error('contact: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not set');
    return false;
  }
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
    });
    const res = await r.json().catch(() => ({}));
    if (r.ok && res.ok) return true;
    console.error('contact: Telegram error', r.status, res.description);
  } catch (e) {
    console.error('contact: Telegram request failed', e.message);
  }
  return false;
}

export const config = { path: '/api/contact' };
