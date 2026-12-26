# Recipe Library

A device-local cookbook for an existing Recipe Library export. The site starts empty. There is no extraction service, account, analytics, external font or build step.

## Deploy to GitHub Pages

1. Create a GitHub repository with a main branch.
2. Unzip the download. Upload its **contents** to the repository root. Keep index.html, styles.css, app.js, model.js, sw.js, manifest.webmanifest, .nojekyll and the icons folder together. Show hidden files to include .nojekyll. Do not upload the ZIP or an extra enclosing folder. Commit the files to main.
3. Open Settings → Pages → Build and deployment. Under Source select **Deploy from a branch**, branch **main**, folder **/ (root)**. Save.
4. When deployment finishes, open https://<username>.github.io/<repo-name>/ over HTTPS. Keep this address stable. A different origin or repository path opens a different local library. Opening index.html as a local file does not install the offline worker.
5. For a local trial, run `python -m http.server 8000` in the extracted directory and open http://localhost:8000/ on the same computer.

## Install, then import privately

- iPhone or iPad — open the site in Safari, choose Share → Add to Home Screen, enable Open as Web App if offered, and tap Add. Launch the new icon before importing. Safari and the installed app may have separate storage.
- Android — open in Chrome, choose the menu → Install app or Add to Home screen.
- Desktop — in Chrome or Edge choose the install icon in the address bar or the browser's install menu. On supported macOS Safari versions use File → Add to Dock.
- Export a full JSON backup from your original Recipe Library. In the installed app choose **Choose JSON backup** or Settings → Import / update. On desktop you can also drop a JSON file onto the page. Wait for the saved count. Reopen once while online and check your recipes in airplane mode before relying on the app away from home.

Manual mode sends no backup to a server. Embedded pictures work offline. URL-only pictures contact their original hosts and may disappear offline. Avoid using untrusted exports. Use a trusted, dedicated origin since sites sharing an origin can access the same browser storage. Storage persistence depends on the browser. Clearing site data, uninstalling, device loss or eviction can remove your copy. Save independent backups.

## Backups, updates and restores

In Settings choose Prepare full backup, Prepare recipes or Prepare shopping lists. Review the filename, size and counts. Tap **Save / share** and choose Save to Files or another destination. If file sharing is unavailable use **Download directly**. Verify the saved file exists. Only the full JSON file is a restorable backup. The last prepared date does not prove the file was saved.

**Import / update** validates the incoming structure and shows both counts before updating an existing library. A matching sourceKey takes priority. Integer IDs are a fallback when keys do not conflict. Local IDs stay stable for list references. New records are added. Unmatched local recipes remain and deleted recipes can return from a later import. Existing device favourites, tried marks, ratings, swaps, grouping, review decisions, checkmarks, scale, settings and manually edited content win ties, even for a newer export. Imported content otherwise refreshes. Lists with the same ID and name keep the local version. A different name with the same ID creates a separate list. Back up before merging.

**Restore backup** validates known fields and asks before replacing all recipes, shopping lists and settings. Choose this when the incoming copy should win, including personal changes made elsewhere. Device-specific hosted checks and import history are managed separately. Use one editing tab at a time. If another tab has written a newer revision, save an emergency JSON file from the current tab and reload before editing.

## Optional hosted updates

Hosted checks start off. A GitHub Pages site is generally public even for a private repository outside Enterprise access controls. **Anyone with the URL can read a committed recipes.json**, including private captions, images, hidden settings and any secrets present in the source. Repository history may retain deleted files. Keep the backup off GitHub for private use.

For intentionally public data, put a reviewed export named recipes.json beside index.html. Set a valid ISO exportedAt. Enable Settings → Check on open and reconnect, or use Check for updates now. The app requests the file without caching it. A strictly newer export is offered for confirmation when local data exists. Empty libraries can load automatically. An open dialog or active cooking session can defer an automatic check. Use the manual check later. The service worker caches only the named app shell.

## Update the app

Export a backup first. Replace the site files, increment the version suffix in sw.js and update its shell list if filenames changed. Keep the same URL and IndexedDB name. Commit, wait for deployment, open once online, then close all app windows and tabs and reopen. The new worker activates when the old clients close. It removes only obsolete shell caches for this scope. Do not clear site data.

## Feature map

| Area | Where to find it |
| --- | --- |
| Search and discovery | Library search, Filters, quick choices, sort and Grouped switch, Surprise me, What can I cook? and Needs review |
| Recipe management | Add recipe or Edit for structured quantities, original text, cover and metadata. More for duplicate, delete, review and merge or split by dish name |
| Detail | Version selector, favourite, tried, tap a star twice to clear, ingredient scale ×0.5–8, checks, notes, caption, source and list picker |
| Substitutions | Settings → Your ingredients, then Ingredient swaps under the recipe. Undo restores originals. Swaps feed the method, cooking mode and lists |
| Cooking | Show ingredients, step arrows, duration buttons and custom timers. Pause, resume, reset or remove independently. Arrow keys move between steps and Escape exits |
| Shopping | New list and Manage list for rename, archive, reopen, duplicate, empty and delete. Recipe controls adjust scale and meal. Separate checkmarks and Already have, source breakdown, staples, progress, coverage, copy and share |
| Appearance and device | Sun button or Settings for System, Light and Dark. Settings also contains usage estimates, installation, backup, restore, hosted checks and confirmed local deletion |
| Offline and installation | manifest.webmanifest, icons, sw.js and the IndexedDB transactions in app.js. All paths are relative |
| Data handling | model.js contains validation, merging, grouping, quantity math, duration detection and ingredient totals. app.js contains screens, controls and export preparation |

## Compatibility and practical limits

The supplied PDF described the schema. No real JSON export was supplied. The app reads app = recipe-library with recipes containing positive integer IDs. Unknown fields including collections, queue, provenance and nested metadata travel with the JSON. Known fields can be normalized and missing defaults added. A future Muse export may use different nested keys. The original backup remains the best reference. This is a semantic round trip, not byte-for-byte identity.

The working shapes are shoppingLists[] with recipes[] entries (recipeId, multiplier, mealOverride), itemStates keyed by normalized ingredient, unit and whether quantity is missing, and dismissedMeals[]. Recipe appliedSwaps[] carries avoidKey, originalName, replacementName, quantityFactor and optional notes. The app also reads common aliases such as lists, entries, itemState, sortedMeals and swaps. Original alias fields can remain unchanged as canonical fields are edited. Unrecognized nested formats may require adaptation. App-specific pwa fields store local decisions. Hosted preferences, active timers, transient search and prepared files are outside the backup.

Grouping and review use wording heuristics. Correct a dish under More. Plain text with no recognized amount stays as written. Use structured decimal quantities for reliable scaling. Kitchen volumes use 5 ml per tsp, 15 ml per tbsp and 240 ml per cup. Weights and volumes stay separate. Categories, staple matches, substitutions and serving coverage are estimates. Coverage uses the first numeric serving count or one if unavailable, multiplied by scale. Clear checked hides those items and Reset all marks restores them. Adjust checks after changing quantities.

Swap rules cover a limited set including mushrooms, eggplant and chicken. They cannot judge allergens, recalculate nutrition or rewrite every cooking instruction. Read the original and the method note. Timers run in the open app and use wall-clock time. Device sleep or background suspension may delay feedback. Wake lock, vibration, sound, clipboard access and native sharing depend on browser support and permission. Use a separate alarm for critical timing.

