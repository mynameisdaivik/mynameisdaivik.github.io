"use strict";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  modal = $("dialog"),
  head = $("header"),
  h = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const paths = {
  book: "M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21",
  bag: "M4 7H20L21 21H3L4 7M8 10V6a4 4 0 018 0v4",
  settings:
    "M3 6H8M12 6H21M3 18H13M17 18H21M10 4a2 2 0 100 4a2 2 0 100-4M15 16a2 2 0 100 4a2 2 0 100-4",
  plus: "M12 4V20M4 12H20",
  search: "M17 17L22 22M11 3a8 8 0 100 16a8 8 0 100-16",
  heart: "M12 21L3 12C-2 4 8 1 12 7C16 1 26 4 21 12Z",
  star: "M12 2L15 9L22 10L17 15L18 22L12 18L6 22L7 15L2 10L9 9Z",
  check: "M3 12L9 18L21 5",
  close: "M5 5L19 19M19 5L5 19",
  time: "M12 2a10 10 0 100 20a10 10 0 100-20M12 6V12L16 14",
  back: "M10 5L3 12L10 19M3 12H21",
  shuffle:
    "M3 6H6Q9 6 12 12T18 18H21L18 15M21 18L18 21M3 18H6Q8 18 10 15M14 9Q16 6 18 6H21L18 3M21 6L18 9",
  sun: "M12 7a5 5 0 100 10a5 5 0 100-10M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6 6M18 18L19 19M5 19L6 18M18 6L19 5",
  chef: "M6 16C0 15 1 6 7 7C8 1 16 1 17 7C23 6 24 15 18 16V21H6ZM6 17H18",
  upload: "M12 16V3L6 9M12 3L18 9M3 15V21H21V15",
};
const icon = (k, fill = false) =>
  paths[k]
    ? `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${fill ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
    : "";
const btn = (
  action,
  label = "",
  ic = "",
  cls = "",
  title = "",
  active = false,
) =>
  `<button type="button" data-a="${h(action)}" class="${cls}" ${title ? 'aria-label="' + h(title) + '" title="' + h(title) + '"' : ""} ${active ? 'aria-pressed="true"' : ""}>${icon(ic, active)}${h(label)}</button>`;
const field = (label, k, v = "", type = "text", extra = "") =>
  `<label>${h(label)}<input name="${k}" type="${type}" value="${h(v)}" ${extra}></label>`;
const area = (label, k, v) =>
  `<label>${label}<textarea name="${k}" rows="4">${h(v)}</textarea></label>`;
const select = (label, k, values, v, all = "") =>
  `<label>${h(label)}<select name="${k}">${(all
    ? [["", all], ...values]
    : values
  )
    .map((x) => {
      let [value, t] = Array.isArray(x) ? x : [x, x];
      return `<option value="${h(value)}" ${String(v) === String(value) ? "selected" : ""}>${h(t)}</option>`;
    })
    .join("")}</select></label>`;
const row = (...a) => '<div class="row">' + a.join("") + "</div>",
  chip = (t) => '<span class="chip">' + h(t) + "</span>",
  panel = (title, body) =>
    `<section class="panel"><h2>${h(title)}</h2>${body}</section>`;
let db,
  data = defaults(),
  meta = {},
  view = "Library",
  current,
  listId,
  filter = {},
  group = true,
  sort = "new",
  result = [],
  scale = 1,
  step = 0,
  showIng = false,
  libScroll = 0,
  toastId,
  prepared,
  pending,
  editing,
  pantry = "",
  include = false,
  items = [],
  timerId = 0,
  timers = [],
  lock,
  audio,
  revision = 0;
const recipes = () => data.recipes,
  get = (id) => recipes().find((r) => r.id === +id),
  lists = () => data.shoppingLists,
  list = () => lists().find((l) => l.id === listId),
  settings = () => data.settings,
  staple = (s) => settings().pantryStaples.some((v) => norm(s) === norm(v)),
  groups = (a) =>
    Map.groupBy
      ? Map.groupBy(a, dish)
      : a.reduce(
          (m, r) => m.set(dish(r), [...(m.get(dish(r)) || []), r]),
          new Map(),
        );
function toast(t) {
  let el = $("#toast");
  (modal.open ? modal : document.body).append(el);
  el.textContent = t;
  clearTimeout(toastId);
  toastId = setTimeout(() => (el.textContent = ""), 4200);
}
modal.oncancel = () => {
  if ($("#toast")) document.body.append($("#toast"));
};
function close() {
  if ($("#toast")) document.body.append($("#toast"));
  modal.close();
}
function sheet(title, body) {
  if ($("#toast")) document.body.append($("#toast"));
  modal.innerHTML = `<div class="between"><h2 id="dialogTitle">${h(title)}</h2>${btn("close", "", "close", "", "Close")}</div>${body}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  (
    modal.querySelector("input:not([type=checkbox]),textarea") ||
    modal.querySelector("button")
  )?.focus();
}
function save(metaOnly = false) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("book", "readwrite"),
      s = tx.objectStore("book"),
      read = s.get("revision");
    const expected = revision;
    read.onsuccess = () => {
      if ((read.result || 0) !== expected) tx.abort();
    };
    s.put(++revision, "revision");
    s.put(meta, "meta");
    if (!metaOnly) s.put(data, "data");
    tx.oncomplete = () => resolve(true);
    tx.onabort = () => {
      revision = -1;
      alert(
        "Changes could not be saved. Check available space or another open tab. Export a backup before reloading.",
      );
      resolve(false);
    };
  });
}
async function start() {
  let req = indexedDB.open(
    "RecipeLibrary:" + location.pathname.replace(/index\.html$/, ""),
    1,
  );
  req.onupgradeneeded = () => req.result.createObjectStore("book");
  req.onerror = () =>
    (main.textContent =
      "Device storage unavailable. Enable site storage and reload.");
  req.onsuccess = () => {
    db = req.result;
    let tx = db.transaction("book"),
      s = tx.objectStore("book");
    s.get("data").onsuccess = (e) => {
      if (e.target.result) data = e.target.result;
    };
    s.get("meta").onsuccess = (e) => (meta = e.target.result || {});
    s.get("revision").onsuccess = (e) => (revision = e.target.result || 0);
    tx.oncomplete = () => {
      render();
      navigator.storage?.persist?.().catch(() => {});
      if (meta.hosted) hosted(false);
    };
  };
  if ("serviceWorker" in navigator)
    navigator.serviceWorker
      .register("./sw.js")
      .catch(() => toast("Offline installation unavailable."));
}
const media = matchMedia("(prefers-color-scheme: dark)");
function theme() {
  let a = settings().appearance;
  let dark = a === "dark" || (a !== "light" && media.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("meta[name=theme-color]").content = dark ? "#211914" : "#fbf6eb";
}
media.onchange = theme;
function header() {
  head.hidden = view === "cook";
  if (head.hidden) return;
  head.innerHTML = `<div class="bar"><button class="brand" data-a="Library"><img alt="" src="./icons/180.png">Recipe Library</button><nav>${["Library", "Shopping", "Settings"].map((t, n) => btn(t, t, ["book", "bag", "settings"][n], (view === "detail" ? "Library" : view) === t ? "chosen" : "")).join("")}</nav>${btn("theme", "", "sun", "round", "Appearance")}</div>`;
}
function render() {
  theme();
  header();
  main.className = view;
  if (view === "Library") library();
  if (view === "detail") detail();
  if (view === "cook") cook();
  if (view === "Shopping") shopping();
  if (view === "Settings") preferences();
}
function go(v) {
  if (view === "Library" && v !== "Library") libScroll = scrollY;
  if (view === "cook" && v !== "cook") {
    lock?.release().catch(() => {});
    lock = null;
  }
  close();
  view = v;
  render();
  main.focus({ preventScroll: true });
  scrollTo(0, v === "Library" ? libScroll : 0);
}
const art = `<svg aria-hidden="true" class="art" viewBox="0 0 280 180" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="139" cy="158" rx="101" ry="7" fill="currentColor" opacity=".13" stroke="none"/><path d="M62 99Q70 142 116 151L118 157H163L166 151Q211 139 218 99Z" fill="var(--paper)"/><path d="M66 111Q140 122 214 111M79 129Q140 138 201 129M85 99Q82 59 131 98M105 98Q78 77 64 56Q99 51 115 85M119 85Q105 44 131 24Q149 51 128 94M122 96L130 48M146 98L184 49Q182 26 202 19Q223 14 215 35Q210 48 194 53L165 98" fill="var(--tint)"/><path d="M139 99Q155 57 186 88Q195 63 212 80L201 98M44 76H26M35 67V85M232 58H244M238 52V64M61 30H71M66 25V35"/></svg>`;
function empty(title, body, actions) {
  return `<div class="empty">${art}<h2>${title}</h2><p>${body}</p>${actions}</div>`;
}
const facets = {
  mealType: "Meal",
  cuisine: "Cuisine",
  indianRegion: "Indian region",
  mainIngredient: "Main ingredient",
  creator: "Creator",
  sourceType: "Source",
  tags: "Tag",
  rating: "Minimum stars",
  totalMinutes: "Max minutes",
  proteinG: "Min protein (g)",
  favourite: "Favourites",
  tried: "Tried",
  review: "Needs review",
};
const nums = ["rating", "totalMinutes", "proteinG"],
  flags = ["favourite", "tried", "review"];
const val = (r, k) =>
  k === "indianRegion" ? norm(r[k]) || "unspecified" : norm(r[k]);
function filters() {
  let controls = "";
  for (let [k, label] of Object.entries(facets)) {
    if (flags.includes(k)) continue;
    let values = [
      ...new Set(
        recipes()
          .filter((r) => k !== "indianRegion" || val(r, "cuisine") === "indian")
          .flatMap((r) =>
            k === "tags" ? tags(r) : nums.includes(k) ? r[k] : val(r, k),
          )
          .filter((x) => x !== "" && x != null),
      ),
    ].sort(nums.includes(k) ? (a, b) => a - b : undefined);
    if (values.length)
      controls += `<div id="f${k}" ${k === "indianRegion" && filter.cuisine !== "indian" ? "hidden" : ""}>${select(label, k, values, filter[k], "All")}</div>`;
  }
  sheet(
    "Filter recipes",
    `<form id="filters"><div class="pair">${controls}</div>${flags.map((k) => `<label class="check"><input type="checkbox" name="${k}" ${filter[k] ? "checked" : ""}>${facets[k]}</label>`).join("")}${row('<button class="primary">Apply filters</button>', btn("clear", "Clear all"))}</form>`,
  );
}
function library() {
  let a = recipes();
  main.innerHTML = `<div class="between intro"><div><small>PERSONAL COOKBOOK</small><h1>My library</h1><div id="counts"></div></div>${row(btn("surprise", "Surprise me", "shuffle"), btn("add", "Add recipe", "plus", "primary"))}</div>`;
  if (!a.length) {
    main.innerHTML = empty(
      "Start your cookbook",
      "In Recipe Library, go to Settings → Export and prepare a full JSON backup. Choose it here or drop it onto this page. Your recipes stay on this device.",
      row(
        btn("import", "Choose JSON backup", "upload", "primary"),
        btn("add", "Write a recipe", "plus"),
      ),
    );
    return;
  }
  main.innerHTML += `<div class="sticky search"><div>${icon("search")}<input type="search" aria-label="Search recipes" placeholder="Search dishes, ingredients, creators…" value="${h(filter.q)}" id="q"></div>${btn("filter", "Filters", "settings")}</div>
 <div class="row quick">${btn("have", "What can I cook?", "chef", "tinted")}${flags.map((k) => btn("flag:" + k, facets[k] + (k === "review" ? " · " + a.filter(review).length : ""), k === "favourite" ? "heart" : "", filter[k] ? "chosen" : "")).join("")}${btn("fast", "≤ 30 min", "time", filter.totalMinutes === "30" ? "chosen" : "")}${btn("protein", "20 g+ protein", "", filter.proteinG === "20" ? "chosen" : "")}</div>
 <div id="chips" class="row"></div><div class="between results"><span id="total" aria-live="polite"></span>${row(
   btn("group", group ? "Grouped" : "Ungrouped", "book", group ? "tinted" : ""),
   select(
     "Sort",
     "order",
     [
       ["new", "Newest first"],
       ["title", "Title"],
       ["time", "Quickest"],
       ["protein", "Most protein"],
       ["stars", "Highest rated"],
     ],
     sort,
   ),
 )}</div><div id="cards"></div>`;
  $("#q").oninput = (e) => {
    filter.q = e.target.value;
    clearTimeout(window.delay);
    window.delay = setTimeout(() => {
      if ($("#cards")) results();
    }, 160);
  };
  results();
}
const searchCache = new WeakMap();
function searchText(r) {
  if (searchCache.has(r)) return searchCache.get(r);
  let value = norm(
    [
      r.title,
      r.dish,
      r.creator,
      r.cuisine,
      r.indianRegion,
      r.mealType,
      r.mainIngredient,
      r.tags,
      r.notes,
      r.caption,
      ...r.ingredients,
      ...raw(r).map((i) => line(swapped(r, i))),
    ].join(" "),
  );
  searchCache.set(r, value);
  return value;
}
function results() {
  let a = recipes(),
    active = Object.entries(filter).filter(([, v]) => v);
  $("#counts").textContent =
    `${a.length} recipes · ${groups(a).size} dishes · ${a.filter((r) => r.tried).length} tried · ${a.filter((r) => r.favourite).length} favourites`;
  result = a.filter((r) =>
    active.every(([k, v]) =>
      k === "q"
        ? norm(v)
            .split(" ")
            .every((w) => searchText(r).includes(w))
        : k === "review"
          ? review(r)
          : flags.includes(k)
            ? r[k]
            : k === "tags"
              ? tags(r).includes(v)
              : nums.includes(k)
                ? r[k] != null &&
                  (k === "totalMinutes" ? +r[k] <= +v : +r[k] >= +v)
                : val(r, k) === v,
    ),
  );
  result.sort((a, b) =>
    ({
      title: () => String(a.title).localeCompare(b.title),
      new: () =>
        (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0) ||
        b.id - a.id,
      time: () => (a.totalMinutes ?? Infinity) - (b.totalMinutes ?? Infinity),
      protein: () => (b.proteinG ?? -1) - (a.proteinG ?? -1),
      stars: () => (b.rating || 0) - (a.rating || 0),
    })[sort](),
  );
  $("#chips").innerHTML =
    active
      .map(([k, v]) =>
        btn(
          "remove:" + k,
          (facets[k] || "Search") + (flags.includes(k) ? "" : " · " + v),
          "close",
          "tinted",
        ),
      )
      .join("") + (active.length ? btn("clear", "Clear all", "", "bare") : "");
  $("#total").textContent = `${result.length} of ${a.length} recipes`;
  $("#cards").innerHTML = result.length
    ? `<div class="grid">${(group ? [...groups(result).values()] : result.map((r) => [r])).map(card).join("")}</div>`
    : empty(
        "No matching recipes",
        "Try fewer ingredients or clear your filters.",
        btn("clear", "Clear filters"),
      );
}
function photo(r) {
  let src = cover(r);
  return `<div class="photo">${art}${src ? `<img loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" src="${h(src)}">` : ""}</div>`;
}
document.addEventListener(
  "error",
  (e) => {
    if (e.target.matches?.(".photo img")) e.target.remove();
  },
  true,
);
const stats = (r) =>
  [
    r.totalMinutes != null ? r.totalMinutes + " min" : "",
    r.proteinG != null ? r.proteinG + " g protein" : "",
    r.servings ? "Serves " + r.servings : "",
    r.metadataEstimated ? "Estimated" : "",
  ]
    .filter(Boolean)
    .map(h)
    .join(" · ");
const info = (r) =>
  [r.indianRegion, r.cuisine, r.mealType].filter(Boolean).map(h).join(" · ");
function card(a) {
  let r = a[0];
  return `<article>${photo(r)}${a.length > 1 ? '<b class="badge">' + a.length + " versions</b>" : ""}${btn("fav:" + r.id, "", "heart", "floating", "Favourite " + r.title, r.favourite)}
 <div class="body"><small>${info(r) || h(r.sourceType)}</small><h2><button class="open" data-a="open:${r.id}">${h(r.title || r.dish || "Untitled")}</button></h2>
 <div>${h(r.creator)}</div><p>${stats(r)}</p>${row(...tags(r).slice(0, 2).map(chip))}${filter.review ? "<p>" + h(review(r)) + "</p>" : ""}
 <div class="between"><span>${r.tried ? "Tried · " : " "}${r.rating ? icon("star", true) + h(r.rating) : ""}</span>${btn("shop:" + r.id, "", "bag", "bare", "Add " + r.title + " to shopping")}</div></div></article>`;
}

const scales = Array.from({ length: 16 }, (_, i) => [
  (i + 1) / 2,
  "× " + (i + 1) / 2,
]);
function openRecipe(id, same = false) {
  current = get(id);
  scale = current.pwaScale || 1;
  step = 0;
  showIng = false;
  if (same) {
    let y = scrollY;
    render();
    scrollTo(0, y);
  } else go("detail");
}
function detail() {
  const r = current,
    versions = recipes().filter((x) => dish(x) === dish(r)),
    url = safe(r.sourceUrl);
  main.innerHTML = `<div class="between">${btn("Library", "Library", "back", "bare")}${row(btn("edit", "Edit"), btn("more", "More"))}</div>
 <div class="hero">${photo(r)}<div><small>${info(r)}</small><h1>${h(r.title || "Untitled")}</h1>${h(r.creator)} ${url ? `<a href="${h(url)}" target="_blank" rel="noopener noreferrer">${h(r.sourceType || "Original")} ↗</a>` : ""}
 ${
   versions.length > 1
     ? select(
         "Choose version",
         "version",
         versions.map((x) => [
           x.id,
           (x.creator ? x.creator + " · " : "") + x.title,
         ]),
         r.id,
       )
     : ""
 }
 <p><b>${stats(r)}</b><br>${h(r.proteinNote)}</p>${row(...[r.mainIngredient, ...tags(r)].filter(Boolean).map(chip))}
 ${row(btn("fav:" + r.id, "Favourite", "heart", r.favourite ? "chosen" : "", "", r.favourite), btn("tried", r.tried ? "Tried" : "Mark tried", "check", r.tried ? "chosen" : ""))}
 <div class="stars">${[1, 2, 3, 4, 5].map((n) => btn("rate:" + n, "", "star", "bare", n + " stars", r.rating >= n)).join("")}</div>
 ${row(btn("cook", "Cooking mode", "chef", "primary"), btn("shop:" + r.id, "Add to list", "bag"))}</div></div>
 ${review(r) ? panel(review(r), row(btn("edit", "Edit recipe"), btn("reviewed", "Mark reviewed"), btn("regroup", "Change dish"))) : ""}
 <div class="columns"><div>${ingredients()}${suggestions()}</div><div>${panel(
   "Method",
   method(r)
     .map(
       (s, n) => `<div class="method"><b>${n + 1}</b><div>${h(s)}</div></div>`,
     )
     .join("") || "No steps yet. Edit this recipe to add them.",
 )}
 ${r.notes ? panel("Notes", '<div class="pre">' + h(r.notes) + "</div>") : ""}${r.caption ? '<details><summary>Original caption</summary><div class="pre">' + h(r.caption) + "</div></details>" : ""}</div></div>`;
}
function ingredients() {
  let r = current;
  return `<section class="panel"><div class="between"><h2>Ingredients</h2>${select("Scale", "scale", scales, scale)}</div>
 ${raw(r)
   .map(
     (i, n) =>
       `<label class="ingredient"><input type="checkbox" data-tick="${n}" ${r.pwaTicks?.[n] ? "checked" : ""}><span>${h(line(swapped(r, i), scale))}</span></label>`,
   )
   .join("")}
 ${r.appliedSwaps.map((s) => "<p>" + h([s.replacementName || s.replacement, s.methodNote, s.proteinNote].filter(Boolean).join(" · ")) + "</p>").join("")}</section>`;
}
const rules = {
  mushroom: [
    "paneer",
    0.8,
    "Brown cubes separately and fold in near the end.",
    "Usually higher protein.",
  ],
  eggplant: [
    "zucchini",
    1,
    "Use less oil and check earlier for tenderness.",
    "Similar low protein.",
  ],
  chicken: [
    "firm tofu",
    1.15,
    "Press, cube and brown separately. Add once the sauce is ready.",
    "Generally lower protein.",
  ],
  milk: [
    "unsweetened soy milk",
    1,
    "Simmer gently to avoid splitting.",
    "Similar protein in many brands.",
  ],
  butter: [
    "olive oil",
    0.75,
    "For sautéing only. Avoid for creamed batters.",
    "Minimal change.",
  ],
  paneer: ["firm tofu", 1, "Press before frying.", "Often lower protein."],
  tofu: ["paneer", 1, "Brown briefly to keep tender.", "Often higher protein."],
  coriander: ["parsley", 1, "Add just before serving.", "Minimal change."],
  peanut: [
    "sunflower seeds",
    1,
    "Toast lightly before using.",
    "Usually less protein.",
  ],
  cream: ["thick yogurt", 0.8, "Stir in off heat.", "Often higher protein."],
};
function options(r) {
  let a = [];
  for (let i of raw(r)) {
    if (swapped(r, i).swap) continue;
    let avoidKey = settings().avoidIngredients.find((k) => matches(i.name, k));
    if (!avoidKey) continue;
    let k = Object.keys(rules).find(
        (k) => matches(i.name, k) && matches(avoidKey, k),
      ),
      ctx = clean([r.dish, r.title, r.cuisine].join(" "));
    let rule = rules[k];
    if (k === "mushroom" && /pasta|noodle|soup/.test(ctx))
      rule = [
        "zucchini",
        1,
        "Sauté over high heat to evaporate moisture.",
        "Slightly less protein.",
      ];
    if (k === "chicken" && /indian|curry|tikka/.test(ctx))
      rule = rules.mushroom;
    if (k === "eggplant" && /dip|bharta/.test(ctx))
      rule = [
        "cauliflower",
        1,
        "Roast until soft and mash before seasoning.",
        "Slightly higher protein.",
      ];
    if (!rule || settings().avoidIngredients.some((x) => matches(rule[0], x))) {
      a.push({ originalName: i.name });
      continue;
    }
    let [replacementName, quantityFactor, methodNote, proteinNote] = rule;
    a.push({
      avoidKey,
      originalName: i.name,
      replacementName,
      quantityFactor,
      methodNote,
      proteinNote,
      quantityNote: "Approximate by weight. Adjust whole pieces to fit.",
    });
  }
  return a;
}
function suggestions() {
  const r = current,
    a = options(r);
  if (!a.length && !r.appliedSwaps.length) return "";
  return panel(
    "Ingredient swaps",
    "<p>Local suggestions for your avoid list. Check suitability and allergens. Nutrition shown is for the original recipe.</p>" +
      r.appliedSwaps
        .map((s, n) =>
          row(
            chip(
              (s.originalName || s.original) +
                " → " +
                (s.replacementName || s.replacement),
            ),
            btn("undo:" + n, "Undo"),
          ),
        )
        .join("") +
      a
        .map((s, n) =>
          s.replacementName
            ? `<h3>${h(s.originalName)} → ${h(s.replacementName)} ×${s.quantityFactor}</h3><p>${h(s.quantityNote + " " + s.methodNote + " " + s.proteinNote)}</p>${btn("swap:" + n, "Apply swap")}`
            : "<p>No suitable rule for " + h(s.originalName) + ".</p>",
        )
        .join(""),
  );
}
function method(r) {
  return steps(r).map((t) =>
    r.appliedSwaps.reduce((str, s) => {
      const key = s.originalName || s.original,
        rep = s.replacementName || s.replacement;
      return key && rep
        ? str.replace(
            new RegExp(
              "\\b" +
                String(key).replace(/[.*+?^$`{}()|[\]\\]/g, "\\$&") +
                "s?\\b",
              "gi",
            ),
            () => rep,
          )
        : str;
    }, t),
  );
}
function have() {
  sheet(
    "What can I cook?",
    `<form id="have">${field("Ingredients on hand, separated by commas", "pantry", pantry)}<label class="check"><input name="include" type="checkbox" ${include ? "checked" : ""}>Count pantry staples too</label><button class="primary">Find recipes</button></form><div id="matches"></div>`,
  );
  if (pantry) rank();
}
function rank() {
  let a = words(pantry);
  $("#matches").innerHTML =
    recipes()
      .map((r) => {
        let needs = [
            ...new Set(
              raw(r)
                .map((i) => swapped(r, i).name)
                .filter((x) => include || !staple(x)),
            ),
          ],
          yes = needs.filter((x) =>
            a.some((v) => matches(x, v) || matches(v, x)),
          ),
          no = needs.filter((x) => !yes.includes(x));
        return {
          r,
          yes,
          no,
          score: needs.length
            ? yes.length / needs.length
            : raw(r).length
              ? 1
              : 0,
        };
      })
      .filter((x) => raw(x.r).length)
      .sort((a, b) => b.score - a.score || a.no.length - b.no.length)
      .map(
        ({ r, yes, no, score }) =>
          `<section><h3>${h(r.title)} · ${Math.round(score * 100)}%</h3>Have · ${h(yes.join(", ") || "—")}<br>Missing · ${h(no.join(", ") || "Nothing")}${row(btn("open:" + r.id, "Open"), btn("shop:" + r.id, "Add to list", "bag"))}</section>`,
      )
      .join("") || "No ingredients to compare.";
}
const editFields = {
  title: "Recipe title",
  dish: "Dish group",
  creator: "Creator",
  sourceUrl: "Source URL",
  cuisine: "Cuisine",
  mealType: "Meal",
  mainIngredient: "Main ingredient",
  tags: "Tags, comma separated",
  totalMinutes: "Time (minutes)",
  servings: "Servings",
  proteinG: "Protein (g)",
  proteinNote: "Protein note",
};
function ingredientForm(i = {}, index = -1) {
  return `<fieldset data-index="${index}"><div class="pair">${field("Name", "name", i.name, "text", "required")}${field("Unit", "unit", i.unit)}${field("Quantity", "quantity", i.quantity, "number", 'step="any" min="0"')}${field("Range upper", "quantityMax", i.quantityMax, "number", 'step="any" min="0"')}${field("Note", "note", i.note)}${field("Original wording", "original", i.original)}</div>${btn("removeRow", "Remove ingredient", "", "bare")}</fieldset>`;
}
function editor(r) {
  editing = r;
  sheet(
    r ? "Edit recipe" : "Add recipe",
    `<form id="edit"><div class="pair">${Object.entries(editFields)
      .map(([k, label]) =>
        field(
          label,
          k,
          r?.[k],
          nums.includes(k) ? "number" : k === "sourceUrl" ? "url" : "text",
          k === "title"
            ? "required"
            : nums.includes(k)
              ? 'min="0" step="' + (k === "proteinG" ? "any" : "1") + '"'
              : "",
        ),
      )
      .join("")}
 ${select("Source", "sourceType", ["manual", "website", "instagram", "tiktok"], r?.sourceType)}${select("Indian region", "indianRegion", ["north", "south"], r?.indianRegion, "Unspecified")}</div>
 <label>Cover image<input type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" name="cover"></label>
 <h3>Ingredients</h3><div id="rows">${r ? raw(r).map(ingredientForm).join("") : ingredientForm()}</div>${btn("newRow", "Ingredient", "plus")}
 ${area("Method, one step per line", "steps", r ? steps(r).join("\n") : "")}${area("Notes", "notes", r?.notes)}${area("Original caption", "caption", r?.caption)}
 <button class="primary">Save recipe</button></form>`,
  );
}
async function submitRecipe(form, f) {
  let r = {
    ...(editing || {
      id: next(recipes()),
      sourceKey: "manual-" + crypto.randomUUID(),
      createdAt: now(),
      pwaManual: true,
      favourite: false,
      tried: false,
      rating: null,
      appliedSwaps: [],
    }),
    pwaEdited: true,
  };
  for (let k of [
    ...Object.keys(editFields),
    "indianRegion",
    "sourceType",
    "notes",
    "caption",
  ]) {
    let v = f.get(k).trim();
    r[k] = k === "tags" ? words(v) : v ? (nums.includes(k) ? +v : v) : null;
  }
  if (!r.title) throw Error("Add a title.");
  if (r.sourceUrl && !safe(r.sourceUrl))
    throw Error("Use an http or https source.");
  r.dish ||= r.title;
  if (editing && r.dish !== editing.dish) r.pwaGroup = r.dish;
  if (!editing || steps(editing).join("\n") !== f.get("steps"))
    r.steps = f
      .get("steps")
      .split("\n")
      .filter((x) => x.trim());
  const before = editing ? raw(editing) : [];
  r.structuredIngredients = [...form.querySelectorAll("fieldset")].map((el) => {
    let i = { ...before[el.dataset.index] };
    for (let input of el.querySelectorAll("input")) {
      let v = input.value.trim();
      i[input.name] = v ? (input.type === "number" ? +v : v) : null;
    }
    if (
      !i.name ||
      (i.quantityMax != null &&
        (i.quantity == null || i.quantityMax < i.quantity))
    )
      throw Error("Check ingredient name and range.");
    i.original ||= line(i);
    return i;
  });
  if (
    editing &&
    JSON.stringify(before.map((i) => i.name)) !==
      JSON.stringify(r.structuredIngredients.map((i) => i.name))
  )
    r.pwaTicks = {};
  if (
    !editing ||
    JSON.stringify(before.map((i) => i.original)) !==
      JSON.stringify(r.structuredIngredients.map((i) => i.original))
  )
    r.ingredients = r.structuredIngredients.map((i) => i.original);
  let file = f.get("cover");
  if (file.size) {
    let dataUrl = await new Promise((ok, no) => {
      let reader = new FileReader();
      reader.onload = () => ok(reader.result);
      reader.onerror = no;
      reader.readAsDataURL(file);
    });
    if (!cover({ image: { dataUrl } })) throw Error("Unsupported image type.");
    r.image = { ...r.image, dataUrl };
  }
  if (editing) recipes()[recipes().indexOf(editing)] = r;
  else recipes().push(r);
  save();
  openRecipe(r.id);
  toast("Recipe saved");
}
async function wake() {
  try {
    if (view === "cook" && !document.hidden && navigator.wakeLock) {
      let w = await navigator.wakeLock.request("screen");
      if (view === "cook") lock = w;
      else w.release();
    }
  } catch {}
  if ($("#wake"))
    $("#wake").textContent =
      lock && !lock.released ? "Screen awake" : "Screen may dim on this device";
}
document.addEventListener("visibilitychange", () => {
  if (view === "cook" && !document.hidden) wake();
  tick();
});
function cook() {
  let r = current,
    a = method(r),
    done = step >= a.length;
  main.innerHTML = `<div class="between">${row(icon("chef"), "<b>Cooking mode</b>")}${btn("exit", "Exit", "close")}</div><h2>${h(r.title)}</h2>${stats(r)}<p id="wake">${lock && !lock.released ? "Screen awake" : "Screen may dim on this device"}</p>
 <progress value="${done ? 1 : step + 1}" max="${done ? 1 : a.length}"></progress>
 <div class="cookgrid"><div><section class="panel"><small>${done ? "FINISH" : "STEP " + (step + 1) + " OF " + a.length}</small>
 <h1>${done ? (a.length ? "Ready to serve" : "No method yet") : h(a[step])}</h1>
 ${done ? btn("finish", a.length ? "Finish & mark tried" : "Back to recipe", "", "primary") : row(...durations(a[step]).map((d, n) => btn("duration:" + n, d.label, "time", "tinted")), btn("duration:-1", "Timer", "plus"))}
 ${r.appliedSwaps.map((s) => "<p>" + h([s.originalName || s.original, "→", s.replacementName || s.replacement, s.methodNote].filter(Boolean).join(" ")) + "</p>").join("")}</section>
 <div class="between">${step ? btn("prev", "Previous", "back") : ""}${done ? "" : btn("next", step === a.length - 1 ? "Finish" : "Next step", "", "primary")}</div><div id="timers"></div></div>
 <div>${btn("showIng", showIng ? "Hide ingredients" : "Show ingredients")}${showIng ? ingredients() : ""}</div></div>`;
  timerUI();
}
function clock(t) {
  let s = Math.ceil(t.left / 1000);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}
function timerUI() {
  if (!$("#timers")) return;
  $("#timers").innerHTML = timers
    .map((t) =>
      panel(
        t.label,
        `<strong id="timer${t.id}">${clock(t)}</strong>${row(btn("pause:" + t.id, t.end ? "Pause" : "Resume"), btn("reset:" + t.id, "Reset"), btn("cancel:" + t.id, "", "close", "", "Remove timer"))}`,
      ),
    )
    .join("");
}
function tick() {
  for (let t of timers)
    if (t.end) {
      t.left = Math.max(0, t.end - Date.now());
      let el = $("#timer" + t.id);
      if (el) el.textContent = clock(t);
      if (!t.left) {
        t.end = 0;
        timerUI();
        toast(t.label + " complete");
        navigator.vibrate?.([200, 100, 200]);
        if (audio) {
          let o = audio.createOscillator();
          o.connect(audio.destination);
          o.start();
          o.stop(audio.currentTime + 0.45);
        }
      }
    }
}
setInterval(tick, 300);

const meals = [
  "breakfast",
  "lunch",
  "dinner",
  "snack",
  "dessert",
  "drink",
  "side",
];
function newList(name) {
  let l = {
    id: next(lists()),
    name: name.trim() || "Shopping " + next(lists()),
    targetDays: 7,
    status: "active",
    recipes: [],
    showStaples: false,
    itemStates: {},
    dismissedMeals: [],
  };
  lists().push(l);
  listId = l.id;
  return l;
}
function addList(rename = false) {
  sheet(
    rename ? "Rename list" : "New shopping list",
    `<form id="${rename ? "rename" : "newList"}">${field("List name", "name", rename ? list().name : "", "text", "required")}<button class="primary">${rename ? "Rename" : "Create list"}</button></form>`,
  );
}
function attach(id) {
  let r = get(id),
    a = lists().filter((l) => l.status !== "archived");
  sheet(
    "Add to shopping",
    `<form id="attach" data-id="${r.id}"><h3>${h(r.title)}</h3>
 ${select("Shopping list", "list", [...a.map((l) => [l.id, l.name]), ["new", "Create a new list"]], listId || a[0]?.id)}
 <div id="newName" ${a.length ? "hidden" : ""}>${field("New list name", "name")}</div>
 ${select("Multiplier", "scale", scales, view === "detail" ? scale : r.pwaScale || 1)}${select("Meal", "meal", meals, "", "Use recipe meal")}
 <p>Adding an existing recipe updates its multiplier and meal.</p><button class="primary">Add to list</button></form>`,
  );
}
const state = (l, i) => l.itemStates[i.key] || {};
const listItems = (l) =>
  combine(l, get, staple).filter((i) => !state(l, i).cleared);
function shopProgress() {
  let done = items.filter(
    (i) => state(list(), i).checked || state(list(), i).alreadyHave,
  ).length;
  $("#progress").innerHTML =
    `<b>${done} of ${items.length} sorted</b><progress value="${done}" max="${items.length || 1}"></progress>`;
}
function shopping() {
  if (!list())
    listId = (lists().find((l) => l.status !== "archived") || lists()[0])?.id;
  let l = list();
  main.innerHTML = `<div class="between intro"><h1>Shopping</h1>${btn("newList", "New list", "plus", "primary")}</div>`;
  if (!l) {
    main.innerHTML += empty(
      "No shopping lists yet",
      "Create a list, then add recipes from your library. Shared ingredients are totalled for you.",
      btn("newList", "Create a list", "bag"),
    );
    return;
  }
  items = listItems(l);
  let bins = [...new Set(items.map((i) => i.category))];
  main.innerHTML += `<div class="between">${select(
    "Saved lists",
    "listId",
    lists().map((x) => [
      x.id,
      x.name + (x.status === "archived" ? " · Archived" : ""),
    ]),
    l.id,
  )}${btn("manage", "Manage list")}</div>
 <div class="sticky between"><div id="progress"></div>${row(btn("copy", "Copy"), btn("shareList", "Share"), btn("addFrom", "Recipe", "plus", "primary"))}</div>
 <div class="columns"><div><details open><summary>Recipes · ${l.recipes.length}</summary>${l.recipes.map((e, n) => `<div class="entry"><b>${h(get(e.recipeId)?.title || "Unavailable recipe #" + e.recipeId)}</b>${row(select("Scale", "mult-" + n, scales, e.multiplier), select("Meal", "meal-" + n, meals, e.mealOverride, "Default"), btn("detach:" + n, "", "close", "", "Remove recipe"))}</div>`).join("") || "Add a recipe to begin."}</details>
 ${panel(
   "Meal coverage",
   field("Target days", "days", l.targetDays, "number", 'min="1" max="365"') +
     "<p>Roughly one meal per serving. Leave any gaps you like.</p>" +
     meals
       .slice(0, 3)
       .map((m) => {
         let count = l.recipes.reduce((v, e) => {
           let r = get(e.recipeId);
           return (
             v +
             ((e.mealOverride || norm(r?.mealType)) === m
               ? (parseFloat(r?.servings) || 1) * e.multiplier
               : 0)
           );
         }, 0);
         return `<div class="entry"><b>${m} · ${fmt(count)} / ${h(l.targetDays)}</b>${l.dismissedMeals.includes(m) ? "" : count < l.targetDays ? " · " + fmt(l.targetDays - count) + " open" : ""}<label class="check"><input type="checkbox" data-meal="${m}" ${l.dismissedMeals.includes(m) ? "checked" : ""}>Already sorted</label></div>`;
       })
       .join(""),
 )}</div><div class="groceries">
 <label class="check"><input type="checkbox" name="staples" ${l.showStaples ? "checked" : ""}>Show pantry staples</label>
 ${
   bins
     .map((b) =>
       panel(
         b,
         items
           .map((i, n) => {
             if (i.category !== b) return "";
             const s = state(l, i);
             return `<div class="item"><label class="ingredient"><input type="checkbox" data-item="${n}" ${s.checked ? "checked" : ""}><span>${h(line(i))}</span></label>${btn("haveItem:" + n, "Already have", "check", s.alreadyHave ? "chosen" : "", "", s.alreadyHave)}<details><summary>From ${i.sources.length} ingredient${i.sources.length === 1 ? "" : "s"}</summary>${i.sources.map((x) => "<p>" + h(x) + "</p>").join("")}</details></div>`;
           })
           .join(""),
       ),
     )
     .join("") || "<p>No visible items. Add recipes or show staples.</p>"
 }
 ${row(btn("clearTicks", "Clear checked"), btn("resetTicks", "Reset all marks"))}</div></div>`;
  shopProgress();
}
function shoppingText(l) {
  return [
    l.name,
    ...l.recipes.map(
      (e) => (get(e.recipeId)?.title || e.recipeId) + " ×" + e.multiplier,
    ),
    "",
    ...listItems(l).map((i) => {
      let s = state(l, i);
      return (
        (s.checked ? "[x] " : "[ ] ") +
        (s.alreadyHave ? "(Have) " : "") +
        line(i) +
        " — " +
        i.category
      );
    }),
  ].join("\n");
}
function appearance() {
  return row(
    ...["system", "light", "dark"].map((a) =>
      btn(
        "appearance:" + a,
        a[0].toUpperCase() + a.slice(1),
        "",
        settings().appearance === a ? "chosen" : "",
      ),
    ),
  );
}
function preferences() {
  main.innerHTML = `<h1>Settings</h1><div class="columns"><div>
 ${panel("Appearance", appearance())}
 ${panel("Your ingredients", `<form id="prefs">${area("Ingredients to avoid", "avoidIngredients", settings().avoidIngredients.join(", "))}<p>Separate with commas. Only listed ingredients get swap suggestions.</p>${area("Pantry staples", "pantryStaples", settings().pantryStaples.join(", "))}<button class="primary">Save ingredients</button></form>`)}
 ${panel("On this device", `<p>${recipes().length} recipes · ${lists().length} lists</p><p>Source export · ${h(data.exportedAt || "—")}<br>Imported · ${h(meta.date || "—")}<br>Source · ${h(meta.source || "Local only")}<br>Last prepared backup · ${h(meta.backup || "—")}</p><div id="storage">Storage estimate unavailable</div>`)}
 ${panel("Install", "On iPhone or iPad, open in Safari and choose Share → Add to Home Screen. On Android or desktop, open the browser menu and choose Install. Import your backup inside the installed app.")}
 </div><div>
 ${panel("Import & restore", "<p>Update recipe content and keep local decisions, or replace everything with a full backup. Drop a file anywhere outside a dialog to update.</p>" + row(btn("import", "Import / update", "upload", "primary"), btn("restore", "Restore backup")))}
 ${panel("Export", "<p>Prepare a file, then save or share it. Full backups include private captions and any hidden settings from the original export.</p>" + row(btn("json", "Prepare full backup (JSON)"), btn("md", "Prepare recipes (Markdown)"), btn("txt", "Prepare shopping lists (text)")))}
 ${panel("Hosted recipes.json", `<p><b>Public on GitHub Pages.</b> Anyone with the URL can read the file, including any private settings. Only newer exports are offered.</p><label class="check"><input name="hosted" type="checkbox" ${meta.hosted ? "checked" : ""}>Check on open and reconnect</label>${btn("checkHost", "Check for updates now")}`)}
 ${panel("Remove local data", btn("erase", "Delete data from this device", "", "danger"))}</div></div>`;
  navigator.storage
    ?.estimate?.()
    .then(async (x) => {
      let persistent = await navigator.storage.persisted?.();
      if ($("#storage"))
        $("#storage").textContent =
          `${size(x.usage)} of ${size(x.quota)} used by this origin · ${persistent ? "Persistent" : "Keep a backup"}`;
    })
    .catch(() => {});
}
const size = (n) =>
  n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.ceil(n / 1024) + " KB";
let restore = false,
  checking = false;
async function readFile(file, mode = false) {
  if (!file) return;
  toast("Validating backup…");
  try {
    let d = validate(JSON.parse(await file.text()));
    offer(d, file.name, mode);
  } catch (e) {
    toast(
      e instanceof SyntaxError
        ? "Invalid JSON. Choose a complete backup."
        : e.message,
    );
  }
}
function offer(d, source, mode, host = false) {
  pending = { d, source, mode, host };
  if (
    !recipes().length &&
    !lists().length &&
    !meta.date &&
    !mode &&
    !meta.personal
  )
    return accept();
  sheet(
    mode ? "Replace this library?" : "Update this library?",
    `<p>On this device · ${recipes().length} recipes, ${lists().length} lists</p><p>Incoming · ${d.recipes.length} recipes, ${d.shoppingLists.length} lists</p><p>${mode ? "This replaces all recipes, lists and settings. Back up first." : "Keeps local decisions, settings, edited recipes, lists and unmatched recipes. Use Restore to take all incoming values."}</p>${row(btn("accept", mode ? "Replace everything" : "Update library", "", "primary"), btn("close", "Cancel"))}`,
  );
}
async function accept() {
  let { d, source, mode } = pending,
    old = data,
    prior = meta;
  data =
    mode ||
    (!meta.personal && !meta.date && !recipes().length && !lists().length)
      ? d
      : merge(data, d);
  if (!mode && !prior.date) {
    if (!prior.ingredientsEdited) {
      data.settings.avoidIngredients = d.settings.avoidIngredients;
      data.settings.pantryStaples = d.settings.pantryStaples;
    }
    if (!prior.themeEdited) data.settings.appearance = d.settings.appearance;
  }
  meta = {
    ...meta,
    source,
    date: now(),
    latest: mode
      ? Date.parse(d.exportedAt) || 0
      : Math.max(meta.latest || 0, Date.parse(d.exportedAt) || 0),
  };
  if (!(await save())) {
    data = old;
    meta = prior;
    close();
    return;
  }
  pending = null;
  filter = {};
  listId = null;
  libScroll = 0;
  go("Library");
  toast(
    `${recipes().length} recipes · ${groups(recipes()).size} dishes saved on this device`,
  );
}
async function hosted(manual) {
  if (checking || (!manual && (!meta.hosted || modal.open))) return;
  checking = true;
  try {
    let res = await fetch("./recipes.json", {
      cache: "no-store",
      credentials: "omit",
    });
    if (!res.ok) throw Error("No hosted recipes.json found.");
    let d = validate(await res.json());
    if (!Date.parse(d.exportedAt))
      throw Error("Hosted backup needs a valid export date.");
    if (!manual && (!meta.hosted || modal.open || view === "cook")) return;
    if (Date.parse(d.exportedAt) > (meta.latest || 0))
      offer(d, "recipes.json", false, true);
    else if (manual) toast("No newer export available.");
  } catch (e) {
    if (manual) toast(e.message);
  } finally {
    checking = false;
  }
}
window.addEventListener("online", () => hosted(false));
function markdown() {
  return recipes()
    .map((r) =>
      [
        "# " + r.title,
        r.creator,
        safe(r.sourceUrl),
        [
          r.cuisine,
          r.mealType,
          r.servings && "Serves " + r.servings,
          r.totalMinutes && r.totalMinutes + " min",
          r.proteinG != null && r.proteinG + " g protein",
        ]
          .filter(Boolean)
          .join(" · "),
        r.proteinNote,
        "## Ingredients",
        raw(r)
          .map((i) => "- " + line(swapped(r, i)))
          .join("\n"),
        "## Method",
        method(r)
          .map((x, n) => n + 1 + ". " + x)
          .join("\n"),
        ...r.appliedSwaps.map((s) => s.methodNote),
        r.notes,
      ]
        .filter(Boolean)
        .join("\n\n"),
    )
    .join("\n\n---\n\n")
    .replaceAll("<", "&lt;");
}
function prepare(type, single = false) {
  let date = now(),
    text =
      type === "json"
        ? JSON.stringify({ ...data, exportedAt: date })
        : type === "txt"
          ? (single ? [list()] : lists()).map(shoppingText).join("\n\n")
          : markdown();
  if (type === "json") {
    meta.backup = date;
    save(true);
  }
  prepared = new File(
    [text],
    (type === "txt" ? "shopping" : "recipes") +
      "-" +
      date.slice(0, 10) +
      "." +
      type,
    {
      type:
        type === "json"
          ? "application/json"
          : type === "md"
            ? "text/markdown"
            : "text/plain",
    },
  );
  sheet(
    "File ready",
    `<p>${prepared.name} · ${size(prepared.size)}</p><p>${single ? list().recipes.length : recipes().length} recipes · ${single ? 1 : lists().length} lists on device</p>${row(btn("share", "Save / share", "", "primary"), btn("download", "Download directly"))}<p>If sharing is unavailable, try the direct download in Safari.</p>`,
  );
}
function download() {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(prepared);
  a.download = prepared.name;
  modal.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 120000);
}
$("#file").onchange = (e) => {
  readFile(e.target.files[0], restore);
  e.target.value = "";
};
document.ondragover = (e) => e.preventDefault();
document.ondrop = (e) => {
  e.preventDefault();
  if (!modal.open && view !== "cook") readFile(e.dataTransfer.files[0]);
};

document.onsubmit = async (e) => {
  e.preventDefault();
  const form = e.target,
    f = new FormData(form),
    v = Object.fromEntries(f),
    l = list(),
    r = current;
  try {
    switch (form.id) {
      case "filters":
        filter = { q: filter.q, ...v };
        if (v.cuisine !== "indian") delete filter.indianRegion;
        break;
      case "edit":
        return await submitRecipe(form, f);
      case "have":
        pantry = v.pantry;
        include = !!v.include;
        rank();
        return;
      case "prefs":
        for (let k of ["avoidIngredients", "pantryStaples"])
          settings()[k] = words(v[k]);
        meta.personal = true;
        meta.ingredientsEdited = true;
        save();
        toast("Ingredients saved");
        return;
      case "regroup":
        if (!v.dish.trim()) return;
        searchCache.delete(r);
        r.pwaGroup = r.dish = v.dish.trim();
        save();
        break;
      case "timer": {
        let ms = (+v.hr * 3600 + +v.min * 60 + +v.sec) * 1000;
        if (ms <= 0) throw Error("Enter a positive duration.");
        timers.push({
          id: ++timerId,
          label: v.label,
          left: ms,
          ms,
          end: Date.now() + ms,
        });
        try {
          audio ??= new AudioContext();
          audio.resume();
        } catch {}
        close();
        timerUI();
        return;
      }
      case "attach": {
        let target = lists().find((x) => x.id === +v.list) || newList(v.name),
          recipeId = +form.dataset.id;
        let entry = target.recipes.find((x) => x.recipeId === recipeId);
        if (!entry) {
          entry = { recipeId };
          target.recipes.push(entry);
        }
        Object.assign(entry, {
          multiplier: +v.scale,
          mealOverride: v.meal || null,
        });
        listId = target.id;
        for (let s of Object.values(target.itemStates)) s.cleared = false;
        save();
        close();
        if (view === "Shopping") render();
        toast("Added to " + target.name);
        return;
      }
      case "rename":
        l.name = v.name.trim() || l.name;
        save();
        break;
      case "newList":
        newList(v.name);
        save();
        break;
    }
    close();
    render();
  } catch (err) {
    toast(err.message);
  }
};
document.onchange = (e) => {
  let el = e.target,
    k = el.name,
    v = el.value,
    l = list(),
    d = el.dataset;
  if (k === "cuisine" && $("#findianRegion"))
    $("#findianRegion").hidden = v !== "indian";
  if (k === "list" && $("#newName")) $("#newName").hidden = v !== "new";
  if (modal.open) return;
  if (k === "order") {
    sort = v;
    results();
    return;
  }
  if (k === "version") return openRecipe(v, true);
  if (k === "scale") {
    current.pwaScale = scale = +v;
    save();
    render();
    return;
  }
  if (d.tick != null) {
    (current.pwaTicks ??= {})[d.tick] = el.checked;
    save();
    return;
  }
  if (k === "hosted") {
    meta.hosted = el.checked;
    save(true);
    if (meta.hosted) hosted(true);
    return;
  }
  if (view !== "Shopping" || !l) return;
  if (d.item != null) {
    (l.itemStates[items[d.item].key] ??= {}).checked = el.checked;
    save();
    shopProgress();
    return;
  }
  if (k === "listId") listId = +v;
  else if (k === "staples") l.showStaples = el.checked;
  else if (k === "days")
    l.targetDays = Math.min(365, Math.max(1, Math.round(+v)));
  else if (k.startsWith("mult-")) l.recipes[k.split("-")[1]].multiplier = +v;
  else if (k.startsWith("meal-"))
    l.recipes[k.split("-")[1]].mealOverride = v || null;
  else if (d.meal)
    l.dismissedMeals = el.checked
      ? [...l.dismissedMeals, d.meal]
      : l.dismissedMeals.filter((m) => m !== d.meal);
  else return;
  save();
  render();
};
document.onclick = async (e) => {
  const b = e.target.closest("button[data-a]");
  if (!b) return;
  let [a, key] = b.dataset.a.split(":"),
    n = +key,
    r = current,
    l = list(),
    t = timers.find((x) => x.id === n);
  switch (a) {
    case "close":
      return close();
    case "Library":
    case "Settings":
    case "Shopping":
      return go(a);
    case "theme":
      return sheet("Appearance", appearance());
    case "appearance":
      settings().appearance = key;
      meta.personal = true;
      meta.themeEdited = true;
      save();
      close();
      theme();
      if (view === "Settings") render();
      return;
    case "surprise":
      if (!recipes().length || !result.length)
        return toast("No recipes to choose from.");
      return openRecipe(result[Math.floor(Math.random() * result.length)].id);
    case "add":
      return editor();
    case "edit":
      return editor(r);
    case "newRow":
      $("#rows").insertAdjacentHTML("beforeend", ingredientForm());
      $("#rows").lastElementChild.querySelector("input").focus();
      return;
    case "removeRow":
      return b.closest("fieldset").remove();
    case "filter":
      return filters();
    case "clear":
      filter = {};
      close();
      return library();
    case "remove":
      delete filter[key];
      if (key === "cuisine") delete filter.indianRegion;
      return library();
    case "flag":
      filter[key] = !filter[key];
      return library();
    case "fast":
      filter.totalMinutes = filter.totalMinutes === "30" ? "" : "30";
      return library();
    case "protein":
      filter.proteinG = filter.proteinG === "20" ? "" : "20";
      return library();
    case "group":
      group = !group;
      return library();
    case "open":
      return openRecipe(n);
    case "have":
      return have();
    case "fav": {
      let x = get(n);
      x.favourite = !x.favourite;
      save();
      if (view === "Library" && !filter.favourite) {
        b.setAttribute("aria-pressed", String(x.favourite));
        b.innerHTML = icon("heart", x.favourite);
        $("#counts").textContent = $("#counts").textContent.replace(
          /\d+ favourites$/,
          recipes().filter((z) => z.favourite).length + " favourites",
        );
        return;
      }
      break;
    }
    case "tried":
      r.tried = !r.tried;
      break;
    case "rate":
      r.rating = r.rating === n ? null : n;
      break;
    case "more":
      return sheet(
        "Recipe options",
        row(
          btn("duplicate", "Duplicate"),
          btn("regroup", "Merge / split dish"),
          btn("reviewed", "Mark reviewed"),
          btn("delete", "Delete recipe", "", "danger"),
        ),
      );
    case "regroup":
      return sheet(
        "Merge or split",
        `<form id="regroup"><p>Select an existing dish to merge, or type a unique name to split.</p>${field("Dish name", "dish", r.dish || r.title, "text", 'list="dishes" required')}<datalist id="dishes">${[...groups(recipes()).values()].map(([x]) => '<option value="' + h(x.pwaGroup || dish(x)) + '"></option>').join("")}</datalist><button class="primary">Save group</button></form>`,
      );
    case "reviewed":
      r.needsReview = false;
      r.pwaReviewed = true;
      break;
    case "duplicate": {
      if (!confirm("Duplicate this recipe?")) return;
      let x = {
        ...structuredClone(r),
        id: next(recipes()),
        sourceKey: "manual-" + crypto.randomUUID(),
        pwaManual: true,
        title: r.title + " (copy)",
        createdAt: now(),
        pwaTicks: {},
        pwaGroup: dish(r),
      };
      recipes().push(x);
      save();
      return openRecipe(x.id);
    }
    case "delete":
      if (!confirm("Delete this recipe and remove it from all shopping lists?"))
        return;
      data.recipes = recipes().filter((x) => x !== r);
      for (let l of lists())
        l.recipes = l.recipes.filter((x) => x.recipeId !== r.id);
      save();
      return go("Library");
    case "swap":
      searchCache.delete(r);
      r.appliedSwaps.push(options(r)[n]);
      break;
    case "undo":
      searchCache.delete(r);
      r.appliedSwaps.splice(n, 1);
      break;
    case "cook":
      step = 0;
      go("cook");
      wake();
      return;
    case "exit":
      return go("detail");
    case "finish":
      if (method(r).length) r.tried = true;
      save();
      return go("detail");
    case "showIng":
      showIng = !showIng;
      cook();
      if (showIng && innerWidth < 760)
        $(".cookgrid .ingredient")?.scrollIntoView({ block: "center" });
      return;
    case "prev":
    case "next":
      step = Math.min(
        method(r).length,
        Math.max(0, step + (a === "next" ? 1 : -1)),
      );
      cook();
      scrollTo(0, 0);
      return;
    case "duration": {
      let d = durations(method(r)[step])[n],
        s = d?.time || 60;
      return sheet(
        "Start timer",
        `<form id="timer">${field("Name", "label", "Step " + (step + 1) + " · " + (d?.label || "Timer"))}${[
          ["Hours", "hr", Math.floor(s / 3600)],
          ["Minutes", "min", Math.floor(s / 60) % 60],
          ["Seconds", "sec", s % 60],
        ]
          .map(([label, k, v]) =>
            field(label, k, v, "number", 'min="0" required'),
          )
          .join("")}<button class="primary">Start timer</button></form>`,
      );
    }
    case "pause":
      if (t.end) {
        t.left = Math.max(0, t.end - Date.now());
        t.end = 0;
      } else {
        t.left ||= t.ms;
        t.end = Date.now() + t.left;
      }
      return timerUI();
    case "reset":
      t.left = t.ms;
      t.end = 0;
      return timerUI();
    case "cancel":
      timers = timers.filter((x) => x !== t);
      return timerUI();
    case "shop":
      return attach(n);
    case "newList":
      return addList();
    case "rename":
      return addList(true);
    case "addFrom":
      return sheet(
        "Choose a recipe",
        recipes().length
          ? recipes()
              .map((x) => btn("shop:" + x.id, x.title, "plus"))
              .join(" ")
          : "Add recipes in Library first.",
      );
    case "manage":
      return sheet(
        "Manage list",
        row(
          btn("rename", "Rename"),
          btn("archive", l.status === "archived" ? "Reopen" : "Archive"),
          btn("reuse", "Duplicate list"),
          btn("empty", "Empty list"),
          btn("deleteList", "Delete list", "", "danger"),
        ),
      );
    case "archive":
      l.status = l.status === "archived" ? "active" : "archived";
      break;
    case "reuse": {
      let x = {
        ...structuredClone(l),
        id: next(lists()),
        name: l.name + " (copy)",
        status: "active",
        dismissedMeals: [],
        itemStates: {},
      };
      lists().push(x);
      listId = x.id;
      break;
    }
    case "empty":
      if (!confirm("Empty this list?")) return;
      l.recipes = [];
      l.itemStates = {};
      l.dismissedMeals = [];
      break;
    case "deleteList":
      if (!confirm("Delete this shopping list?")) return;
      data.shoppingLists = lists().filter((x) => x !== l);
      break;
    case "detach":
      l.recipes.splice(n, 1);
      break;
    case "haveItem": {
      let s = (l.itemStates[items[n].key] ??= {});
      s.alreadyHave = !s.alreadyHave;
      b.classList.toggle("chosen", s.alreadyHave);
      b.setAttribute("aria-pressed", String(s.alreadyHave));
      save();
      shopProgress();
      return;
    }
    case "clearTicks":
      for (let i of items) {
        let s = state(l, i);
        if (s.checked) s.cleared = true;
      }
      break;
    case "resetTicks":
      for (let s of Object.values(l.itemStates))
        s.cleared = s.checked = s.alreadyHave = false;
      break;
    case "copy":
      try {
        await navigator.clipboard.writeText(shoppingText(l));
        toast("List copied");
      } catch {
        sheet("Copy list", area("Select and copy", "copy", shoppingText(l)));
        modal.querySelector("textarea").select();
      }
      return;
    case "shareList":
      if (navigator.share) {
        try {
          await navigator.share({ text: shoppingText(l) });
        } catch (e) {
          if (e.name !== "AbortError") prepare("txt", true);
        }
      } else prepare("txt", true);
      return;
    case "import":
    case "restore":
      restore = a === "restore";
      return $("#file").click();
    case "accept":
      b.disabled = true;
      return accept();
    case "checkHost":
      return hosted(true);
    case "json":
    case "md":
    case "txt":
      return prepare(a);
    case "share":
      if (navigator.canShare?.({ files: [prepared] })) {
        try {
          await navigator.share({ files: [prepared] });
        } catch (e) {
          if (e.name !== "AbortError") toast("Try Download directly.");
        }
      } else download();
      return;
    case "download":
      return download();
    case "erase":
      if (
        !confirm(
          "Remove the library, lists and settings from this device? This cannot be undone.",
        )
      )
        return;
      data = defaults();
      meta = {};
      current = pending = prepared = editing = null;
      result = [];
      timers = [];
      filter = {};
      pantry = "";
      listId = null;
      save();
      return go("Library");
    default:
      return;
  }
  close();
  save();
  render();
};
document.onkeydown = (e) => {
  if (modal.open) {
    if (e.key === "Tab") {
      const controls = [...modal.querySelectorAll("button, input, textarea, select, a[href]")].filter(
        (x) => !x.disabled && x.getClientRects().length,
      );
      const first = controls[0], last = controls.at(-1);
      if (document.activeElement === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    }
    return;
  }
  if (e.key === "Escape" && ["detail", "cook"].includes(view))
    go(view === "cook" ? "detail" : "Library");
  if (view === "cook" && !e.target.matches("select,input,textarea")) {
    if (e.key === "ArrowRight") $("[data-a=next]")?.click();
    if (e.key === "ArrowLeft") $("[data-a=prev]")?.click();
  }
};
start();
