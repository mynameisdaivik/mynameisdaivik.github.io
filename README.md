# Recipe Library — standalone viewer (PWA)

A tiny installable web app that displays a **Recipe Library export from Muse**
on your phone, tablet, or computer — including offline. The Muse Space stays
the source of truth; this is a read-only viewer with a local shopping list.

No build step, no dependencies, no tracking, no server. Your recipes are
imported from a file and stored only in the browser/app storage on each device.

## Put it on GitHub Pages

1. Create a new GitHub repository (any name, e.g. `recipe-library`). It can be
   public — by default it only contains this empty viewer code, **not** your
   recipes. (Optionally you can also commit your export as `recipes.json`
   for auto-loading on every device — see below; that makes it public.)
2. Upload everything in this folder to the repository root
   (`index.html`, `manifest.webmanifest`, `sw.js`, `icons/`, `.nojekyll`).
3. In the repo: **Settings → Pages → Build and deployment → Source:
   "Deploy from a branch"**, branch `main`, folder `/ (root)`. Save.
4. After a minute your app is live at
   `https://<your-username>.github.io/<repo-name>/`.

## Install it

- **iPhone / iPad:** open the Pages URL in Safari → Share → **Add to Home Screen**.
- **Android / desktop Chrome:** open the URL → install icon in the address bar
  (or menu → **Install app**).

## Import your recipes

1. In Muse, open **Recipe Library → Settings → Export** and save the full
   JSON backup (the in-app export embeds cover images, so they work offline).
2. Open this app → **Settings → Choose export file** → pick that JSON.
3. Done. Browse, search, cook, and build a shopping list — all offline.

To update later, export again from Muse and re-import here. Favourites,
tried marks, ratings, and your shopping list on that device are kept across
re-imports. Each device (iPhone, iPad, computer) imports separately.

## Option B: auto-load from a committed `recipes.json` (public)

If you commit your export to the repo root named exactly **`recipes.json`**,
the app checks for it on every open (and when connection returns) and pulls
it in automatically whenever its export date is newer than what's on the
device. Every device then just opens the URL — no manual import — and
updating is a single commit of a fresh export. There's also a
"Check for updates now" button and an on/off toggle in Settings.

**Trade-off: that file is public.** GitHub Pages sites are public even from
private repos (outside Enterprise), so anyone with the URL can view/download
the full export — recipes, captions, favourites/ratings in the export,
shopping lists, import queue — it may be indexed by search engines, and it
remains in commit history even if deleted later. Only use this if you're
comfortable with that. Manual import (Option A) keeps everything private.

## What it does

- Search + meal/cuisine/favourite/tried filters, sorting, dish versions
- Recipe view with quantity scaling (×0.5–×8), ratings, original caption/link
- Cooking mode: step-by-step, screen stays awake, built-in timers detected
  from step text (e.g. "bake 15 minutes")
- Shopping list: add recipes, ingredients combined across recipes,
  tick off offline in the supermarket, copy as text
- Surprise me, light/dark/system appearance
- Fully offline after first load + import (service worker + IndexedDB)

## What it deliberately doesn't do

- No adding/importing recipes, no Instagram sync, no AI — that stays in Muse.
- No sync between devices; favourites/shopping are per-device.
- With manual import, nothing is uploaded anywhere. Network requests are
  only this app's own files, the optional `recipes.json` check, and cover
  images if an export references them by URL instead of embedding them.

## Updating the app itself

Replace the files in the repo and bump the `CACHE` version string in `sw.js`
(e.g. `recipe-library-shell-v2`) so installed copies pick up the new shell.
Imported recipe data is untouched by app updates.
