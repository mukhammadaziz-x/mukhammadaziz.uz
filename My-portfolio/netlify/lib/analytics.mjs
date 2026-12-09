/*
 * Shared by the analytics functions (track.mjs, stats.mjs, contact.mjs).
 * Data lives in Netlify Blobs, store "analytics":
 *   v/YYYY-MM-DD/<time>-<rand>  one page view          (stats.mjs folds finished days into d/YYYY-MM-DD)
 *   d/YYYY-MM-DD                all page views of a finished day, as one array
 *   c/<time>-<rand>             one contact-form message (name + email the visitor typed in)
 * No IP address is stored: only the country/city Netlify derives from it and an anonymous random id
 * that the visitor's own browser keeps (localStorage "nz-vid").
 */
import { getStore } from '@netlify/blobs';

export const store = () => getStore('analytics');

export const json = (status, body) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

export const day = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
export const newKey = (t = Date.now()) => `${t}-${Math.random().toString(36).slice(2, 8)}`;

// A visitor id the browser made: 8–32 letters/digits. Anything else is dropped.
export const cleanVid = (v) => (/^[a-z0-9]{8,32}$/i.test(String(v || '')) ? String(v) : '');
export const clip = (v, n) => String(v ?? '').trim().slice(0, n);

export function geo(context) {
  const g = (context && context.geo) || {};
  return {
    country: clip(g.country && g.country.code, 2),
    countryName: clip(g.country && g.country.name, 60),
    region: clip(g.subdivision && g.subdivision.name, 60),
    city: clip(g.city, 60),
  };
}

// Automated visitors. They are stored too, marked bot: true, so nobody real is ever dropped by a wrong guess;
// Studio leaves them out of the lists and only counts them. "bot" must be a word ending ("Googlebot/2.1",
// "YandexBot;"), so a phone model or app name that merely contains the letters is not caught.
export const isBot = (ua) =>
  !ua ||
  /bot(?:[\/;\s)]|$)|crawler|spider|slurp|headlesschrome|lighthouse|pagespeed|facebookexternalhit|embedly|python-|python\/|curl\/|wget\/|axios\/|node-fetch|go-http|java\/|okhttp|scrapy|phantomjs|puppeteer|playwright|selenium/i.test(ua);

// What the visitor used, as far as the user-agent string tells. Anything unknown is left empty (never a guess),
// and Studio still shows the rest: device type, location, time.
export function parseUA(ua) {
  ua = String(ua || '');
  const m = (re) => (ua.match(re) || [])[1] || '';

  // Browsers built into apps (a link tapped in Telegram, Instagram, …).
  const app =
    /Telegram/i.test(ua) ? 'Telegram'
    : /Instagram/.test(ua) ? 'Instagram'
    : /FBAN|FBAV|FB_IAB|FBIOS/.test(ua) ? 'Facebook'
    : /WhatsApp/i.test(ua) ? 'WhatsApp'
    : /LinkedInApp/i.test(ua) ? 'LinkedIn'
    : /musical_ly|BytedanceWebview|TikTok/i.test(ua) ? 'TikTok'
    : /Snapchat/i.test(ua) ? 'Snapchat'
    : /\bLine\//.test(ua) ? 'LINE'
    : /GSA\//.test(ua) ? 'Google app'
    : '';
  const ios = /iPhone|iPad|iPod/.test(ua);
  const engine =
    /Edg(?:e|A|iOS)?\//.test(ua) ? 'Edge'
    : /OPR\/|Opera|OPT\//.test(ua) ? 'Opera'
    : /YaBrowser|Yowser/.test(ua) ? 'Yandex Browser'
    : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /UCBrowser/.test(ua) ? 'UC Browser'
    : /MiuiBrowser/.test(ua) ? 'Mi Browser'
    : /HuaweiBrowser/.test(ua) ? 'Huawei Browser'
    : /DuckDuckGo|Ddg\//.test(ua) ? 'DuckDuckGo'
    : /Vivaldi/.test(ua) ? 'Vivaldi'
    : /Firefox\/|FxiOS/.test(ua) ? 'Firefox'
    : /; wv\)/.test(ua) ? 'In-app browser'
    : /Chrome\/|CriOS/.test(ua) ? 'Chrome'
    : /Version\/[\d.]+.*Safari\//.test(ua) ? 'Safari'
    : ios ? 'In-app browser'
    : '';
  const browser = app ? `${app} in-app browser` : engine;

  const os =
    /Windows NT 10/.test(ua) ? 'Windows 10/11'
    : /Windows/.test(ua) ? 'Windows'
    : ios ? `iOS ${m(/OS (\d+)[_\d]* like Mac/)}`.trim()
    : /Android/.test(ua) ? `Android ${m(/Android (\d+)/)}`.trim()
    : /HarmonyOS/.test(ua) ? 'HarmonyOS'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS'
    : /CrOS/.test(ua) ? 'ChromeOS'
    : /Linux/.test(ua) ? 'Linux'
    : '';

  // Phone model: Telegram names it ("Samsung SM-A525F"), Android WebViews keep it; normal Chrome hides it ("K").
  let model = m(/Telegram-Android\/[\d.]+ \(([^;]+);/) || m(/Android [\d.]+; (?:[a-z]{2}[-_][a-z]{2}; )?([^;)]+?)(?: Build\/|; wv\)|\))/i);
  if (/^(K|wv|Mobile|Linux|U)$/i.test(model)) model = '';
  if (!model) model = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Macintosh/.test(ua) ? 'Mac' : '';

  const device = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'tablet' : /Mobi|iPhone|iPod/.test(ua) ? 'mobile' : 'desktop';
  return { browser, os, device, model: clip(model, 60) };
}

// Requests must come from this site's own pages. A missing or "null" Origin is allowed: image requests and some
// in-app browsers send none.
export function sameOrigin(req) {
  const origin = req.headers.get('origin');
  return !origin || origin === 'null' || origin === new URL(req.url).origin;
}
