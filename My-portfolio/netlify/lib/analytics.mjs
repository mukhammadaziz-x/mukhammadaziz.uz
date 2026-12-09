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

export const isBot = (ua) =>
  !ua || /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|python|curl|wget|axios|node-fetch|go-http|java\/|okhttp|scrapy|phantom|puppeteer|playwright|selenium/i.test(ua);

export function parseUA(ua) {
  ua = String(ua || '');
  const browser =
    /Edg\//.test(ua) ? 'Edge'
    : /OPR\/|Opera/.test(ua) ? 'Opera'
    : /YaBrowser/.test(ua) ? 'Yandex'
    : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /Firefox\/|FxiOS/.test(ua) ? 'Firefox'
    : /Chrome\/|CriOS/.test(ua) ? 'Chrome'
    : /Safari\//.test(ua) ? 'Safari'
    : 'Other';
  const os =
    /Windows/.test(ua) ? 'Windows'
    : /iPhone|iPad|iPod/.test(ua) ? 'iOS'
    : /Android/.test(ua) ? 'Android'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS'
    : /CrOS/.test(ua) ? 'ChromeOS'
    : /Linux/.test(ua) ? 'Linux'
    : 'Other';
  const device = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'tablet' : /Mobi|iPhone|iPod/.test(ua) ? 'mobile' : 'desktop';
  return { browser, os, device };
}

// Requests must come from this site's own pages (a missing Origin is allowed: some browsers omit it on same-origin).
export function sameOrigin(req) {
  const origin = req.headers.get('origin');
  return !origin || origin === new URL(req.url).origin;
}
