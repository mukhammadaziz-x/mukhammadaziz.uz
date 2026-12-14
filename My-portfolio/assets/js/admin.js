/* Studio (admin panel): login, block editor for data/content.json, live preview and GitHub publishing. */
(function () {
  'use strict';
  const { esc, icon, slugify, RESERVED } = window.NZ;
  const $ = (s, r = document) => r.querySelector(s);

  /* ================= schema ================= */
  const COLORS = ['default', 'gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'];
  const F = {
    text: (k, label, ph) => ({ k, t: 'text', label, ph }),
    area: (k, label, ph) => ({ k, t: 'textarea', label, ph }),
    url: (k = 'url', label = 'Link') => ({ k, t: 'url', label, ph: '/page  ·  https://…  ·  /#section' }),
    icon: (k = 'icon', label = 'Icon') => ({ k, t: 'icon', label, ph: '🚀  ·  si:github  ·  assets/…png' }),
    image: (k, label = 'Image') => ({ k, t: 'image', label, ph: 'assets/images/…  or  https://…' }),
    video: (k, label = 'Video') => ({ k, t: 'video', label, ph: '⬆ upload an MP4  ·  or paste a YouTube / Vimeo link' }),
    color: (k = 'color', label = 'Color') => ({ k, t: 'select', label, opts: COLORS }),
    select: (k, label, opts) => ({ k, t: 'select', label, opts }),
    check: (k, label) => ({ k, t: 'check', label }),
    num: (k, label) => ({ k, t: 'number', label }),
  };
  const MD = '**bold**, *italic*, `code`, [link](url). Blank line = new paragraph, "- " / "1. " = list.';

  const SCHEMA = {
    text: { label: 'Text', glyph: '¶', desc: 'Paragraphs and lists', fields: [F.area('text', 'Text', MD), F.color('color', 'Text color')] },
    h1: { label: 'Heading 1', glyph: 'H1', desc: 'Big section heading', fields: [F.text('text', 'Heading'), F.check('underline', 'Line under the heading')] },
    h2: { label: 'Heading 2', glyph: 'H2', desc: 'Medium heading', fields: [F.text('text', 'Heading'), F.check('underline', 'Line under the heading')] },
    h3: { label: 'Heading 3', glyph: 'H3', desc: 'Small heading', fields: [F.text('text', 'Heading'), F.check('underline', 'Line under the heading')] },
    linklist: { label: 'Page links', glyph: '🔗', desc: 'Notion-style list of links to pages or sites', items: [F.url('url', 'Page or URL'), F.icon('icon', 'Icon (empty = page icon)'), F.text('prefix', 'Muted prefix', 'e.g. Telegram'), F.text('label', 'Label (empty = page title)')] },
    database: { label: 'Table', glyph: '▦', desc: 'Notion database: Name · Tags · Note', fields: [F.text('title', 'Table title (optional)'), F.text('tagColors', 'Tag colors', 'easy=orange, medium=blue, advanced=green')], items: [F.text('name', 'Name'), F.url('url', 'Opens page'), F.icon('icon', 'Icon'), F.text('tags', 'Tags', 'comma, separated'), F.text('note', 'Note')], rowPage: true },
    columns: { label: 'Columns', glyph: '▥', desc: 'Side-by-side columns of blocks', columns: true },
    callout: { label: 'Callout', glyph: '💡', desc: 'Box with icon — can hold other blocks', fields: [F.icon('icon', 'Icon (empty = none)'), F.color('color', 'Background'), F.area('text', 'Text', MD)], children: true },
    bookmark: { label: 'Bookmark', glyph: '🔖', desc: 'Link preview card', fields: [F.url('url', 'URL'), F.text('title', 'Title'), F.text('desc', 'Description'), F.image('image', 'Preview image')] },
    image: { label: 'Image', glyph: '🖼', desc: 'Picture, click to zoom', fields: [F.image('src'), F.text('caption', 'Caption'), F.select('width', 'Width', ['full', 'medium', 'small'])] },
    video: { label: 'Video', glyph: '🎬', desc: 'Upload an MP4 or paste a YouTube / Vimeo link', fields: [F.video('src', 'Video'), F.image('poster', 'Poster image (made automatically on upload)'), F.text('caption', 'Caption'), F.select('width', 'Width', ['full', 'medium', 'small'])] },
    quote: { label: 'Quote', glyph: '❝', desc: 'Quote or highlighted list', fields: [F.area('text', 'Quote', MD), F.text('author', 'Author')] },
    toggle: { label: 'Toggle', glyph: '▸', desc: 'Collapsible section', fields: [F.text('title', 'Title'), F.area('text', 'Hidden text', MD), F.check('open', 'Open by default')], children: true },
    bullets: { label: 'List', glyph: '•', desc: 'Bulleted or numbered list', fields: [F.area('text', 'Items', 'One item per line'), F.check('ordered', 'Numbered list')] },
    divider: { label: 'Divider', glyph: '—', desc: 'Horizontal line', fields: [] },
    button: { label: 'Button', glyph: '⏺', desc: 'Call to action', fields: [F.text('label', 'Label'), F.url(), F.icon()] },
    links: { label: 'Link cards', glyph: '▤', desc: 'Big clickable rows with subtitle', items: [F.icon(), F.text('label', 'Label'), F.text('desc', 'Subtitle'), F.url()] },
    cards: { label: 'Icon cards', glyph: '▦', desc: 'Grid of cards with icon', fields: [F.select('columns', 'Columns', ['2', '3', '4'])], items: [F.icon(), F.text('title', 'Title'), F.area('desc', 'Description'), F.url()] },
    gallery: { label: 'Gallery', glyph: '🗂', desc: 'Image cards with tags', fields: [F.select('columns', 'Columns', ['1', '2', '3', '4'])], items: [F.image('image', 'Cover image'), F.text('title', 'Title'), F.text('desc', 'Description'), F.text('tags', 'Tags', 'comma, separated'), F.url()] },
    posts: { label: 'Subpage list', glyph: '📰', desc: 'Cards for every subpage (blog posts…) — new ones appear by themselves', fields: [F.text('from', 'Subpages of', 'empty = this page  ·  e.g. blog'), F.select('columns', 'Columns', ['2', '1', '3']), F.text('empty', 'Text when there are none', 'Nothing here yet.')] },
    badges: { label: 'Badges', glyph: '🏷', desc: 'Colored pills', items: [F.text('label', 'Label'), F.color(), F.url()] },
    inline: { label: 'Inline links', glyph: '↔', desc: 'Links in one row', items: [F.icon(), F.text('label', 'Label'), F.url()] },
    timeline: { label: 'Timeline', glyph: '⏱', desc: 'Experience / education', items: [F.text('date', 'Date', '2024 — 2025'), F.text('title', 'Title'), F.text('subtitle', 'Subtitle'), F.area('text', 'Description')] },
    progress: { label: 'Skill bars', glyph: '▬', desc: 'Percent bars', items: [F.text('label', 'Skill'), F.num('value', 'Percent')] },
    form: { label: 'Contact form', glyph: '✉', desc: 'Messages arrive in Netlify → Forms', fields: [F.text('button', 'Button text', 'Send message'), F.text('success', 'Message after sending', 'Thanks! Your message has been sent.')] },
  };

  const SITE_FIELDS = [
    F.text('title', 'Site title (browser tab / SEO)'),
    F.area('description', 'SEO description'),
    F.url('url', 'Site URL (for sitemap & share links)'),
    F.image('image', 'Share image (Telegram / social previews)'),
    F.icon('brandIcon', 'Navbar icon'),
    F.text('brandText', 'Navbar text'),
    F.select('defaultTheme', 'Default theme', ['dark', 'light']),
    F.area('footer', 'Footer (empty = none)', MD + ' {year} = current year.'),
  ];
  const NAV_FIELDS = [F.icon(), F.text('label', 'Label'), F.url(), F.check('highlight', 'Highlighted')];
  const PAGE_FIELDS = [
    F.text('title', 'Title'),
    F.icon('icon', 'Page icon (emoji, si:…, or photo)'),
    { k: 'cover', t: 'image', label: 'Cover', ph: 'empty = gradient · none = no cover · several images, comma separated = collage' },
    F.area('description', 'SEO description'),
    F.text('date', 'Date (orders subpage lists)', 'YYYY-MM-DD'),
    F.check('draft', 'Draft — not published, links to it are hidden'),
    F.check('fullWidth', 'Full width'),
    F.check('hideTitle', 'Hide title'),
  ];

  const blankItem = (type) => {
    const it = {};
    SCHEMA[type].items.forEach((f) => (it[f.k] = f.t === 'check' ? false : f.t === 'number' ? 50 : f.t === 'select' ? f.opts[0] : ''));
    return it;
  };
  const blank = (type) => {
    const s = SCHEMA[type];
    const b = { type };
    (s.fields || []).forEach((f) => (b[f.k] = f.t === 'check' ? false : f.t === 'select' ? f.opts[0] : ''));
    if (type === 'cards') b.columns = '3';
    if (type === 'gallery') b.columns = '2';
    if (type === 'callout') b.icon = '💡';
    if (s.items) b.items = [blankItem(type)];
    if (s.children) b.children = [];
    if (s.columns) b.columns = [{ blocks: [] }, { blocks: [] }];
    return b;
  };

  /* ================= state ================= */
  const DRAFT_KEY = 'nz-draft';
  const SESSION_KEY = 'nz-session';
  const FAILS_KEY = 'nz-fails';
  const IDLE_LIMIT = 60 * 60 * 1000; // auto log-out after an hour without activity
  const REMEMBER_LIMIT = 30 * 24 * 3600 * 1000; // "Remember me": stays signed in on this device for 30 days
  const DEFAULT_REPO = { owner: 'mukhammadaziz-x', repo: 'mukhammadaziz.uz', branch: 'main', root: 'My-portfolio' };

  let session = null; // { user, owner, repo, branch, root, token }
  let vault = null; // contents of data/auth.json
  let content = null;
  let baseSha = null;
  let baseContent = null; // content.json as loaded / last published — the common base for merging

  let dirty = false;
  let view = 'page:';
  const collapsed = new Set();
  const overrides = {}; // uploaded-but-not-yet-deployed images → blob URLs for the preview

  const store = {
    get(k, s = localStorage) { try { return JSON.parse(s.getItem(k)); } catch (e) { return null; } },
    set(k, v, s = localStorage) { try { s.setItem(k, JSON.stringify(v)); } catch (e) { toast('Could not save locally: ' + e.message, 'err'); } },
    del(k, s = localStorage) { try { s.removeItem(k); } catch (e) {} },
  };

  const getAt = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), content);
  function setAt(path, value) {
    const keys = path.split('.');
    const last = keys.pop();
    keys.reduce((o, k) => o[k], content)[last] = value;
  }
  const pageIndex = () => content.pages.findIndex((p) => 'page:' + (p.slug || '') === view);
  const sortedPages = () => content.pages.map((p, i) => ({ p, i })).sort((a, b) => (a.p.slug || '').localeCompare(b.p.slug || ''));

  /* ================= crypto vault (login) ================= */
  // The GitHub token is encrypted with AES-256-GCM using a key derived from login + password (PBKDF2-SHA256).
  const ITERATIONS = 600000;
  const te = new TextEncoder();
  const toB64 = (buf) => b64encodeBytes(new Uint8Array(buf));
  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function deriveKey(user, password, salt, iterations) {
    const base = await crypto.subtle.importKey('raw', te.encode(user.trim().toLowerCase() + '\n' + password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function seal(user, password, secret) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(user, password, salt, ITERATIONS);
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(secret)));
    return { v: 1, kdf: 'PBKDF2-SHA256', iterations: ITERATIONS, cipher: 'AES-256-GCM', salt: toB64(salt), iv: toB64(iv), data: toB64(data) };
  }
  async function unseal(v, user, password) {
    const key = await deriveKey(user, password, fromB64(v.salt), v.iterations || ITERATIONS);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(v.iv) }, key, fromB64(v.data));
    return JSON.parse(new TextDecoder().decode(plain));
  }

  /* ================= GitHub ================= */
  function b64encodeBytes(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  const b64encode = (str) => b64encodeBytes(te.encode(str));
  const b64decode = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

  const gh = {
    repoPath(rel, c) {
      const root = String(c.root || '').replace(/^\/+|\/+$/g, '');
      return (root ? root + '/' : '') + rel;
    },
    async api(method, rel, body, c = session) {
      if (!c || !c.token) throw new Error('Not signed in.');
      const p = gh.repoPath(rel, c).split('/').map(encodeURIComponent).join('/');
      const url = `https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/contents/${p}` + (method === 'GET' ? `?ref=${encodeURIComponent(c.branch)}` : '');
      const r = await fetch(url, {
        method,
        cache: 'no-store',
        headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${c.token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (r.status === 404 && method === 'GET') return null;
      const data = await r.json().catch(() => ({}));
      if (r.status === 401) throw new Error('GitHub rejected the token (expired or revoked). Update it in 👤 Account.');
      if (!r.ok) throw new Error(`GitHub ${r.status}: ${data.message || r.statusText}`);
      return data;
    },
    async getJson(rel, c) {
      const d = await gh.api('GET', rel, null, c);
      return d ? { sha: d.sha, json: JSON.parse(b64decode(d.content)) } : null;
    },
    // An older version of a file by its blob sha (the base a saved draft was made from).
    async blobJson(sha, c = session) {
      const r = await fetch(`https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/git/blobs/${encodeURIComponent(sha)}`, {
        cache: 'force-cache',
        headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${c.token}`, 'X-GitHub-Api-Version': '2022-11-28' },
      });
      if (!r.ok) throw new Error(`GitHub ${r.status}`);
      return JSON.parse(b64decode((await r.json()).content));
    },
    putFile(rel, b64, message, sha, c = session) {
      return gh.api('PUT', rel, { message, content: b64, branch: c.branch, ...(sha ? { sha } : {}) }, c);
    },
  };

  /* ================= gate: login & first-time setup ================= */
  const gateForm = $('#gate-form');
  let gateMode = 'login';
  const gateError = (msg) => ($('#gate-error').textContent = msg || '');

  function showGate(mode) {
    gateMode = mode;
    const setup = mode === 'setup';
    $('#gate').hidden = false;
    $('#app').hidden = true;
    $('#setup-fields').hidden = !setup;
    $('#gate-title').textContent = setup ? 'Set up your Studio' : 'Sign in';
    $('#gate-sub').textContent = setup ? 'Choose a login and a strong password. You only do this once.' : 'Studio for your site.';
    $('#gate-btn').textContent = setup ? 'Create login' : 'Sign in';
    gateForm.elements.password.autocomplete = setup ? 'new-password' : 'current-password';
    if (setup) {
      const old = store.get('nz-gh') || {}; // token saved by an older version of the admin
      for (const k of ['owner', 'repo', 'branch', 'root']) gateForm.elements[k].value = old[k] ?? DEFAULT_REPO[k];
      gateForm.elements.token.value = old.token || '';
    }
    gateForm.elements.username.focus();
  }

  function lockedFor() {
    const f = store.get(FAILS_KEY) || {};
    return Math.max(0, (f.until || 0) - Date.now());
  }
  function registerFail() {
    const f = store.get(FAILS_KEY) || { n: 0 };
    f.n = (f.n || 0) + 1;
    if (f.n >= 5) f.until = Date.now() + Math.min(15 * 60, 30 * 2 ** (f.n - 5)) * 1000;
    store.set(FAILS_KEY, f);
  }

  gateForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    gateError('');
    const v = Object.fromEntries(new FormData(gateForm));
    const btn = $('#gate-btn');
    const wait = lockedFor();
    if (wait) return gateError(`Too many attempts. Try again in ${Math.ceil(wait / 1000)} s.`);
    if (!window.crypto || !crypto.subtle) return gateError('This page must be opened over HTTPS.');

    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = gateMode === 'setup' ? 'Encrypting…' : 'Unlocking…';
    try {
      if (gateMode === 'setup') {
        if (v.username.trim().length < 3) throw new Error('Login must be at least 3 characters.');
        if (v.password.length < 10) throw new Error('Password must be at least 10 characters.');
        if (v.password !== v.password2) throw new Error('Passwords do not match.');
        if (!v.token.trim()) throw new Error('Paste your GitHub token.');
        const cfg = { owner: v.owner.trim(), repo: v.repo.trim(), branch: v.branch.trim() || 'main', root: v.root.trim(), token: v.token.trim() };
        const probe = await gh.api('GET', 'data/content.json', null, cfg);
        if (!probe) throw new Error('data/content.json was not found with these repository settings.');
        const existing = await gh.api('GET', 'data/auth.json', null, cfg);
        const sealed = await seal(v.username, v.password, cfg);
        await gh.putFile('data/auth.json', b64encode(JSON.stringify(sealed, null, 2) + '\n'), 'Set up Studio login', existing && existing.sha, cfg);
        store.del('nz-gh');
        vault = sealed;
        startSession({ ...cfg, user: v.username.trim() }, !!v.remember);
        toast('Login created. From now on sign in with your login and password.', 'ok');
      } else {
        let cfg;
        try {
          cfg = await unseal(vault, v.username, v.password);
        } catch (err) {
          registerFail();
          throw new Error('Wrong login or password.');
        }
        store.del(FAILS_KEY);
        startSession({ ...cfg, user: v.username.trim() }, !!v.remember);
      }
      gateForm.reset();
    } catch (err) {
      gateError(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  });

  // The session lives in sessionStorage (gone when the tab closes, and after an hour without activity), or with
  // "Remember me" in localStorage: it survives closing the browser, for 30 days from sign-in. Log out ends both.
  const sessionStore = (s) => (s && s.remember ? localStorage : sessionStorage);
  const stillValid = (s) =>
    !!(s && s.token) && (s.remember ? Date.now() - (s.since || 0) < REMEMBER_LIMIT : Date.now() - (s.active || 0) < IDLE_LIMIT);
  function savedSession() {
    for (const where of [sessionStorage, localStorage]) {
      const s = store.get(SESSION_KEY, where);
      if (stillValid(s)) return s;
      store.del(SESSION_KEY, where);
    }
    return null;
  }

  function startSession(s, remember) {
    setSession(s, remember);
    enterStudio();
  }
  function setSession(s, remember = false) {
    session = { ...s, remember, since: remember && session && session.remember ? session.since : Date.now() };
    store.del(SESSION_KEY, remember ? sessionStorage : localStorage);
    store.set(SESSION_KEY, { ...session, active: Date.now() }, sessionStore(session));
    $('#who').textContent = s.user;
  }
  function logout() {
    store.del(SESSION_KEY, sessionStorage);
    store.del(SESSION_KEY, localStorage);
    session = null;
    dirty = false; // unpublished changes stay saved in localStorage
    location.reload();
  }
  // Idle timeout (a remembered session only ends after its 30 days).
  const touch = () => session && store.set(SESSION_KEY, { ...session, active: Date.now() }, sessionStore(session));
  ['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, touch, { passive: true }));
  setInterval(() => {
    if (!session) return;
    const s = store.get(SESSION_KEY, sessionStore(session));
    if (!stillValid(s)) logout();
  }, 60 * 1000);

  // Three-way merge of content.json — shared with the code→main GitHub Action (assets/js/merge3.js).
  const { merge3 } = window.NZMerge;

  const clone = (v) => JSON.parse(JSON.stringify(v));
  // Combines this editor's changes with what GitHub holds now; returns a toast-ready note.
  function mergeRemote(remoteJson) {
    const { result, conflicts } = merge3(baseContent || {}, clone(content), remoteJson);
    content = normalize(result);
    baseContent = clone(remoteJson);
    return conflicts.length
      ? `Merged with newer changes from GitHub; ${conflicts.length} place(s) were changed on both sides — your version was kept.`
      : 'Merged with newer changes from GitHub — nothing was lost.';
  }

  /* ================= studio boot ================= */
  async function enterStudio() {
    $('#gate').hidden = true;
    $('#app').hidden = false;
    $('#who').textContent = session.user;
    setStatus('busy', 'Loading…');
    let remote = null;
    try {
      remote = await gh.getJson('data/content.json');
    } catch (e) {
      toast(e.message, 'err');
    }
    if (remote) {
      content = normalize(remote.json);
      baseSha = remote.sha;
      baseContent = clone(content);
    } else {
      // Fallback: the published copy (drafts are not included in it).
      content = normalize(await fetch('/data/content.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => ({})));
      toast('Loaded the published copy — drafts are missing until GitHub is reachable.', 'warn');
    }
    const draft = store.get(DRAFT_KEY);
    if (draft && draft.content) {
      if (draft.baseSha && draft.baseSha === baseSha) {
        content = normalize(draft.content);
        dirty = true;
        toast('Restored your unpublished changes.', 'info', true);
      } else {
        // The site changed since the draft was saved (a publish elsewhere, or a push from a computer):
        // combine both instead of making the owner choose which one to lose.
        const draftBase = draft.base || (draft.baseSha && remote ? await gh.blobJson(draft.baseSha).catch(() => null) : null);
        if (draftBase && remote) {
          const { result, conflicts } = merge3(draftBase, draft.content, remote.json);
          content = normalize(result);
          dirty = true;
          toast(
            `Restored your unpublished changes and combined them with newer changes from GitHub${conflicts.length ? ` (${conflicts.length} place(s) changed on both sides — yours kept)` : ''}.`,
            'info',
            true
          );
        } else if (confirm(`You have unpublished local changes from ${new Date(draft.savedAt).toLocaleString()}, but the site changed since then. Restore your local changes anyway?`)) {
          content = normalize(draft.content);
          dirty = true;
          toast('Restored your unpublished changes.', 'info', true);
        } else store.del(DRAFT_KEY);
      }
    }
    setStatus(dirty ? 'dirty' : 'ok', dirty ? 'Unpublished changes' : 'Up to date');
    renderEditor();
    pushPreview();
  }

  function normalize(c) {
    c = c && typeof c === 'object' ? c : {};
    c.site = c.site || {};
    c.site.nav = Array.isArray(c.site.nav) ? c.site.nav : [];
    c.pages = Array.isArray(c.pages) ? c.pages : [];
    if (!c.pages.some((p) => !p.slug)) c.pages.unshift({ slug: '', title: 'Home', icon: '👋', cover: '', blocks: [] });
    c.pages.forEach((p) => (p.blocks = Array.isArray(p.blocks) ? p.blocks : []));
    return c;
  }

  /* ================= rendering: editor ================= */
  function renderSidebar() {
    $('#page-list').innerHTML = sortedPages()
      .map(({ p }) => {
        const v = 'page:' + (p.slug || '');
        const depth = p.slug ? p.slug.split('/').length : 0;
        return `<button class="a-side-item${view === v ? ' active' : ''}${p.draft ? ' is-draft' : ''}" data-act="open" data-target="${esc(v)}" style="--depth:${depth}" title="/${esc(p.slug || '')}">
          <span class="a-side-ico">${icon(p.icon || '📄', 'side-ico')}</span><span class="a-side-name">${esc(p.title || 'Untitled')}</span>${p.draft ? '<i class="a-dot" title="Draft"></i>' : ''}</button>`;
      })
      .join('');
    $('#collections').innerHTML = collections()
      .map(({ p, n }) => `<button class="a-side-item${view === 'list:' + p.slug ? ' active' : ''}" data-act="open" data-target="list:${esc(p.slug)}">
          <span class="a-side-ico">${icon(p.icon || '📄', 'side-ico')}</span><span class="a-side-name">All ${esc(p.title)}</span><i class="a-count">${n}</i></button>`)
      .join('');
    document.querySelector('.a-side-item[data-target="site"]').classList.toggle('active', view === 'site');
    document.querySelector('.a-side-item[data-target="analytics"]').classList.toggle('active', view === 'analytics');
    $('#page-urls').innerHTML = sortedPages().map(({ p }) => `<option value="/${esc(p.slug || '')}">${esc(p.title)}</option>`).join('');
  }

  // Subpages of a page, newest date first; and the top-level pages that have any (Blog, Projects…).
  const subpagesOf = (slug) =>
    content.pages
      .filter((p) => p.slug && p.slug.slice(0, p.slug.lastIndexOf('/') + 1) === slug + '/')
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || (a.title || '').localeCompare(b.title || ''));
  const collections = () => content.pages.filter((p) => p.slug && !p.slug.includes('/')).map((p) => ({ p, n: subpagesOf(p.slug).length })).filter((c) => c.n || hasList(c.p.slug));
  const hasList = (slug) => {
    const pg = content.pages.find((p) => p.slug === slug);
    const walk = (bs) => (bs || []).some((b) => (b.type === 'posts' && String(b.from || slug).replace(/^\/+|\/+$/g, '') === slug) || (Array.isArray(b.columns) && b.columns.some((c) => walk(c.blocks))));
    return !!pg && walk(pg.blocks);
  };

  const thumb = (v, t) => {
    const first = String(v || '').split(',')[0].trim();
    if (!first || first === 'none') return `<span class="muted">${t === 'icon' ? '·' : '—'}</span>`;
    if (t === 'video') return `<span class="ico a-thumb-ico ico-emoji">${/youtu\.?be|vimeo\.com/i.test(first) ? '▶️' : '🎬'}</span>`;
    return icon(overrides[first] || first, 'a-thumb-ico');
  };

  function field(f, path, value) {
    const id = 'f-' + path.replace(/\./g, '-');
    const p = esc(path);
    const ph = f.ph ? ` placeholder="${esc(f.ph)}"` : '';
    let input;
    switch (f.t) {
      case 'textarea':
        input = `<textarea id="${id}" data-path="${p}" rows="${Math.min(12, Math.max(2, String(value ?? '').split('\n').length + 1))}"${ph}>${esc(value)}</textarea>`;
        break;
      case 'select':
        input = `<select id="${id}" data-path="${p}">${f.opts.map((o) => `<option${String(value ?? '') === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
        break;
      case 'check':
        return `<label class="a-check"><input type="checkbox" data-path="${p}"${value ? ' checked' : ''}> ${esc(f.label)}</label>`;
      case 'number':
        input = `<input id="${id}" type="number" min="0" max="100" data-path="${p}" value="${esc(value)}">`;
        break;
      case 'icon':
      case 'image':
      case 'video':
        input = `<div class="a-media"><span class="a-thumb" data-thumb="${p}" data-kind="${f.t}">${thumb(value, f.t)}</span>
          <input id="${id}" data-path="${p}" value="${esc(value)}"${ph}>
          <button type="button" class="a-mini" data-act="upload" data-path="${p}" data-kind="${f.t}" title="Upload ${f.t === 'video' ? 'video' : 'image'}">⬆</button></div>`;
        break;
      case 'url':
        input = `<input id="${id}" data-path="${p}" value="${esc(value)}"${ph} list="page-urls" spellcheck="false">`;
        break;
      default:
        input = `<input id="${id}" data-path="${p}" value="${esc(value)}"${ph}>`;
    }
    return `<label class="a-field" for="${id}"><span>${esc(f.label)}</span>${input}</label>`;
  }

  function renderEditor() {
    const ed = $('#editor');
    const scroll = ed.scrollTop;
    $('#layout').classList.toggle('stats-view', view === 'analytics'); // the preview pane has nothing to show here
    if (view === 'analytics') {
      ed.innerHTML = `
        <div class="a-head"><h1>📊 <span>Analytics</span></h1>
          <div class="a-head-actions">
            <select id="stats-days" class="a-input st-days" title="Period">
              ${[[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days'], [0, 'All time']].map(([d, l]) => `<option value="${d}"${d === statsDays ? ' selected' : ''}>${l}</option>`).join('')}
            </select>
            <button class="a-btn ghost" data-act="stats-refresh" title="Load again">↻ Refresh</button>
          </div></div>
        <div id="stats"></div>`;
      renderSidebar();
      return loadStats(false);
    }
    if (view.startsWith('list:')) {
      const parent = view.slice(5);
      const pg = content.pages.find((p) => p.slug === parent);
      if (!pg) {
        view = 'page:';
        return renderEditor();
      }
      const kids = subpagesOf(parent);
      ed.innerHTML = `
        <div class="a-head"><h1>${icon(pg.icon || '📄', 'head-ico')} <span>All ${esc(pg.title)}</span></h1>
          <div class="a-head-actions">
            <button class="a-btn ghost" data-act="open" data-target="page:${esc(parent)}" title="Edit the /${esc(parent)} page itself">✎ ${esc(pg.title)} page</button>
            <button class="a-btn primary" data-act="page-new" data-parent="${esc(parent)}">＋ Add new</button>
          </div></div>
        ${kids.length ? `<div class="st-table-wrap"><table class="st-table a-list"><thead><tr><th>Title</th><th>Status</th><th>Date</th><th></th></tr></thead><tbody>${kids
          .map(
            (p) => `<tr><td><button class="a-list-title" data-act="open" data-target="page:${esc(p.slug)}">${icon(p.icon || '📄', 'side-ico')} <b>${esc(p.title || 'Untitled')}</b></button>
                <div class="muted small">/${esc(p.slug)}${p.description ? ' · ' + esc(p.description.slice(0, 90)) : ' · <i>no description</i>'}</div></td>
              <td>${p.draft ? '<span class="draft-pill">draft</span>' : '<span class="a-live">● published</span>'}</td>
              <td class="nowrap">${esc(p.date || '—')}</td>
              <td class="nowrap a-list-acts"><button class="a-btn ghost small" data-act="open" data-target="page:${esc(p.slug)}">Edit</button>
                ${p.draft ? '' : `<a class="a-btn ghost small" href="/${esc(p.slug)}" target="_blank" rel="noopener" title="Open the live page">↗</a>`}
                <button class="a-btn ghost small danger" data-act="page-del" data-slug="${esc(p.slug)}">Delete</button></td></tr>`
          )
          .join('')}</tbody></table></div>`
          : `<div class="a-card"><p class="muted">Nothing here yet. <button class="a-btn primary small" data-act="page-new" data-parent="${esc(parent)}">＋ Add the first one</button></p></div>`}
        ${hasList(parent) ? `<p class="muted small">The /${esc(parent)} page lists these automatically (Subpage list block). Drafts stay hidden until you untick Draft.</p>`
          : `<p class="muted small">Tip: add a <b>Subpage list</b> block to the /${esc(parent)} page to show these as cards automatically.</p>`}`;
      renderSidebar();
      return;
    }
    if (view === 'site') {
      const s = content.site;
      ed.innerHTML = `
        <div class="a-head"><h1>⚙️ Site settings</h1></div>
        <section class="a-card">${SITE_FIELDS.map((f) => field(f, 'site.' + f.k, s[f.k])).join('')}</section>
        <h3 class="a-sub">Navbar links</h3>
        <section class="a-card">${itemsEditor(s.nav || [], 'site.nav', NAV_FIELDS, 'nav')}</section>`;
    } else {
      const pi = pageIndex();
      if (pi < 0) {
        view = 'page:';
        return renderEditor();
      }
      const pg = content.pages[pi];
      const base = `pages.${pi}`;
      ed.innerHTML = `
        <div class="a-head">
          <h1>${icon(pg.icon || '📄', 'head-ico')} <span>${esc(pg.title || 'Untitled')}</span>${pg.draft ? '<span class="draft-pill">draft</span>' : ''}</h1>
          <div class="a-head-actions">
            ${pg.draft ? '' : `<a class="a-btn ghost" href="/${esc(pg.slug || '')}" target="_blank" rel="noopener" title="Open the live page">↗</a>`}
            <button class="a-btn ghost" data-act="page-new" data-parent="${esc(pg.slug || '')}" title="Create a page inside this one">＋ Subpage</button>
            ${pg.slug ? `<button class="a-btn ghost danger" data-act="page-del">Delete</button>` : ''}
          </div>
        </div>
        <details class="a-card a-page-props"${pg.__new ? ' open' : ''}>
          <summary>Page properties <span class="muted small">/${esc(pg.slug || '')}</span></summary>
          ${pg.slug ? `<label class="a-field"><span>URL</span><div class="a-slug"><span>/</span><input data-slug value="${esc(pg.slug)}" spellcheck="false"></div></label>` : '<p class="muted small">This is the home page (<code>/</code>).</p>'}
          ${PAGE_FIELDS.filter((f) => (pg.slug || f.k !== 'draft') && ((pg.slug || '').includes('/') || f.k !== 'date')).map((f) => field(f, `${base}.${f.k}`, pg[f.k])).join('')}
        </details>
        ${blockList(pg.blocks, `${base}.blocks`)}`;
      delete pg.__new;
    }
    ed.scrollTop = scroll;
    renderSidebar();
  }

  const addBar = (lp, at) => `<div class="a-add"><button class="a-add-btn" data-act="block-menu" data-list="${esc(lp)}" data-at="${at}" title="Add a block here">＋</button></div>`;
  const blockList = (list, lp) => `<div class="a-blocks">${addBar(lp, 0)}${(list || []).map((b, i) => blockEditor(b, lp, i) + addBar(lp, i + 1)).join('')}</div>`;

  function blockEditor(b, lp, i) {
    const path = `${lp}.${i}`;
    const s = SCHEMA[b.type];
    const actions = `<span class="a-actions">
      <button class="a-mini" data-act="block-move" data-list="${esc(lp)}" data-i="${i}" data-dir="-1" title="Move up">↑</button>
      <button class="a-mini" data-act="block-move" data-list="${esc(lp)}" data-i="${i}" data-dir="1" title="Move down">↓</button>
      <button class="a-mini" data-act="block-dup" data-list="${esc(lp)}" data-i="${i}" title="Duplicate">⧉</button>
      <button class="a-mini danger" data-act="block-del" data-list="${esc(lp)}" data-i="${i}" title="Delete">✕</button></span>`;
    if (!s) return `<div class="a-block"><div class="a-block-head"><b>Unknown block “${esc(b.type)}”</b>${actions}</div></div>`;
    let body = (s.fields || []).map((f) => field(f, `${path}.${f.k}`, b[f.k])).join('');
    if (s.items) body += itemsEditor(b.items || [], `${path}.items`, s.items, b.type);
    if (s.children) body += `<div class="a-nest"><div class="a-nest-label">Blocks inside</div>${blockList(b.children, `${path}.children`)}</div>`;
    if (s.columns) {
      const cols = Array.isArray(b.columns) ? b.columns : [];
      body += `<div class="a-cols">${cols
        .map(
          (c, ci) => `<div class="a-col"><div class="a-col-head"><span>Column ${ci + 1}</span>
            <button class="a-mini danger" data-act="col-del" data-path="${esc(path)}" data-ci="${ci}" title="Remove column">✕</button></div>
            ${blockList(c.blocks, `${path}.columns.${ci}.blocks`)}</div>`
        )
        .join('')}</div>${cols.length < 5 ? `<button class="a-btn ghost small" data-act="col-add" data-path="${esc(path)}">＋ Column</button>` : ''}`;
    }
    return `<div class="a-block${collapsed.has(path) ? ' collapsed' : ''}${s.children || s.columns ? ' is-container' : ''}">
      <div class="a-block-head">
        <button class="a-collapse" data-act="collapse" data-key="${esc(path)}" title="Collapse">${collapsed.has(path) ? '▸' : '▾'}</button>
        <span class="a-glyph">${esc(s.glyph)}</span><b>${esc(s.label)}</b>
        <span class="a-summary">${esc(summaryOf(b))}</span>
        ${actions}
      </div>
      <div class="a-block-body">${body}</div>
    </div>`;
  }
  function summaryOf(b) {
    const t = b.text || b.title || b.label || b.src || b.url || '';
    if (t) return String(t).replace(/\s+/g, ' ').slice(0, 70);
    if (b.items) return `${b.items.length} item${b.items.length === 1 ? '' : 's'}`;
    if (Array.isArray(b.columns)) return `${b.columns.length} columns`;
    return '';
  }

  function itemsEditor(list, path, fields, type) {
    const rowPage = SCHEMA[type] && SCHEMA[type].rowPage;
    return `<div class="a-items">${list
      .map(
        (it, ii) => `<div class="a-item">
          <div class="a-item-head"><span class="muted small">#${ii + 1}</span>
            <span class="a-actions">
              ${rowPage && !it.url ? `<button class="a-mini" data-act="row-page" data-path="${esc(path)}.${ii}" title="Create a subpage for this row">📄＋</button>` : ''}
              <button class="a-mini" data-act="item-move" data-path="${esc(path)}" data-ii="${ii}" data-dir="-1" title="Move up">↑</button>
              <button class="a-mini" data-act="item-move" data-path="${esc(path)}" data-ii="${ii}" data-dir="1" title="Move down">↓</button>
              <button class="a-mini danger" data-act="item-del" data-path="${esc(path)}" data-ii="${ii}" title="Remove">✕</button>
            </span></div>
          <div class="a-item-fields">${fields.map((f) => field(f, `${path}.${ii}.${f.k}`, it[f.k])).join('')}</div>
        </div>`
      )
      .join('')}
      <button class="a-btn ghost small" data-act="item-add" data-path="${esc(path)}" data-type="${esc(type)}">＋ Add ${type === 'database' ? 'row' : 'item'}</button></div>`;
  }

  /* ================= preview ================= */
  const frame = $('#preview');
  let previewTimer = null;
  function pushPreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => {
      if (!frame.contentWindow || !content) return;
      const slug = /^(page|list):/.test(view) ? view.slice(5) : '';
      frame.contentWindow.postMessage({ type: 'nz-preview', content: withOverrides(content), slug }, location.origin);
    }, 120);
  }
  function withOverrides(c) {
    if (!Object.keys(overrides).length) return c;
    return JSON.parse(JSON.stringify(c), (k, v) => (typeof v === 'string' && overrides[v] ? overrides[v] : v));
  }
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data || !content) return;
    if (e.data.type === 'nz-ready') pushPreview();
    // Clicking a page link inside the preview opens that page in the editor too.
    if (e.data.type !== 'nz-navigate') return;
    const slug = String(e.data.slug || '');
    if (content.pages.some((p) => (p.slug || '') === slug)) {
      view = 'page:' + slug;
      collapsed.clear();
      renderEditor();
      $('#editor').scrollTop = 0;
    } else if (/^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*$/.test(slug) && !RESERVED.includes(slug.split('/')[0])) {
      // A link to a page that doesn't exist yet (e.g. a new project card): offer to create it right there.
      if (!confirm(`/${slug} doesn't exist yet. Create this page now?`)) return;
      const cut = slug.lastIndexOf('/');
      const parent = cut > 0 && content.pages.some((p) => p.slug === slug.slice(0, cut)) ? slug.slice(0, cut) : '';
      openPageModal(parent);
      const seg = parent ? slug.slice(cut + 1) : slug;
      pageForm.elements.slug.value = seg;
      slugTouched = true;
      pageForm.elements.title.value = seg.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    }
  });

  /* ================= persistence ================= */
  let saveTimer = null;
  function changed(structural) {
    dirty = true;
    setStatus('dirty', 'Unpublished changes');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => store.set(DRAFT_KEY, { content, baseSha, base: baseContent, savedAt: Date.now() }), 300);
    if (structural) renderEditor();
    pushPreview();
  }
  function setStatus(kind, text) {
    $('#status').className = 'a-status ' + kind;
    $('#status-text').textContent = text;
  }

  function validate() {
    const seen = new Set();
    for (const p of content.pages) {
      const s = p.slug || '';
      if (seen.has(s)) return `Two pages use the same URL “/${s}”.`;
      seen.add(s);
      if (s && !s.split('/').every((seg) => /^[a-z0-9][a-z0-9-]*$/.test(seg))) return `Invalid URL “/${s}” — use lowercase letters, numbers, dashes and “/”.`;
      if (s && RESERVED.includes(s.split('/')[0])) return `“/${s}” is reserved — choose another URL.`;
    }
    if (content.pages.find((p) => !p.slug).draft) return 'The home page cannot be a draft.';
    return null;
  }

  let publishing = false;
  async function publish() {
    if (publishing || !session || !content) return;
    const problem = validate();
    if (problem) return toast(problem, 'err');
    publishing = true;
    setStatus('busy', 'Publishing…');
    try {
      let note = '';
      for (let attempt = 1; ; attempt++) {
        const remote = await gh.getJson('data/content.json');
        if (remote && baseSha && remote.sha !== baseSha) {
          // GitHub changed since this editor loaded (e.g. a push from a computer): merge, never overwrite.
          note = mergeRemote(remote.json);
          baseSha = remote.sha;
          renderEditor();
          pushPreview();
          const issue = validate();
          if (issue) throw new Error(`${note} ${issue}`);
        }
        try {
          const res = await gh.putFile('data/content.json', b64encode(JSON.stringify(content, null, 2) + '\n'), 'Update site content via Studio', remote ? remote.sha : undefined);
          baseSha = res.content.sha;
          baseContent = clone(content);
          break;
        } catch (e) {
          // 409: someone committed between our read and write — read again and merge again.
          if (attempt < 3 && /GitHub 409/.test(e.message)) continue;
          throw e;
        }
      }
      dirty = false;
      store.del(DRAFT_KEY);
      setStatus('ok', 'Published');
      toast(`Published! Netlify will redeploy the site in about a minute.${note ? ' ' + note : ''}`, 'ok');
    } catch (e) {
      setStatus('dirty', 'Unpublished changes');
      toast(e.message, 'err');
    } finally {
      publishing = false;
    }
  }

  /* pdf-thumb:start */
  // Renders the first page of a PDF to a PNG blob in the browser (pdf.js from cdnjs, loaded on first use).
  // Browsers can't show a PDF inside <img>, so PDFs uploaded into image fields get this preview instead.
  const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/';
  let pdfjsLib = null;
  async function pdfToPng(file, maxWidth = 1400) {
    if (!pdfjsLib) {
      pdfjsLib = await import(PDFJS + 'pdf.min.mjs');
      pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs';
    }
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    try {
      const page = await pdf.getPage(1);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(3, maxWidth / base.width) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; // transparent PDF backgrounds would turn black in some viewers
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      return await new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('Could not render the PDF'))), 'image/png'));
    } finally {
      pdf.destroy();
    }
  }
  /* pdf-thumb:end */

  /* video-poster:start */
  // Grabs a frame from the first second of a video as a JPEG poster. Also proves the browser can play the file:
  // formats it can't decode (e.g. iPhone HEVC .mov) are rejected here, before anything is uploaded.
  async function videoPoster(file, maxWidth = 1280) {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    try {
      await new Promise((ok, fail) => {
        v.onloadeddata = ok;
        v.onerror = () => fail(new Error('This video can’t be played in a browser — export it as MP4 (H.264) or WebM.'));
        v.src = url;
      });
      const t = Math.min(1, (v.duration || 0) / 10); // not the very first frame, which is often black
      if (t > 0) await new Promise((ok) => { v.onseeked = ok; v.currentTime = t; });
      const scale = Math.min(1, maxWidth / v.videoWidth);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(v.videoWidth * scale);
      canvas.height = Math.round(v.videoHeight * scale);
      canvas.getContext('2d').drawImage(v, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('Could not make a poster'))), 'image/jpeg', 0.85));
      return { blob, width: v.videoWidth, height: v.videoHeight, duration: v.duration };
    } finally {
      v.removeAttribute('src');
      v.load();
      URL.revokeObjectURL(url);
    }
  }
  /* video-poster:end */

  /* video-compress:start */
  // GitHub's API refuses big uploads ("input too large"), so large videos are re-encoded in the browser first
  // (Mediabunny + WebCodecs, hardware-accelerated where available): H.264 MP4, short side ≤ 720 px, with the
  // bitrate chosen so the result lands under targetBytes. Audio is copied as-is when possible (Chrome on Linux
  // can't encode AAC), otherwise re-encoded. Returns { blob, audioLost }.
  const MEDIABUNNY = 'https://cdn.jsdelivr.net/npm/mediabunny@1.65.2/dist/bundles/mediabunny.min.mjs';
  let mediabunny = null;
  async function compressVideo(file, targetBytes, onProgress) {
    if (!mediabunny) mediabunny = await import(MEDIABUNNY);
    const { Input, Output, BlobSource, BufferTarget, Mp4OutputFormat, Conversion, Quality, ALL_FORMATS } = mediabunny;
    const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
    const duration = await input.computeDuration();
    if (!(duration > 0)) throw new Error('Could not read the length of this video.');
    const audioBps = 192000; // budget for a copied audio track
    const videoBps = Math.min(2500000, Math.floor((targetBytes * 8 * 0.9) / duration) - audioBps); // 10% headroom
    if (videoBps < 350000) {
      throw new Error(`This video is too long (${Math.round(duration / 60)} min) to keep good quality on the site — upload it to YouTube and paste the link instead.`);
    }
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
    const conversion = await Conversion.init({
      input,
      output,
      video: (track) => {
        const w = track.displayWidth;
        const h = track.displayHeight;
        return { ...(w <= h ? { width: Math.min(w, 720) } : { height: Math.min(h, 720) }), codec: 'avc', quality: new Quality({ bitrate: videoBps }) };
      },
    });
    if (!conversion.isValid) {
      throw new Error(`This browser can’t convert this video (${conversion.discardedTracks.map((t) => t.reason).join(', ')}). Try Chrome, or upload it to YouTube and paste the link.`);
    }
    const audioLost = conversion.discardedTracks.some((d) => d.track.isAudioTrack());
    if (onProgress) conversion.onProgress = onProgress;
    await conversion.execute();
    return { blob: new Blob([output.target.buffer], { type: 'video/mp4' }), audioLost };
  }
  /* video-compress:end */

  const VIDEO_UPLOAD_MB = 15; // bigger files are compressed first — GitHub's API rejects large uploads
  const VIDEO_INPUT_MAX_MB = 500;
  function uploadVideo(path) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'video/mp4,video/webm,.mp4,.m4v,.webm,.mov';
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      const MB = 1048576;
      if (file.size > VIDEO_INPUT_MAX_MB * MB) {
        return toast(`Video is ${(file.size / MB).toFixed(0)} MB — too big to process here. Upload it to YouTube and paste the link instead.`, 'err');
      }
      const base = `${Date.now()}-${file.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'video'}`;
      let ext = /\.webm$/i.test(file.name) ? '.webm' : '.mp4';
      try {
        setStatus('busy', 'Checking the video…');
        const poster = await videoPoster(file);
        let data = file;
        let note = '';
        if (file.size > VIDEO_UPLOAD_MB * MB) {
          setStatus('busy', 'Compressing video… 0%');
          const res = await compressVideo(file, VIDEO_UPLOAD_MB * MB, (p) => setStatus('busy', `Compressing video… ${Math.round(p * 100)}%`));
          data = res.blob;
          ext = '.mp4';
          note = ` — compressed ${(file.size / MB).toFixed(0)} → ${(data.size / MB).toFixed(1)} MB` + (res.audioLost ? ' (this browser could not keep the sound — use YouTube if it matters)' : '');
          if (data.size > VIDEO_UPLOAD_MB * 1.15 * MB) throw new Error(`Even compressed the video is ${(data.size / MB).toFixed(1)} MB — upload it to YouTube and paste the link instead.`);
        }
        const rel = `assets/uploads/${base}${ext}`;
        setStatus('busy', `Uploading video (${(data.size / MB).toFixed(1)} MB)…`);
        await gh.putFile(rel, b64encodeBytes(new Uint8Array(await data.arrayBuffer())), `Upload ${base}${ext} via Studio`);
        overrides[rel] = URL.createObjectURL(data);
        setAt(path, rel);
        // Fill the poster next to the video field if it's empty.
        const owner = getAt(path.replace(/\.[^.]+$/, ''));
        if (owner && typeof owner === 'object' && !String(owner.poster || '').trim()) {
          const posterRel = `assets/uploads/${base}-poster.jpg`;
          await gh.putFile(posterRel, b64encodeBytes(new Uint8Array(await poster.blob.arrayBuffer())), `Upload ${base}-poster.jpg (video poster) via Studio`);
          overrides[posterRel] = URL.createObjectURL(poster.blob);
          owner.poster = posterRel;
        }
        // Portrait (phone) videos look better narrower.
        if (owner && owner.type === 'video' && poster.height > poster.width && (!owner.width || owner.width === 'full')) owner.width = 'medium';
        toast(`Uploaded ${base}${ext}${note}`, note.includes('could not') ? 'err' : 'ok');
        changed(true);
      } catch (e) {
        setStatus(dirty ? 'dirty' : 'ok', dirty ? 'Unpublished changes' : 'Up to date');
        toast(e.message, 'err');
      }
    };
    input.click();
  }

  function upload(path) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*,.svg,.pdf';
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) return toast('File is larger than 5 MB — please compress it first.', 'err');
      const ext = (file.name.match(/\.[a-z0-9]+$/i) || [''])[0].toLowerCase();
      const base = `${Date.now()}-${file.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'file'}`;
      const name = base + ext;
      let rel = 'assets/uploads/' + name;
      try {
        setStatus('busy', 'Uploading…');
        await gh.putFile(rel, b64encodeBytes(new Uint8Array(await file.arrayBuffer())), `Upload ${name} via Studio`);
        overrides[rel] = URL.createObjectURL(file);
        let note = '';
        if (ext === '.pdf') {
          // Show the PDF's first page as the picture; the card itself links to the PDF.
          const pdfRel = rel;
          try {
            setStatus('busy', 'Making a preview of the PDF…');
            const png = await pdfToPng(file);
            const pngRel = `assets/uploads/${base}.png`;
            await gh.putFile(pngRel, b64encodeBytes(new Uint8Array(await png.arrayBuffer())), `Upload ${base}.png (PDF preview) via Studio`);
            overrides[pngRel] = URL.createObjectURL(png);
            rel = pngRel;
            // Gallery / card items have a "url" field next to the image: fill it with the PDF if it's empty.
            const owner = getAt(path.replace(/\.[^.]+$/, ''));
            if (owner && typeof owner === 'object' && 'url' in owner && !/\.url$/.test(path) && !String(owner.url || '').trim()) owner.url = pdfRel;
            note = ' — the first page is used as the picture, the card opens the PDF';
          } catch (e) {
            console.warn('PDF preview failed', e);
            note = ' — could not make a preview, upload a PNG/JPG of it for the picture';
          }
        }
        // Covers can hold several images (a collage): uploads are appended there.
        const cur = String(getAt(path) || '').trim();
        setAt(path, /\.cover$/.test(path) && cur && cur !== 'none' ? `${cur}, ${rel}` : rel);
        toast('Uploaded ' + name + note, note.includes('could not') ? 'err' : 'ok');
        changed(true);
      } catch (e) {
        setStatus(dirty ? 'dirty' : 'ok', dirty ? 'Unpublished changes' : 'Up to date');
        toast(e.message, 'err');
      }
    };
    input.click();
  }

  /* ================= pages ================= */
  const pageModal = $('#page-modal');
  const pageForm = $('#page-form');
  const toSlug = (s) => slugify(String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '')).replace(/[^a-z0-9-]/g, '');
  let slugTouched = false;
  function openPageModal(parent) {
    pageForm.reset();
    slugTouched = false;
    pageForm.elements.parent.innerHTML =
      '<option value="">(top level)</option>' +
      sortedPages()
        .filter(({ p }) => p.slug)
        .map(({ p }) => `<option value="${esc(p.slug)}">${esc('— '.repeat(p.slug.split('/').length - 1) + p.title)}  /${esc(p.slug)}</option>`)
        .join('');
    pageForm.elements.parent.value = parent || '';
    updatePrefix();
    pageModal.hidden = false;
    pageForm.elements.title.focus();
  }
  const updatePrefix = () => ($('#new-prefix').textContent = '/' + (pageForm.elements.parent.value ? pageForm.elements.parent.value + '/' : ''));
  pageForm.elements.parent.addEventListener('change', updatePrefix);
  pageForm.elements.title.addEventListener('input', () => {
    if (!slugTouched) pageForm.elements.slug.value = toSlug(pageForm.elements.title.value);
  });
  pageForm.elements.slug.addEventListener('input', () => (slugTouched = true));
  pageForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(pageForm));
    const seg = String(v.slug).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    const slug = (v.parent ? v.parent + '/' : '') + seg;
    if (!seg) return toast('Enter a URL for the page.', 'err');
    if (content.pages.some((p) => p.slug === slug)) return toast(`/${slug} already exists.`, 'err');
    if (RESERVED.includes(slug.split('/')[0])) return toast(`/${slug} is reserved.`, 'err');
    const isProject = v.parent === PROJECTS_SLUG;
    const pg = {
      slug,
      title: v.title.trim(),
      icon: isProject ? '🚀' : '📄',
      cover: '',
      description: '',
      ...(v.parent ? { date: new Date().toISOString().slice(0, 10) } : {}),
      draft: !!v.draft,
      fullWidth: !!v.fullWidth,
      blocks: isProject ? projectTemplate() : [{ type: 'text', text: '' }],
    };
    content.pages.push(pg);
    Object.defineProperty(pg, '__new', { value: true, configurable: true }); // not serialized
    const carded = isProject && addProjectCard(pg);
    pageModal.hidden = true;
    view = 'page:' + slug;
    collapsed.clear();
    changed(true);
    toast(
      isProject
        ? `Created /${slug} from the project template${carded ? ' and added its card to Projects' : ''} — replace the sample texts.`
        : hasList(v.parent)
          ? `Created /${slug}. It is listed on /${v.parent} once you untick Draft — add a cover and a description for its card.`
          : `Created /${slug}. Link to it from another page with a “Page links” block.`,
      'ok'
    );
  });

  // A subpage of /projects starts as a full case study: the sections every project page uses, with sample
  // texts to overwrite. Unneeded blocks are deleted with ✕.
  const PROJECTS_SLUG = 'projects';
  const projectTemplate = () => [
    { type: 'callout', icon: '📌', color: 'gray', text: '**Role:** Software Engineer\n**When:** 2026\n**Stack:** Python, FastAPI, PostgreSQL' },
    { type: 'text', text: 'What the project is, who uses it and which problem it solves — two or three sentences.\n\nThen what you built and the hardest part of it.' },
    { type: 'h1', text: 'Stack' },
    { type: 'badges', items: [{ label: 'Python', color: 'blue', url: '' }, { label: 'PostgreSQL', color: 'blue', url: '' }, { label: 'Docker', color: 'blue', url: '' }] },
    { type: 'h1', text: 'What I built' },
    {
      type: 'cards',
      columns: '2',
      items: [
        { icon: '⚙️', title: 'Main feature', desc: 'What it does for the user.', url: '' },
        { icon: '🛂', title: 'Admin tools', desc: 'What the admin can see and do.', url: '' },
      ],
    },
    { type: 'h1', text: 'Problems and how I solved them' },
    { type: 'toggle', open: true, title: 'The hardest problem', text: '**Problem.** What went wrong or what was hard.\n\n**Solution.** What you built, and the result (a number if you have one).' },
    { type: 'h1', text: 'In numbers' },
    {
      type: 'cards',
      columns: '3',
      items: [
        { icon: '🎯', title: '0 errors', desc: 'What the number measures.', url: '' },
        { icon: '⚡', title: '< 1 s', desc: 'What the number measures.', url: '' },
        { icon: '🧪', title: '100+ tests', desc: 'What the number measures.', url: '' },
      ],
    },
    { type: 'video', src: '', poster: '', caption: '', width: 'full' },
    { type: 'button', icon: '📬', label: 'Want something like this? Let’s talk', url: '/contact' },
  ];
  // Adds a card for a new project to the first gallery on /projects (unless one already links to it).
  function addProjectCard(pg) {
    const list = content.pages.find((p) => p.slug === PROJECTS_SLUG);
    const gallery = list && (list.blocks || []).find((b) => b.type === 'gallery');
    if (!gallery) return false;
    gallery.items = gallery.items || [];
    const url = '/' + pg.slug;
    if (gallery.items.some((i) => (i.url || '').replace(/\/+$/, '') === url)) return false;
    gallery.items.push({ image: '', title: pg.title, desc: '', tags: '', url });
    return true;
  }

  // Rename a page: its subpages move along and every link to it is updated.
  function renamePage(from, to) {
    const reLink = new RegExp('(^|[\\s(\\[])/' + from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=$|[/#)\\s,])', 'g');
    const walk = (node) => {
      if (!node || typeof node !== 'object') return;
      for (const k of Object.keys(node)) {
        if (typeof node[k] === 'string') node[k] = node[k].replace(reLink, `$1/${to}`);
        else walk(node[k]);
      }
    };
    content.pages.forEach((p) => {
      if (p.slug === from || (p.slug || '').startsWith(from + '/')) p.slug = to + p.slug.slice(from.length);
    });
    walk(content);
  }

  /* ================= account ================= */
  const accModal = $('#account-modal');
  const accForm = $('#account-form');
  function openAccount() {
    accForm.reset();
    accForm.elements.username.value = session.user;
    accModal.hidden = false;
  }
  accForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(accForm));
    if (v.username.trim().length < 3) return toast('Login must be at least 3 characters.', 'err');
    if (v.password.length < 10) return toast('Enter a new password of at least 10 characters (it re-encrypts the token).', 'err');
    if (v.password !== v.password2) return toast('Passwords do not match.', 'err');
    const btn = accForm.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      const cfg = { owner: session.owner, repo: session.repo, branch: session.branch, root: session.root, token: v.token.trim() || session.token };
      const existing = await gh.api('GET', 'data/auth.json', null, cfg);
      const sealed = await seal(v.username, v.password, cfg);
      await gh.putFile('data/auth.json', b64encode(JSON.stringify(sealed, null, 2) + '\n'), 'Update Studio login', existing && existing.sha, cfg);
      vault = sealed;
      setSession({ ...cfg, user: v.username.trim() }, !!session.remember);
      accModal.hidden = true;
      toast('Saved. The new login works everywhere after the next deploy (about a minute).', 'ok');
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      btn.disabled = false;
    }
  });
  [pageModal, accModal].forEach((m) => m.addEventListener('click', (e) => { if (e.target === m) m.hidden = true; }));

  /* ================= block menu ================= */
  const menu = $('#block-menu');
  const menuFilter = $('#menu-filter');
  let menuList = '';
  let menuAt = 0;
  let menuOpenedAt = 0;
  // Every block type, grouped and laid out in two columns so the whole list is visible at once — in one long
  // scrolling list (no visible scrollbar on Linux/macOS) the lower half, e.g. Button and Video, went unnoticed.
  const MENU_GROUPS = [
    ['Text', ['text', 'h1', 'h2', 'h3', 'bullets', 'quote', 'callout', 'toggle', 'divider']],
    ['Media', ['image', 'video', 'gallery', 'bookmark']],
    ['Links & buttons', ['button', 'links', 'linklist', 'inline', 'badges']],
    ['Layout & data', ['columns', 'cards', 'database', 'timeline', 'progress', 'form']],
  ];
  function renderMenu() {
    const q = menuFilter.value.trim().toLowerCase();
    const listed = new Set(MENU_GROUPS.flatMap(([, types]) => types));
    const groups = [...MENU_GROUPS, ['Other', Object.keys(SCHEMA).filter((t) => !listed.has(t))]]; // a new type is never hidden
    const html = groups
      .map(([name, types]) => {
        const buttons = types
          .filter((t) => SCHEMA[t] && (!q || (t + ' ' + SCHEMA[t].label + ' ' + SCHEMA[t].desc).toLowerCase().includes(q)))
          .map((t) => `<button data-act="block-add" data-type="${t}" title="${esc(SCHEMA[t].desc)}"><span class="a-glyph">${esc(SCHEMA[t].glyph)}</span><span><b>${esc(SCHEMA[t].label)}</b><small>${esc(SCHEMA[t].desc)}</small></span></button>`)
          .join('');
        return buttons ? `<div class="a-menu-group">${esc(name)}</div><div class="a-menu-grid">${buttons}</div>` : '';
      })
      .join('');
    $('#menu-list').innerHTML = html || '<div class="muted small" style="padding:8px">No such block</div>';
  }
  function openMenu(btn, lp, at) {
    menuList = lp;
    menuAt = at;
    menuOpenedAt = Date.now();
    menuFilter.value = '';
    renderMenu();
    menu.hidden = false;
    const r = btn.getBoundingClientRect();
    const h = menu.offsetHeight;
    menu.style.left = Math.max(8, Math.min(r.left - 8, innerWidth - menu.offsetWidth - 8)) + 'px';
    menu.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
    menuFilter.focus();
  }
  const closeMenu = () => (menu.hidden = true);
  menuFilter.addEventListener('input', renderMenu);
  menuFilter.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const first = $('#menu-list button');
      if (first) first.click();
    }
  });
  function addBlock(type) {
    getAt(menuList).splice(menuAt, 0, blank(type));
    closeMenu();
    collapsed.clear();
    changed(true);
    const newPath = `${menuList}.${menuAt}`;
    setTimeout(() => {
      const el = document.querySelector(`[data-key="${CSS.escape(newPath)}"]`);
      const block = el && el.closest('.a-block');
      if (!block) return;
      block.scrollIntoView({ block: 'center', behavior: 'smooth' });
      block.classList.add('flash');
      const f = block.querySelector('.a-block-body input, .a-block-body textarea');
      if (f) f.focus({ preventScroll: true });
    });
  }

  /* ================= events ================= */
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!content || !el.closest('#editor')) return;
    if (el.dataset.slug !== undefined) {
      const val = el.value;
      const ok = val.split('/').every((seg) => /^[a-z0-9][a-z0-9-]*$/.test(seg)) && !RESERVED.includes(val.split('/')[0]);
      const taken = content.pages.some((p, i) => i !== pageIndex() && p.slug === val);
      el.classList.toggle('invalid', !ok || taken);
      return;
    }
    const path = el.dataset.path;
    if (!path) return;
    let v = el.type === 'checkbox' ? el.checked : el.value;
    if (el.type === 'number') v = Number(v);
    setAt(path, v);
    const th = document.querySelector(`[data-thumb="${CSS.escape(path)}"]`);
    if (th) th.innerHTML = thumb(v, th.dataset.kind);
    if (el.tagName === 'TEXTAREA') el.rows = Math.min(12, Math.max(2, el.value.split('\n').length + 1));
    if (/^pages\.\d+\.(title|icon|draft)$/.test(path)) {
      renderSidebar();
      if (el.type === 'checkbox') return changed(true);
    }
    changed(false);
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.id === 'stats-days') {
      statsDays = Number(el.value); // 0 = all time
      return loadStats(false);
    }
    if (!content || !el.closest('#editor')) return;
    if (el.dataset.slug !== undefined) {
      const pg = content.pages[pageIndex()];
      if (el.classList.contains('invalid') || !el.value || el.value === pg.slug) {
        el.value = pg.slug;
        el.classList.remove('invalid');
        return;
      }
      const from = pg.slug;
      renamePage(from, el.value);
      view = 'page:' + el.value;
      toast(`Moved /${from} → /${el.value} and updated the links to it.`, 'ok');
      return changed(true);
    }
    if (el.tagName === 'SELECT' && el.dataset.path) changed(false);
  });

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) {
      if (!e.target.closest('#block-menu')) closeMenu();
      return;
    }
    const act = btn.dataset.act;
    const list = btn.dataset.list ? getAt(btn.dataset.list) : null;
    const i = Number(btn.dataset.i);

    switch (act) {
      case 'open':
        view = btn.dataset.target;
        collapsed.clear();
        renderEditor();
        $('#editor').scrollTop = 0;
        pushPreview();
        break;
      case 'stats-refresh':
        loadStats(true);
        break;
      case 'block-menu':
        e.stopPropagation();
        openMenu(btn, btn.dataset.list, Number(btn.dataset.at));
        break;
      case 'block-add':
        addBlock(btn.dataset.type);
        break;
      case 'block-move': {
        const to = i + Number(btn.dataset.dir);
        if (to < 0 || to >= list.length) return;
        [list[i], list[to]] = [list[to], list[i]];
        collapsed.clear();
        changed(true);
        break;
      }
      case 'block-dup':
        list.splice(i + 1, 0, JSON.parse(JSON.stringify(list[i])));
        collapsed.clear();
        changed(true);
        break;
      case 'block-del': {
        const s = SCHEMA[list[i].type];
        if (!confirm(`Delete this ${s ? s.label : ''} block${s && (s.children || s.columns) ? ' and everything inside it' : ''}?`)) return;
        list.splice(i, 1);
        collapsed.clear();
        changed(true);
        break;
      }
      case 'collapse':
        collapsed.has(btn.dataset.key) ? collapsed.delete(btn.dataset.key) : collapsed.add(btn.dataset.key);
        renderEditor();
        break;
      case 'col-add':
        getAt(btn.dataset.path).columns.push({ blocks: [] });
        changed(true);
        break;
      case 'col-del': {
        const cols = getAt(btn.dataset.path).columns;
        const ci = Number(btn.dataset.ci);
        if (cols.length <= 1) return toast('A columns block needs at least one column — delete the block instead.', 'warn');
        if (cols[ci].blocks.length && !confirm('Remove this column and its blocks?')) return;
        cols.splice(ci, 1);
        changed(true);
        break;
      }
      case 'item-add': {
        let items = getAt(btn.dataset.path);
        if (!items) {
          setAt(btn.dataset.path, []);
          items = getAt(btn.dataset.path);
        }
        items.push(btn.dataset.type === 'nav' ? { icon: '', label: '', url: '', highlight: false } : blankItem(btn.dataset.type));
        changed(true);
        break;
      }
      case 'item-move': {
        const items = getAt(btn.dataset.path);
        const ii = Number(btn.dataset.ii);
        const to = ii + Number(btn.dataset.dir);
        if (to < 0 || to >= items.length) return;
        [items[ii], items[to]] = [items[to], items[ii]];
        changed(true);
        break;
      }
      case 'item-del':
        getAt(btn.dataset.path).splice(Number(btn.dataset.ii), 1);
        changed(true);
        break;
      case 'row-page': {
        // Create a draft subpage for a table row and link the row to it.
        const row = getAt(btn.dataset.path);
        const parent = view.slice(5);
        let slug = (parent ? parent + '/' : '') + (toSlug(row.name || '') || 'page');
        while (content.pages.some((p) => p.slug === slug)) slug += '-2';
        content.pages.push({ slug, title: row.name || 'Untitled', icon: row.icon || '', cover: 'none', description: '', draft: true, blocks: [{ type: 'text', text: '' }] });
        row.url = '/' + slug;
        changed(true);
        toast(`Created draft page /${slug}.`, 'ok');
        break;
      }
      case 'upload':
        if (btn.dataset.kind === 'video') uploadVideo(btn.dataset.path);
        else upload(btn.dataset.path);
        break;
      case 'page-new':
        openPageModal(btn.dataset.parent !== undefined ? btn.dataset.parent : view.startsWith('page:') ? view.slice(5) : '');
        break;
      case 'page-del': {
        const pg = btn.dataset.slug ? content.pages.find((p) => p.slug === btn.dataset.slug) : content.pages[pageIndex()];
        const subs = content.pages.filter((p) => (p.slug || '').startsWith(pg.slug + '/'));
        if (!confirm(`Delete “${pg.title}” (/${pg.slug})${subs.length ? ` and its ${subs.length} subpage(s)` : ''}?`)) return;
        content.pages = content.pages.filter((p) => p !== pg && !subs.includes(p));
        if (btn.dataset.slug && view.startsWith('list:')) {
          changed(true);
          break;
        }
        view = 'page:' + pg.slug.split('/').slice(0, -1).join('/');
        if (!content.pages.some((p) => 'page:' + (p.slug || '') === view)) view = 'page:';
        changed(true);
        break;
      }
      case 'publish':
        publish();
        break;
      case 'account':
        openAccount();
        break;
      case 'logout':
        if (dirty && !confirm('You have unpublished changes. They stay saved in this browser. Log out?')) return;
        logout();
        break;
      case 'close-modal':
        btn.closest('.a-modal').hidden = true;
        break;
      case 'export': {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2) + '\n'], { type: 'application/json' }));
        a.download = 'content.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        break;
      }
      case 'toggle-preview':
        $('#layout').classList.toggle(innerWidth <= 1100 ? 'show-preview' : 'no-preview');
        pushPreview();
        break;
      case 'device':
        $('#preview-pane').classList.toggle('mobile', btn.dataset.device === 'mobile');
        break;
      case 'discard-draft':
        if (!confirm('Discard your unpublished changes and reload the published content?')) return;
        store.del(DRAFT_KEY);
        dirty = false;
        location.reload();
        break;
    }
  });

  $('#import-file').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      content = normalize(JSON.parse(await f.text()));
      view = 'page:';
      changed(true);
      toast('Imported ' + f.name, 'ok');
    } catch (err) {
      toast('Invalid JSON: ' + err.message, 'err');
    }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      publish();
    }
    if (e.key === 'Escape') {
      closeMenu();
      pageModal.hidden = true;
      accModal.hidden = true;
    }
  });
  window.addEventListener('beforeunload', (e) => {
    if (dirty && session) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  // Scrolling the editor closes the menu — but not the scroll that may come with the click that opened it.
  const closeMenuOnScroll = () => Date.now() - menuOpenedAt > 400 && closeMenu();
  window.addEventListener('resize', closeMenuOnScroll);
  $('#editor').addEventListener('scroll', closeMenuOnScroll);

  /* ================= analytics ================= */
  // Studio → 📊 Analytics. Page views come from /api/track (netlify/functions/track.mjs), messages from the contact form
  // (contact.mjs). /api/stats (stats.mjs) gives the whole history, only to the site owner (checked with this session's
  // GitHub token). The period picker only filters it, so a returning visitor's earlier visits are always shown.
  // Opening Studio marks this browser as the owner's, so the owner's own visits to the site are not counted.
  try { localStorage.setItem('nz-notrack', '1'); } catch (e) {}
  let statsDays = 30; // 0 = all time
  let stats = null; // { loading } | { data } | { error }

  async function loadStats(force) {
    if (!force && stats && !stats.error) return renderStats();
    stats = { loading: true };
    renderStats();
    try {
      const r = await fetch('/api/stats', { headers: { Authorization: 'Bearer ' + session.token }, cache: 'no-store' });
      const res = await r.json().catch(() => ({}));
      if (r.status === 404) throw new Error('Analytics is not on the live site yet: push this update and wait for the Netlify deploy to finish.');
      if (!r.ok || !res.ok) throw new Error(res.error || 'Could not load analytics (HTTP ' + r.status + ').');
      stats = { data: res };
    } catch (e) {
      stats = { error: e.message };
    }
    if (view === 'analytics') renderStats();
  }

  const DAY_MS = 86400000;
  const SESSION_GAP = 30 * 60 * 1000; // a new visit starts after 30 minutes without opening a page
  const dayOf = (t) => new Date(t).toISOString().slice(0, 10); // UTC, like the stored data
  const flag = (cc) => (/^[A-Z]{2}$/.test(cc || '') ? String.fromCodePoint(...[...cc].map((c) => 127397 + c.charCodeAt(0))) : '🌐');
  const when = (t) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const whenFull = (t) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const clock = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  // "today", "yesterday", "5 days ago", "2 weeks ago", "1 month ago", "1 year ago" — by calendar day, in local time.
  function ago(t) {
    const midnight = (x) => new Date(new Date(x).toDateString()).getTime();
    const d = Math.round((midnight(Date.now()) - midnight(t)) / DAY_MS);
    const n = (k, w) => `${k} ${w}${k > 1 ? 's' : ''} ago`;
    if (d <= 0) return 'today';
    if (d === 1) return 'yesterday';
    if (d < 7) return n(d, 'day');
    if (d < 30) return n(Math.floor(d / 7), 'week');
    if (d < 365) return n(Math.floor(d / 30), 'month');
    return n(Math.floor(d / 365), 'year');
  }
  const place = (v) => [v.city, v.countryName || v.country].filter(Boolean).join(', ') || 'Unknown';
  const pageTitle = (path) => {
    const slug = decodeURIComponent(String(path || '/')).replace(/^\/+|\/+$/g, '');
    const pg = content && content.pages.find((p) => (p.slug || '') === slug);
    return pg ? pg.title || 'Untitled' : '/' + slug;
  };
  const DEVICE = { mobile: '📱 Phone', tablet: '📱 Tablet', desktop: '💻 Computer' };
  // "📱 Phone · SM-A525F" / "Telegram in-app browser · Android 13". Whatever is unknown says so, the rest still shows.
  const deviceHtml = (v) => `${DEVICE[v.device] || '❔ Unknown device'}${v.model ? ' · ' + esc(v.model) : ''}<br>
    <span class="muted small">${esc(v.browser || 'Unknown browser')} · ${esc(v.os || 'Unknown system')}</span>`;
  const pagesOf = (list) => list.filter((v) => !v.msg);
  // 75000 → "1m 15s"
  const dur = (ms) => {
    const s = Math.round((ms || 0) / 1000);
    if (s < 1) return '—';
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return h ? `${h}h ${m}m` : m ? `${m}m${r ? ` ${r}s` : ''}` : `${r}s`;
  };
  const timeOf = (list) => list.reduce((a, v) => a + (v.ms || 0), 0);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  // A visitor's page views split into visits: a new visit starts after a 30-minute gap.
  function visitsOf(views) {
    const out = [];
    for (const v of views) {
      const cur = out[out.length - 1];
      if (cur && v.t - cur.views[cur.views.length - 1].t < SESSION_GAP) cur.views.push(v);
      else out.push({ start: v.t, views: [v] });
    }
    return out;
  }

  function topList(title, rows, total) {
    if (!rows.length) return `<section class="a-card st-top"><h3>${esc(title)}</h3><p class="muted small">Nothing yet.</p></section>`;
    return `<section class="a-card st-top"><h3>${esc(title)}</h3>${rows
      .slice(0, 8)
      .map(([label, n]) => `<div class="st-row" style="--w:${Math.max(3, Math.round((n / total) * 100))}%"><span>${label}</span><b>${n}</b></div>`)
      .join('')}</section>`;
  }
  const countBy = (items, key) => {
    const m = new Map();
    for (const it of items) {
      const k = key(it);
      if (k) m.set(k, (m.get(k) || 0) + 1);
    }
    return [...m].sort((a, b) => b[1] - a[1]);
  };

  // One visit: "9 Dec 2026, 13:00 · today · 3 pages · 4m 10s", opening to the pages in order.
  const visitHtml = (s) => {
    const n = pagesOf(s.views).length;
    const sum = [ago(s.start), n ? plural(n, 'page') : '', s.views.some((v) => v.msg) ? '✉️ wrote to you' : ''].filter(Boolean).join(' · ');
    return `<details class="st-visit"><summary><b>${esc(whenFull(s.start))}</b> <span class="muted">· ${esc(sum)}${timeOf(s.views) ? ' · ' + dur(timeOf(s.views)) : ''}</span></summary>
    <ol class="st-path">${s.views.map((v) => `<li><span class="muted">${esc(clock(v.t))}</span> ${v.msg ? '✉️ Sent you a message' : esc(pageTitle(v.path))}${v.ms ? ` <span class="muted">· ${dur(v.ms)}</span>` : ''}</li>`).join('')}</ol></details>`;
  };

  function renderStats() {
    const box = $('#stats');
    if (!box) return;
    if (!stats || stats.loading) return void (box.innerHTML = '<p class="muted">Loading…</p>');
    if (stats.error) return void (box.innerHTML = `<div class="a-card st-note err">${esc(stats.error)}</div>`);
    const { views: recorded, contacts, today } = stats.data;
    // Suspected bots (crawlers, link previews) are stored but not listed; they are only counted.
    const all = recorded.filter((v) => !v.bot);
    const oldest = [...all, ...contacts].reduce((m, r) => Math.min(m, r.t || m), Date.now());
    const first = dayOf(oldest);
    const from = statsDays ? dayOf(Date.parse(today) - (statsDays - 1) * DAY_MS) : first < today ? first : today;
    const inRange = (t) => dayOf(t) >= from;
    const views = all.filter((v) => inRange(v.t));
    const bots = recorded.filter((v) => v.bot && inRange(v.t)).length;

    // Every visitor with their whole history; listed if they came in the chosen period. A message sent through the
    // contact form is part of that history too, so whoever wrote is listed even if none of their page views arrived.
    const byVid = new Map();
    const add = (id, v) => {
      if (!byVid.has(id)) byVid.set(id, { id, views: [] });
      byVid.get(id).views.push(v);
    };
    for (const v of all) add(v.vid || 'view-' + v.t, v);
    for (const c of contacts) add(c.vid || 'msg-' + c.t, { ...c, msg: true, contact: c, path: '', ms: 0 });
    for (const p of byVid.values()) {
      p.views.sort((a, b) => a.t - b.t);
      p.visits = visitsOf(p.views);
      p.pages = pagesOf(p.views);
      p.returns = Math.max(0, visitsOf(p.pages).length - 1); // a message on its own is not a return visit
    }
    const named = new Map();
    for (const c of [...contacts].sort((a, b) => a.t - b.t)) named.set(c.vid || 'msg-' + c.t, c);
    const people = [...byVid.values()]
      .filter((p) => p.views.some((v) => inRange(v.t)))
      .sort((a, b) => b.views[b.views.length - 1].t - a.views[a.views.length - 1].t);

    // Chart: one bar per day, or per week for long periods.
    const span = Math.round((Date.parse(today) - Date.parse(from)) / DAY_MS) + 1;
    const step = span > 120 ? 7 : 1;
    const bars = [];
    for (let t = Date.parse(from); dayOf(t) <= today; t += step * DAY_MS) bars.push({ from: dayOf(t), to: dayOf(Math.min(t + (step - 1) * DAY_MS, Date.parse(today))), views: 0, people: new Set() });
    for (const v of views) {
      const b = bars[Math.floor((Date.parse(dayOf(v.t)) - Date.parse(from)) / DAY_MS / step)];
      if (b) b.views++, b.people.add(v.vid || v.t);
    }
    const peak = Math.max(1, ...bars.map((b) => b.views));

    const periodContacts = contacts.filter((c) => inRange(c.t));
    const cards = [
      ['Visitors', people.length],
      ['Returning', people.filter((p) => p.returns).length],
      ['Page views', views.length],
      ['Messages', periodContacts.length],
      ['Countries', new Set(views.map((v) => v.country).filter(Boolean)).size],
      ['Avg. time per visitor', dur(people.length ? timeOf(views) / people.length : 0)],
    ];
    const firstViews = people.map((p) => p.views.find((v) => inRange(v.t) && !v.msg) || p.views.find((v) => inRange(v.t)));

    const messages = contacts.length
      ? `<div class="st-table-wrap"><table class="st-table"><thead><tr><th>When</th><th>Name</th><th>Email</th><th>From</th><th>Message</th><th>Visits</th></tr></thead><tbody>${contacts
          .map((c) => {
            const p = c.vid && byVid.get(c.vid);
            return `<tr><td class="nowrap">${esc(whenFull(c.t))}<br><span class="muted small">${esc(ago(c.t))}</span></td><td><b>${esc(c.name)}</b></td>
              <td><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></td>
              <td class="nowrap">${flag(c.country)} ${esc(place(c))}${c.device || c.browser ? `<br>${deviceHtml(c)}` : ''}</td>
              <td class="st-msg"><details><summary>${esc(c.message.slice(0, 70))}${c.message.length > 70 ? '…' : ''}</summary><p>${esc(c.message)}</p></details></td>
              <td class="nowrap">${p && p.pages.length ? `${plural(p.visits.length, 'visit')}<br><span class="muted small">${plural(p.pages.length, 'page')}</span>` : '<span class="muted small">visit not recorded</span>'}</td></tr>`;
          })
          .join('')}</tbody></table></div>`
      : '<p class="muted small">No messages yet. When someone writes through the contact form, their name and email show up here — and next to their visits below.</p>';

    const visitors = people.length
      ? `<div class="st-table-wrap"><table class="st-table"><thead><tr><th>Visitor</th><th>Location</th><th>Device · browser</th><th>Visits <span class="muted">(newest first)</span></th><th>Time on site</th><th>Came from</th></tr></thead><tbody>${people
          .slice(0, 300)
          .map((p) => {
            // Location and device from the latest record that has them (old messages were saved without a device).
            const latest = (has) => [...p.views].reverse().find(has) || p.views[p.views.length - 1];
            const where = latest((v) => v.country || v.city);
            const what = latest((v) => v.device || v.browser);
            const firstPage = p.pages[0];
            const who = named.get(p.id);
            const visits = [...p.visits].reverse();
            const shown = visits.slice(0, 4).map(visitHtml).join('');
            const more = visits.length > 4 ? `<details class="st-more"><summary>+ ${plural(visits.length - 4, 'earlier visit')}</summary>${visits.slice(4).map(visitHtml).join('')}</details>` : '';
            return `<tr><td>${who ? `<b>${esc(who.name)}</b><br><a class="small" href="mailto:${esc(who.email)}">${esc(who.email)}</a>` : `<span class="muted">Anonymous</span> <code class="small">${esc(p.id.slice(0, 6))}</code>`}
                ${p.returns ? `<br><span class="st-badge">↺ came back ${plural(p.returns, 'time')}</span>` : ''}</td>
              <td class="nowrap">${flag(where.country)} ${esc(place(where))}</td>
              <td class="nowrap">${deviceHtml(what)}</td>
              <td class="st-visits">${shown}${more}</td>
              <td class="nowrap">${p.pages.length ? `<b>${dur(timeOf(p.views))}</b><br><span class="muted small">${plural(p.pages.length, 'page')}</span>` : '<span class="muted small">page views<br>not recorded</span>'}</td>
              <td>${firstPage ? esc(firstPage.ref || firstPage.src || 'Direct') : '<span class="muted">Not recorded</span>'}<br><span class="muted small">first seen ${esc(ago(p.views[0].t))}</span></td></tr>`;
          })
          .join('')}</tbody></table></div>${people.length > 300 ? '<p class="muted small">Showing the 300 most recent visitors.</p>' : ''}`
      : `<div class="a-card st-note">${all.length || contacts.length ? 'No visits in this period. Choose a longer one above.' : `No visits recorded yet. Counting starts once this update is live.
          To test it, open the site in another browser or on your phone — this browser is marked as yours, so its visits are not counted.`}</div>`;

    box.innerHTML = `
      <div class="st-cards">${cards.map(([l, n]) => `<div class="a-card st-card"><span>${l}</span><b>${n}</b></div>`).join('')}</div>
      <section class="a-card st-chart-card">
        <div class="st-chart">${bars
          .map((b) => `<i style="--h:${(b.views / peak) * 100}%" title="${esc(b.from === b.to ? b.from : b.from + ' – ' + b.to)}: ${b.views} views, ${b.people.size} visitors"></i>`)
          .join('')}</div>
        <div class="st-axis muted small"><span>${esc(from)}</span><span>Page views per ${step > 1 ? 'week' : 'day'} (UTC)</span><span>${esc(today)}</span></div>
      </section>
      <h3 class="a-sub">✉️ People who wrote to you <span class="muted small">(all time)</span></h3>
      ${messages}
      <h3 class="a-sub">👥 Visitors <span class="muted small">— everyone who came in this period, with all their visits</span></h3>
      ${visitors}
      <div class="st-grid">
        ${topList('Pages', countBy(views, (v) => esc(pageTitle(v.path))), views.length)}
        ${topList('Came from', countBy(firstViews, (v) => (v.msg ? 'Not recorded' : esc(v.ref || v.src || 'Direct'))), firstViews.length)}
        ${topList('Countries', countBy(firstViews, (v) => (v.country ? `${flag(v.country)} ${esc(v.countryName || v.country)}` : '')), firstViews.length)}
        ${topList('Devices', countBy(firstViews, (v) => `${DEVICE[v.device] || '❔ Unknown device'} · ${esc(v.browser || 'Unknown browser')} · ${esc(v.os || 'Unknown system')}`), firstViews.length)}
      </div>
      ${bots ? `<p class="muted small">🤖 Not listed: ${plural(bots, 'automated visit')} in this period (search engines, link previews).</p>` : ''}
      <p class="muted small st-foot">Visitors are anonymous: a website cannot see who someone is. A name and email appear only when the visitor
        types them into the contact form. A returning visitor is recognised in the same browser on the same device.
        Location is approximate (from the network), and no IP addresses are stored.</p>`;
  }

  /* ================= toasts ================= */
  function toast(msg, kind = 'info', withDiscard = false) {
    const t = document.createElement('div');
    t.className = 'a-toast ' + kind;
    t.innerHTML = esc(msg) + (withDiscard ? ' <button class="a-mini" data-act="discard-draft">Discard</button>' : '');
    $('#toasts').appendChild(t);
    const life = kind === 'err' || withDiscard ? 8000 : 4500;
    setTimeout(() => t.classList.add('out'), life);
    setTimeout(() => t.remove(), life + 600);
  }

  /* ================= boot ================= */
  (async function boot() {
    const s = savedSession();
    if (s) {
      session = s;
      return enterStudio();
    }
    vault = await fetch('/data/auth.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    showGate(vault && vault.data ? 'login' : 'setup');
  })();
})();
