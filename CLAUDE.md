# CLAUDE.md — mukhammadaziz.uz

Personal portfolio site. The site lives in `My-portfolio/`; Netlify builds it with `node scripts/build.js` (see `netlify.toml`).

## Git workflow

- **Never commit, push or pull.** The owner commits and pushes himself (2026-11-23). Only edit files and say which files changed.
  Read-only git commands are allowed for looking around: `status`, `diff`, `log`, `show`, `ls-remote`.
- **Two branches, so `git push` never needs a `git pull`** (set up 2026-11-23):
  - `main` is the live site. Netlify deploys it, and Studio commits `content.json` and uploads to it.
  - `code` is the owner's computer: the local branch is `code` and pushes to **GitLab** (remote `gitlab`, `git@gitlab.com:mukhammadaziz-x/mukhammadaziz.uz.git`). Nobody else writes to it.
    GitHub stays the home of `main` (remote `origin`). GitHub Actions is blocked by a billing lock, so the merge runs on GitLab CI (2026-11-23).
  - `.gitlab-ci.yml` runs on every push to `code`. It copies `code` to GitHub `code` and runs `My-portfolio/scripts/merge-code.js github`, which merges `code` into GitHub `main`.
    It needs the GitLab CI/CD variable `GITHUB_TOKEN`, a GitHub fine-grained token with Contents read/write on this repo.
    `content.json` is merged as JSON with `assets/js/merge3.js`, the same merge Studio uses; when both sides changed one value, `code` wins.
    The merged site is built before the push. A conflict in any other file, or a failing build, pushes nothing and the pipeline fails.
  - `.github/workflows/merge-code.yml` runs the same script, but only by hand (workflow_dispatch), as a backup.
- The local `content.json` and `assets/uploads/` lag behind Studio's edits on `main`. Before editing content, read the latest version from GitHub without touching git:
  `https://raw.githubusercontent.com/mukhammadaziz-x/mukhammadaziz.uz/main/My-portfolio/data/content.json`.
  Write the change on top of that version. The merge keeps everything either way.

## Content

- Pages, texts and links live in `My-portfolio/data/content.json`, and the owner edits it in Studio.
- A subpage of `/projects` created in Studio starts from a project template. Its card is added to the Projects gallery automatically.
- Uploads go to `My-portfolio/assets/uploads/`. A PDF gets a PNG preview, and a large video is compressed in the browser before upload.
- Run `node scripts/build.js` after a change to check that the site still builds. Its output in `dist/` is not committed.

## Analytics (Studio → 📊 Analytics, added 2026-12-09)

- `assets/js/site.js` sends each page view to `/api/p` (`netlify/functions/track.mjs`; the old `/api/track` path still works), with a random visitor id kept in the visitor's localStorage (`nz-vid`).
  When the visitor leaves the page, it also sends how long the page was on screen (`{ kind: 'time', pid, ms }`). Studio matches the two by `pid`.
  Opening Studio sets `nz-notrack` in that browser, so the owner's own visits are not counted.
- No visit may be lost, whatever the browser (in-app browsers of Telegram, Instagram and others included). `site.js` sends with `fetch`; if that fails, it sends the same JSON as an image request, `GET /api/p?d=<json>`.
  When the page is closing, it tries `sendBeacon` first. Suspected bots are stored with `bot: true`, not dropped; Studio hides them and shows only their count.
  `parseUA` in `netlify/lib/analytics.mjs` names in-app browsers and the phone model. Chrome's client hints can send a better `model`. An unknown browser is shown as "Unknown browser", and the location and device still show.
- The contact form also saves the message (`contact.mjs`) with that visitor id and the sender's device, so Studio can show the name and email next to the visitor's page views.
  Everyone who wrote is listed among the visitors, even if none of their page views arrived.
- Everything is stored in Netlify Blobs, store `analytics` (`netlify/lib/analytics.mjs`). No IP addresses are stored, only country and city.
  `/api/stats` (`stats.mjs`) returns the data only for a GitHub token that belongs to `mukhammadaziz-x`, which is the token Studio already holds.
  It returns the whole history, so Studio can list every visit of a returning visitor. The period picker only filters it.
  To keep reads fast, `stats.mjs` folds finished days into `d/YYYY-MM-DD` and finished months into `m/YYYY-MM`, de-duplicating records.
- Visitors are anonymous. Names and emails exist only for people who wrote through the contact form.
- The functions need `@netlify/blobs` (`package.json`), so Netlify runs on Node 22.
