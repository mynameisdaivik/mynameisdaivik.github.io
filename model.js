"use strict";
const obj = (v) => v && typeof v === "object" && !Array.isArray(v),
  arr = (v) => (Array.isArray(v) ? v : []),
  words = (v) =>
    Array.isArray(v)
      ? v
      : typeof v === "string"
        ? v
            .split(/[,\n]/)
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
  now = () => new Date().toISOString(),
  next = (a) => a.reduce((m, r) => Math.max(m, r.id), 0) + 1;
const defaults = () => ({
  app: "recipe-library",
  recipes: [],
  settings: {
    appearance: "system",
    avoidIngredients: ["mushroom", "eggplant", "chicken"],
    pantryStaples: words(
      "salt,black pepper,water,sugar,oil,olive oil,flour,baking soda",
    ),
  },
  shoppingLists: [],
});
const clean = (s) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const norm = (s) =>
  clean(s)
    .replace(/\bsouth korean\b/g, "korean")
    .replace(/^(north|south) indian$/, "indian")
    .replace(/^supper$/, "dinner")
    .replace(/^veg(gie)?$/, "vegetarian")
    .replace(/\bchili\b/g, "chilli")
    .replace(/ized\b/g, "ised")
    .replace(/\b(capsicum|bell peppers?)\b/g, "bell pepper")
    .replace(/\b(aubergines?|brinjals?|eggplants?)\b/g, "eggplant")
    .replace(/\bcilantro\b/g, "coriander leaves")
    .replace(/\bscallions?\b|\bgreen onions?\b/g, "spring onion")
    .replace(/\b(tomato|potato)es\b/g, "$1")
    .replace(
      /\b(onion|egg|mushroom|carrot|clove|banana|pepper|oat|bean|lemon|lime|apple|chilli)s\b/g,
      "$1",
    );
const matches = (s, v) =>
  !!norm(v) && (" " + norm(s) + " ").includes(" " + norm(v) + " ");
const tags = (r) => [
  ...new Set(
    words(r.tags)
      .map(norm)
      .filter(
        (t) =>
          t &&
          t.length < 42 &&
          !t.includes("recipe") &&
          ![r.title, r.dish, r.cuisine, r.mealType].map(norm).includes(t),
      ),
  ),
];
const dish = (r) => {
  if (r.pwaGroup) return norm(r.pwaGroup);
  const d = norm(r.dish),
    t = norm(r.title).replace(/^(easy |best |quick |homemade )+| recipe$/g, "");
  return !d ||
    (/^(pasta|baked oat|oat|salad|toast|sandwich|soup|curry|cake|rice|noodles|pizza|smoothie|burger|bread|wrap|pancakes)$/.test(
      d,
    ) &&
      t.includes(d))
    ? t || d
    : d;
};
const safe = (s) => {
  try {
    let u = new URL(s);
    return ["http:", "https:"].includes(u.protocol) ? u.href : "";
  } catch {
    return "";
  }
};
function cover(r) {
  const i = r.image || {};
  for (const v of [
    i.dataUrl,
    i.data,
    i.base64,
    i.base64 &&
      "data:" + (i.contentType || "image/jpeg") + ";base64," + i.base64,
    i,
    r.imageUrl,
    i.sourceUrl,
  ])
    if (
      typeof v === "string" &&
      /^data:image\/(jpeg|jpg|png|gif|webp|avif);base64,[\w+/\s=]+$/i.test(v)
    )
      return v;
  return safe(i.sourceUrl) || safe(r.imageUrl) || safe(i);
}
const steps = (r) =>
  arr(r.steps)
    .map((x) => String(x?.text ?? x?.instruction ?? x ?? ""))
    .filter((x) => x.trim());
const units = {
  g: ["g", 1],
  gram: ["g", 1],
  kg: ["g", 1000],
  kilogram: ["g", 1000],
  ml: ["ml", 1],
  milliliter: ["ml", 1],
  millilitre: ["ml", 1],
  liter: ["ml", 1000],
  litre: ["ml", 1000],
  l: ["ml", 1000],
  tsp: ["ml", 5],
  teaspoon: ["ml", 5],
  tbsp: ["ml", 15],
  tablespoon: ["ml", 15],
  cup: ["ml", 240],
};
const unit = (u) =>
  Object.hasOwn(units, clean(u).replace(/s$/, ""))
    ? units[clean(u).replace(/s$/, "")]
    : [clean(u), 1];
const fractions = ["", "⅛", "¼", "⅜", "½", "⅝", "¾", "⅞"];
function fmt(n) {
  let i = Math.floor(n),
    f = n - i;
  for (const [j, c] of [
    [1 / 3, "⅓"],
    [2 / 3, "⅔"],
    ...fractions.map((c, i) => [i / 8, c]),
  ])
    if (Math.abs(f - j) < 0.0005 && (j || i)) return (i || "") + c;
  return String(+n.toFixed(3));
}
function plain(original) {
  const m = String(original).match(
    /^(\d+(?:\.\d+)?)(?:\s*[-–]\s*(\d+(?:\.\d+)?))?\s*(kg|grams?|g|ml|l|tbsp|tsp|cups?)?\s+(.+)$/i,
  );
  return m && !m[4].match(/^\d+\//)
    ? {
        original,
        name: m[4],
        unit: m[3],
        quantity: +m[1],
        quantityMax: m[2] ? +m[2] : null,
      }
    : { original, name: String(original), quantity: null };
}
function raw(r) {
  return arr(r.structuredIngredients).length
    ? r.structuredIngredients
    : arr(r.ingredients).map((x) => (obj(x) ? x : plain(x)));
}
function swapped(r, i) {
  let s = r.appliedSwaps.find(
    (s) =>
      norm(s.originalName ?? s.originalIngredient ?? s.original) ===
      norm(i.name),
  );
  if (!s) return i;
  let f = Number(s.quantityFactor ?? s.factor) || 1;
  return {
    ...i,
    name: s.replacementName ?? s.replacement ?? i.name,
    quantity: i.quantity == null ? null : i.quantity * f,
    quantityMax: i.quantityMax == null ? null : i.quantityMax * f,
    swap: s,
  };
}
const line = (i, m = 1) =>
  [
    i.quantity == null
      ? i.swap
        ? i.name + " (in place of " + (i.original || i.name) + ")"
        : i.original || i.name
      : [
          fmt(i.quantity * m) +
            (i.quantityMax != null ? "–" + fmt(i.quantityMax * m) : ""),
          i.unit,
          i.name,
        ]
          .filter(Boolean)
          .join(" "),
    i.note,
  ]
    .filter(Boolean)
    .join(" · ");
function review(r) {
  if (r.pwaReviewed || r.reviewed) return "";
  if (!steps(r).length) return "Missing method";
  if (!raw(r).length) return "Missing ingredients";
  if (
    !r.pwaGroup &&
    (!r.title ||
      (!r.dish && r.needsReview && !r.reviewNote) ||
      (r.needsReview && /group|dish|uncertain title/i.test(r.reviewNote)))
  )
    return "Check dish name";
  let bad = raw(r).find(
    (i, n) =>
      i.quantity == null &&
      (matches(i.name, r.mainIngredient) ||
        (!r.mainIngredient && n === 0) ||
        (r.needsReview && /quantit/i.test(r.reviewNote) && n < 2)) &&
      !/(?:\d|[¼-¾⅐-⅞]|taste|handful|approx|about|pinch|as needed|as required|optional|garnish|salt|pepper|water|herbs?|drizzle|some |few | or |\/|enough)/i.test(
        [i.original, i.name, i.note].join(" "),
      ),
  );
  return bad ? "Check quantity for " + bad.name : "";
}
function validate(d) {
  if (!obj(d) || (d.app != null && d.app !== "recipe-library"))
    throw Error("Choose a Recipe Library export.");
  if (!Array.isArray(d.recipes)) throw Error("Missing recipes array.");
  function records(a, label) {
    let seen = new Set();
    if (!Array.isArray(a)) throw Error("Expected an array of " + label);
    for (const r of a) {
      if (!obj(r) || !Number.isSafeInteger(r.id) || r.id < 1 || seen.has(r.id))
        throw Error("Invalid or duplicate " + label + " ID.");
      seen.add(r.id);
    }
  }
  records(d.recipes, "recipe");
  d.app = "recipe-library";
  if (d.settings != null && !obj(d.settings)) throw Error("Invalid settings.");
  d.settings = { ...defaults().settings, ...d.settings };
  for (let k of ["avoidIngredients", "pantryStaples"]) {
    let v = d.settings[k] ?? defaults().settings[k];
    if (
      (typeof v !== "string" && !Array.isArray(v)) ||
      words(v).some((x) => typeof x !== "string")
    )
      throw Error("Invalid " + k);
    d.settings[k] = words(v);
  }
  for (let r of d.recipes) {
    if (
      (r.pwaTicks != null && !obj(r.pwaTicks) && !Array.isArray(r.pwaTicks)) ||
      (r.pwaScale != null &&
        (!Number.isFinite(+r.pwaScale) || r.pwaScale <= 0)) ||
      ["title", "dish", "creator", "sourceKey", "caption"].some(
        (k) => r[k] != null && typeof r[k] !== "string",
      ) ||
      ["totalMinutes", "proteinG"].some(
        (k) => r[k] != null && (!Number.isFinite(+r[k]) || r[k] < 0),
      )
    )
      throw Error("Invalid recipe metadata for #" + r.id);
    r.title ??= r.name || r.dish || "";
    r.favourite ??= !!r.favorite;
    r.tried ??= false;
    r.steps ??= r.instructions || [];
    r.ingredients ??= [];
    r.structuredIngredients ??= [];
    for (let k of ["steps", "ingredients"])
      if (typeof r[k] === "string") r[k] = r[k].split("\n");
    r.appliedSwaps ??= r.swaps || [];
    if (obj(r.appliedSwaps)) {
      r.pwaOriginalSwaps = r.appliedSwaps;
      r.appliedSwaps = Object.entries(r.appliedSwaps).map(([avoidKey, s]) => ({
        avoidKey,
        ...s,
      }));
    }
    if (
      ["steps", "ingredients", "structuredIngredients", "appliedSwaps"].some(
        (k) => !Array.isArray(r[k]),
      ) ||
      r.steps.some((s) => typeof s !== "string" && !obj(s)) ||
      r.ingredients.some((i) => typeof i !== "string" && !obj(i)) ||
      r.appliedSwaps.some(
        (s) =>
          !obj(s) ||
          (s.quantityFactor != null &&
            (!Number.isFinite(+s.quantityFactor) || s.quantityFactor <= 0)),
      ) ||
      r.structuredIngredients.some(
        (i) =>
          !obj(i) ||
          typeof i.name !== "string" ||
          (i.quantity != null &&
            i.quantityMax != null &&
            +i.quantityMax < +i.quantity) ||
          [i.quantity, i.quantityMax].some(
            (q) => (q != null && !Number.isFinite(+q)) || q < 0,
          ),
      ) ||
      (r.rating != null &&
        (!Number.isInteger(r.rating) || r.rating < 1 || r.rating > 5))
    )
      throw Error(
        "Invalid ingredients, steps, swaps or rating in recipe " + r.id,
      );
  }
  d.shoppingLists ??= d.lists ?? [];
  records(d.shoppingLists, "list");
  for (let l of d.shoppingLists) {
    l.recipes ??= l.entries ?? [];
    l.itemStates ??= l.itemState ?? {};
    l.dismissedMeals ??= l.sortedMeals ?? [];
    l.targetDays ??= 7;
    l.status ??= l.archived ? "archived" : "active";
    if (
      !Array.isArray(l.recipes) ||
      !obj(l.itemStates) ||
      !Array.isArray(l.dismissedMeals) ||
      !Number.isSafeInteger(+l.targetDays) ||
      !(l.targetDays > 0) ||
      Object.values(l.itemStates).some((v) => !obj(v))
    )
      throw Error("Invalid shopping list " + l.id);
    for (let e of l.recipes) {
      if (!obj(e)) throw Error("Invalid shopping recipe");
      e.recipeId ??= e.id;
      e.multiplier ??= 1;
      if (
        !Number.isSafeInteger(e.recipeId) ||
        !Number.isFinite(+e.multiplier) ||
        !(e.multiplier > 0)
      )
        throw Error("Invalid list recipe or multiplier");
    }
  }
  // Exercise all fields used for display before allowing a replacement.
  for (const r of d.recipes) {
    dish(r);
    steps(r);
    tags(r);
    review(r);
    cover(r);
    for (let i of raw(r)) line(swapped(r, i));
  }
  return d;
}
// Merge content separately from personal decisions. Reserve IDs already used locally.
function merge(old, d) {
  const byKey = new Map(
      old.recipes.filter((r) => r.sourceKey).map((r) => [r.sourceKey, r]),
    ),
    byId = new Map(old.recipes.map((r) => [r.id, r]));
  const claimed = new Set(
    d.recipes.map((r) => byKey.get(r.sourceKey)?.id).filter(Boolean),
  );
  let free = Math.max(next(old.recipes), next(d.recipes)),
    used = new Set(),
    map = new Map();
  for (let [n, r] of d.recipes.entries()) {
    let a =
        byKey.get(r.sourceKey) || (!claimed.has(r.id) ? byId.get(r.id) : null),
      id = r.id;
    if (
      a &&
      ((r.sourceKey && a.sourceKey && r.sourceKey !== a.sourceKey) ||
        used.has(a.id) ||
        (a.pwaManual && a.sourceKey !== r.sourceKey))
    )
      a = null;
    if (a) {
      used.add(a.id);
      const b = { ...a, ...r, id: a.id };
      for (let k of [
        "favourite",
        "tried",
        "rating",
        "appliedSwaps",
        "pwaReviewed",
        "reviewed",
        "pwaGroup",
        "pwaTicks",
        "pwaScale",
      ])
        if (k in a) b[k] = a[k];
      if (a.pwaGroup) b.dish = a.dish;
      if (a.pwaReviewed) b.needsReview = false;
      if (a.pwaEdited) Object.assign(b, a);
      d.recipes[n] = b;
    } else if (byId.has(id)) r.id = free++;
    map.set(id, d.recipes[n].id);
  }
  for (let l of d.shoppingLists)
    for (let e of l.recipes) e.recipeId = map.get(e.recipeId) ?? e.recipeId;
  let lists = old.shoppingLists.slice(),
    lid = Math.max(next(lists), next(d.shoppingLists));
  for (let l of d.shoppingLists) {
    let a = lists.find((x) => x.id === l.id);
    if (!a) lists.push(l);
    else if (
      a.name !== l.name &&
      !lists.some((x) => x.pwaImportedId === l.id && x.name === l.name)
    )
      lists.push({ ...l, pwaImportedId: l.id, id: lid++ });
  }
  return {
    ...old,
    ...d,
    settings: { ...d.settings, ...old.settings },
    shoppingLists: lists,
    recipes: [...d.recipes, ...old.recipes.filter((a) => !used.has(a.id))],
  };
}
const categories = [
  ["Frozen", /frozen|ice cream/],
  ["Dairy & fridge", /milk|cheese|cream|yog|curd|butter|paneer|mozzarella/],
  ["Protein", /egg\b|chicken|fish|tofu|lentil|bean|dal\b|chickpea|meat|prawn/],
  [
    "Produce",
    /onion|tomato|garlic|ginger|potato|leaves|chilli|bell pepper|fruit|mushroom|spinach|cauliflower|broccoli|carrot|lemon|lime|banana|apple|cucumber|lettuce|basil|mint|avocado|eggplant|zucchini/,
  ],
  [
    "Grains & bakery",
    /bread|flour|rice|oat|pasta|noodle|tortilla|wheat|quinoa/,
  ],
  [
    "Spices",
    /pepper|salt|masala|cumin|turmeric|paprika|powder|cinnamon|oregano|spice/,
  ],
  ["Pantry", /water|sugar|oil|sauce|vinegar|honey|syrup|nut|seed|chocolate/],
];
function combine(l, lookup, staple) {
  const out = new Map();
  for (let e of l.recipes) {
    const r = lookup(e.recipeId);
    if (!r) continue;
    for (let original of raw(r)) {
      const i = swapped(r, original),
        name = norm(i.name),
        [u, f] = unit(i.unit),
        key = JSON.stringify([name, u, i.quantity == null]);
      if (!l.showStaples && staple(name)) continue;
      let row = out.get(key) || {
        key,
        name,
        unit: u,
        quantity: 0,
        quantityMax: 0,
        sources: [],
        category: categories.find(([, re]) => re.test(name))?.[0] || "Other",
      };
      if (i.quantity == null) {
        row.quantity = row.quantityMax = null;
        row.original = name + " · as needed";
      } else {
        row.quantity += i.quantity * f * e.multiplier;
        row.quantityMax += (i.quantityMax ?? i.quantity) * f * e.multiplier;
      }
      row.sources.push(r.title + " · " + line(i, e.multiplier));
      out.set(key, row);
    }
  }
  return [...out.values()]
    .map((i) => {
      if (i.quantityMax === i.quantity) i.quantityMax = null;
      return i;
    })
    .sort(
      (a, b) =>
        a.category.localeCompare(b.category) || a.name.localeCompare(b.name),
    );
}
function durations(s) {
  const re =
    /(\d+(?:\.\d+)?)\s*(?:(?:-|–|—|to)\s*(\d+(?:\.\d+)?)\s*)?(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/gi;
  let result = [],
    end = -1;
  for (let a of s.matchAll(re)) {
    let time = Math.round(
        +(a[2] || a[1]) * { h: 3600, m: 60, s: 1 }[a[3][0].toLowerCase()],
      ),
      last = result.at(-1);
    if (last && /^[\s,]*(and\s*)?$/i.test(s.slice(end, a.index))) {
      last.time += time;
      last.label += s.slice(end, a.index) + a[0];
    } else result.push({ time, label: a[0] });
    end = a.index + a[0].length;
  }
  return result;
}
