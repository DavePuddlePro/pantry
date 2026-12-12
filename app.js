/* Pantry — recipes from what you have, inside a weekly budget.
   Data lives on this phone (localStorage). Recipes come from Spoonacular. */
{
'use strict';

/* ---------- tiny helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const money = n => '$' + (Math.round((+n || 0) * 100) / 100).toFixed(2);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
function localDate(d = new Date()) { const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
function parseLocal(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function weekStart(d = new Date()) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - x.getDay()); return x; }
function fmtQty(n) {
  if (n == null || isNaN(n)) return '';
  const r = Math.round(n * 100) / 100;
  if (Math.abs(r - Math.round(r)) < 0.02) return String(Math.round(r));
  const fr = [[.25,'¼'],[.33,'⅓'],[.5,'½'],[.67,'⅔'],[.75,'¾']];
  const w = Math.floor(r), f = r - w;
  for (const [v, s] of fr) if (Math.abs(f - v) < 0.04) return (w ? w : '') + s;
  return String(r);
}
const safeImg = u => (typeof u === 'string' && /^https:\/\//.test(u)) ? u : '';

const I = {
  home: '<path d="M3 11 12 4l9 7v9H3z"/>',
  pantry: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 10h16M9 6.5h2M9 14h2"/>',
  cart: '<path d="M5 7h14l-1.5 12h-11z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 12 5a5.5 5.5 0 0 0-10 3.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
  swap: '<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  pot: '<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M8 7c0-1 1-1.5 1-2.5M12 7c0-1 1-1.5 1-2.5M16 7c0-1 1-1.5 1-2.5"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M16 13h2M3 10h18M7 6V4h10v2"/>'
};
const ic = (n, label) => `<svg viewBox="0 0 24 24" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${I[n]}</svg>`;

/* ---------- storage ---------- */
const KEY = 'pantry-app.v1';
const COMMON = ['Apples','Avocado','Bacon','Bananas','Basil','Bell pepper','Black beans','Bread','Broccoli','Brown sugar','Butter','Carrots','Celery','Cheddar cheese','Chicken breast','Chicken broth','Chicken thighs','Chickpeas','Cilantro','Corn','Cream cheese','Cucumber','Diced tomatoes','Eggs','Frozen peas','Garlic','Ginger','Green beans','Green onions','Ground beef','Ground turkey','Heavy cream','Honey','Jalapeño','Ketchup','Lemon','Lettuce','Lime','Mayonnaise','Milk','Mozzarella','Mushrooms','Mustard','Oats','Onion','Parmesan','Pasta','Peanut butter','Potatoes','Rice','Salsa','Sausage','Shredded cheese','Sour cream','Soy sauce','Spinach','Sweet potatoes','Tomato sauce','Tomatoes','Tortillas','Tuna','Yogurt','Zucchini'];
const DEFAULTS = () => ({
  v: 1,
  apiKey: '',
  pantry: [],
  staples: ['salt', 'pepper', 'oil', 'flour', 'sugar', 'water'],
  noMatch: {},
  list: [],
  budget: { weekly: 40, spends: [], useMyPrices: true },
  prices: [],
  saved: { folders: [{ id: 'fav', name: 'Favorites', ids: [] }], recipes: {} },
  ratings: {},
  mine: [],
  recipes: {},
  results: null,
  plan: null,
  prefs: { mode: 'week', days: 7, meals: ['dinner'], servings: 4, maxTime: 45, veg: true, avoid: '', query: '' },
  hidden: {},
  dislikes: { ingredients: [], cuisines: [], simple: false },
  lastBackup: null,
  quotaLeft: null
});
let S;
function load() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { raw = null; }
  const d = DEFAULTS();
  S = raw && typeof raw === 'object' ? { ...d, ...raw, budget: { ...d.budget, ...(raw.budget || {}) }, prefs: { ...d.prefs, ...(raw.prefs || {}) }, saved: { ...d.saved, ...(raw.saved || {}) }, dislikes: { ...d.dislikes, ...(raw.dislikes || {}) } } : d;
}
let saveWarned = false;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { if (!saveWarned) { saveWarned = true; toast('Could not save on this phone. Make a backup in Settings.'); } }
}

/* ---------- words, units, matching ---------- */
const DESC = new Set('fresh frozen chopped diced minced sliced large small medium boneless skinless raw cooked whole organic canned dried shredded grated unsalted salted extra virgin lean plain ripe finely roughly thinly and or of to taste a the for optional packed softened melted cold warm hot room temperature halved peeled cubed crushed can cans package pkg bag box jar'.split(' '));
const PRODUCT = new Set('broth stock sauce powder juice oil paste extract vinegar seasoning flake flakes soup milk cream butter cheese bread chip chips mix'.split(' '));
const BLOCK = new Set('peanut almond coconut sesame soy sweet sour cream brown powdered condensed evaporated baking green chili hot'.split(' '));
const STAPLE_OK = new Set('kosher sea table black white ground fine coarse vegetable canola olive cooking all purpose granulated cold warm hot spray'.split(' '));
function sing(w) {
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 4 && w.endsWith('oes')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}
function toks(s) {
  return String(s || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-zñé\s-]/g, ' ').replace(/-/g, ' ')
    .split(/\s+/).filter(Boolean).map(sing).filter(w => !DESC.has(w));
}
const normName = s => toks(s).join(' ');
const subset = (a, b) => a.length > 0 && a.every(x => b.includes(x));
function namesMatch(pantryName, ingName) {
  const p = toks(pantryName), g = toks(ingName);
  if (!p.length || !g.length) return false;
  // a product word on one side only (chicken vs chicken broth) is not a match
  for (const w of g) if ((PRODUCT.has(w) || BLOCK.has(w)) && !p.includes(w)) return false;
  for (const w of p) if ((PRODUCT.has(w) || BLOCK.has(w)) && !g.includes(w)) return false;
  return subset(p, g) || subset(g, p);
}
function isStaple(ingName) {
  const g = toks(ingName);
  if (!g.length) return false;
  return S.staples.some(st => { const t = toks(st); return t.length && subset(t, g) && g.every(w => t.includes(w) || STAPLE_OK.has(w)); });
}
function findPantry(ingName) {
  if (S.noMatch[normName(ingName)]) return null;
  return S.pantry.find(p => namesMatch(p.name, ingName)) || null;
}

const UNITS = {};
const defU = (group, f, ...names) => names.forEach(n => UNITS[n] = { group, f, key: names[0] });
defU('mass', 1, 'g', 'gram', 'grams', 'gr');
defU('mass', 1000, 'kg', 'kilogram', 'kilograms');
defU('mass', 28.35, 'oz', 'ounce', 'ounces');
defU('mass', 453.6, 'lb', 'lbs', 'pound', 'pounds');
defU('vol', 1, 'ml', 'milliliter', 'milliliters');
defU('vol', 1000, 'l', 'liter', 'liters', 'litre');
defU('vol', 4.93, 'tsp', 'teaspoon', 'teaspoons', 't');
defU('vol', 14.79, 'tbsp', 'tablespoon', 'tablespoons', 'tbs', 'tb');
defU('vol', 236.6, 'cup', 'cups', 'c');
defU('vol', 29.57, 'fl oz', 'fluid ounce', 'fluid ounces');
defU('vol', 473, 'pint', 'pints', 'pt');
defU('vol', 946, 'qt', 'quart', 'quarts');
defU('vol', 3785, 'gal', 'gallon', 'gallons');
defU('count', 1, '', 'piece', 'pieces', 'serving', 'servings', 'whole', 'large', 'medium', 'small', 'clove', 'cloves', 'head', 'heads', 'stalk', 'stalks', 'slice', 'slices', 'bunch', 'bunches', 'handful');
defU('count', 12, 'dozen');
defU('can', 1, 'can', 'cans');
defU('pkg', 1, 'pkg', 'package', 'packages', 'bag', 'bags', 'box', 'boxes', 'jar', 'jars', 'bottle', 'bottles');
function unitInfo(u) { const k = String(u || '').toLowerCase().trim().replace(/\.$/, ''); return UNITS[k] || UNITS[k.replace(/s$/, '')] || null; }
function convert(amount, from, to) {
  const a = unitInfo(from), b = unitInfo(to);
  if (!a || !b || a.group !== b.group) return null;
  return amount * a.f / b.f;
}
const PANTRY_UNITS = ['', 'lb', 'oz', 'g', 'kg', 'cup', 'tbsp', 'tsp', 'gal', 'qt', 'ml', 'l', 'can', 'pkg', 'dozen'];
const unitLabel = u => u === '' ? 'count' : u;

function parseLine(line) {
  const m = String(line).trim().match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d*\.?\d+)?\s*(.*)$/);
  let amount = null, rest = line.trim();
  if (m && m[1]) {
    const s = m[1].trim();
    if (/\s/.test(s)) { const [w, f] = s.split(/\s+/); const [a, b] = f.split('/'); amount = +w + a / b; }
    else if (s.includes('/')) { const [a, b] = s.split('/'); amount = a / b; }
    else amount = +s;
    rest = m[2];
  }
  let unit = '';
  const w = rest.split(/\s+/);
  const two = (w[0] + ' ' + (w[1] || '')).toLowerCase();
  if (UNITS[two] && w[1]) { unit = UNITS[two].key; w.splice(0, 2); }
  else if (w[0] && UNITS[w[0].toLowerCase().replace(/\.$/, '')] && UNITS[w[0].toLowerCase().replace(/\.$/, '')].key !== '') { unit = UNITS[w[0].toLowerCase().replace(/\.$/, '')].key; w.shift(); }
  const name = w.join(' ').replace(/^of\s+/i, '').trim();
  return { name: name || rest, amount, unit, aisle: '', original: line.trim() };
}

const NOT_VEG = new Set('garlic onion shallot scallion green-onion ginger lemon lime orange apple banana berry strawberry blueberry raspberry grape cilantro parsley basil mint thyme rosemary oregano dill sage chive pineapple mango peach pear cherry raisin date fig coconut potato'.split(' '));
const VEG = ['broccoli','carrot','spinach','bell pepper','zucchini','squash','pea','corn','green bean','cauliflower','cabbage','kale','lettuce','tomato','cucumber','mushroom','asparagus','celery','eggplant','brussels','beet','radish','chard','bok choy','edamame','artichoke','okra','leek','sweet potato','salad','greens','arugula','jalapeno','poblano'];
function isVeg(ing) {
  const n = normName(ing.name);
  if (!n) return false;
  if (n.includes('green onion')) return false;
  if (VEG.some(v => n.includes(v))) return true;
  const t = n.split(' ');
  if (/produce/i.test(ing.aisle || '') && !t.some(w => NOT_VEG.has(w))) return true;
  return false;
}

/* ---------- budget & prices ---------- */
function spentThisWeek() {
  const ws = weekStart();
  return S.budget.spends.filter(s => parseLocal(s.date) >= ws).reduce((a, s) => a + (+s.amount || 0), 0);
}
const listPlanned = () => S.list.filter(i => !i.extra && !i.checked).reduce((a, i) => a + (+i.price || 0), 0);
const remaining = () => S.budget.weekly - spentThisWeek();
const available = () => remaining() - listPlanned();
function myPrice(name) {
  if (!S.budget.useMyPrices) return null;
  return S.prices.find(p => namesMatch(p.name, name)) || null;
}
function ingPrice(ing, r, scale) {
  const mine = myPrice(ing.name);
  if (mine) return { price: +mine.price, est: false };
  const pm = r.priceMap && r.priceMap[normName(ing.name)];
  if (pm != null) return { price: Math.max(0.25, pm / 100 * scale), est: true };
  const total = (r.pricePerServing || 150) * (r.servings || 4) / 100;
  const each = total / Math.max(1, r.ingredients.length);
  return { price: Math.max(0.25, each * scale), est: true };
}

/* ---------- evaluate a recipe against the pantry ---------- */
function evalRecipe(r, servings = S.prefs.servings) {
  const scale = (servings || 4) / (r.servings || 4);
  const have = [], need = [], staple = [];
  for (const ing of r.ingredients) {
    if (isStaple(ing.name) && !S.noMatch[normName(ing.name)]) { staple.push(ing); continue; }
    const item = findPantry(ing.name);
    if (item) have.push({ ing, item });
    else { const p = ingPrice(ing, r, scale); need.push({ ing, ...p }); }
  }
  const needCost = need.reduce((a, n) => a + n.price, 0);
  return { r, scale, have, need, staple, needCost, est: need.some(n => n.est), veg: r.ingredients.some(isVeg) };
}

/* ---------- Spoonacular ---------- */
const API = 'https://api.spoonacular.com';
class ApiError extends Error {}
async function api(path, params) {
  if (!S.apiKey) throw new ApiError('Add your Spoonacular key in Settings first.');
  if (!navigator.onLine) throw new ApiError('You’re offline. Finding new recipes needs internet; your pantry, list and saved recipes still work.');
  const u = new URL(API + path);
  for (const [k, v] of Object.entries(params || {})) if (v !== '' && v != null) u.searchParams.set(k, v);
  u.searchParams.set('apiKey', S.apiKey);
  let res;
  try { res = await fetch(u.toString()); }
  catch (e) { throw new ApiError('Couldn’t reach Spoonacular. Check your connection and try again.'); }
  const left = res.headers.get('x-api-quota-left');
  if (left != null) { S.quotaLeft = { left: +left, at: Date.now() }; save(); }
  if (res.status === 401) throw new ApiError('Spoonacular didn’t accept the key. Check it in Settings.');
  if (res.status === 402) throw new ApiError('Today’s free recipe searches are used up. They reset at 5 pm (midnight UTC). Saved recipes still work.');
  if (res.status === 429) throw new ApiError('Too many requests at once. Wait a few seconds and try again.');
  if (!res.ok) throw new ApiError('Spoonacular had a problem (' + res.status + '). Try again in a minute.');
  return res.json();
}
function normalize(r) {
  const src = r.extendedIngredients && r.extendedIngredients.length ? r.extendedIngredients : [...(r.usedIngredients || []), ...(r.missedIngredients || [])];
  const seen = new Set(), ingredients = [];
  for (const i of src) {
    const name = i.nameClean || i.name || '';
    const k = normName(name);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    ingredients.push({ name, amount: +i.amount || null, unit: i.unitShort || i.unit || '', aisle: i.aisle || '', original: i.original || '' });
  }
  let steps = [];
  for (const sec of r.analyzedInstructions || []) for (const s of sec.steps || []) if (s.step) steps.push(String(s.step).trim());
  if (!steps.length && r.instructions) {
    const txt = new DOMParser().parseFromString(String(r.instructions), 'text/html').body.textContent || '';
    steps = txt.split(/(?<=\.)\s+(?=[A-Z])/).map(s => s.trim()).filter(Boolean);
  }
  return {
    id: 'sp' + r.id, spId: r.id, title: String(r.title || 'Recipe'), image: safeImg(r.image),
    time: +r.readyInMinutes || null, servings: +r.servings || 4,
    sourceUrl: safeImg(r.sourceUrl) || ('https://spoonacular.com/recipes/' + encodeURIComponent(String(r.title || '').toLowerCase().replace(/\s+/g, '-')) + '-' + r.id),
    sourceName: String(r.sourceName || r.creditsText || 'Spoonacular'),
    pricePerServing: +r.pricePerServing || null, dishTypes: r.dishTypes || [], ingredients, steps, at: Date.now(),
    likes: r.aggregateLikes != null ? +r.aggregateLikes : null, score: r.spoonacularScore != null ? +r.spoonacularScore : null,
    cuisines: Array.isArray(r.cuisines) ? r.cuisines.map(String) : []
  };
}
const MEAL_TYPE = { breakfast: 'breakfast', lunch: 'main course', dinner: 'main course' };
async function searchRecipes(meal, number, offset = 0) {
  const p = S.prefs;
  const pantryNames = S.pantry.slice(0, 30).map(i => i.name).join(',');
  const params = sort => ({
    query: p.query || '', offset: offset || '', includeIngredients: pantryNames, type: MEAL_TYPE[meal], maxReadyTime: p.maxTime || '',
    excludeIngredients: [p.avoid, ...S.dislikes.ingredients].filter(Boolean).join(','), excludeCuisine: S.dislikes.cuisines.join(','), sort,
    ignorePantry: 'true', fillIngredients: 'true', addRecipeInformation: 'true', addRecipeInstructions: 'true',
    instructionsRequired: 'true', number
  });
  // Well-liked recipes first; if that finds too few, fall back to "fewest missing ingredients".
  let data = await api('/recipes/complexSearch', params('popularity'));
  if (pantryNames && (data.results || []).length < Math.min(8, number)) {
    const more = await api('/recipes/complexSearch', params('min-missing-ingredients'));
    const ids = new Set((data.results || []).map(r => r.id));
    data = { results: [...(data.results || []), ...(more.results || []).filter(r => !ids.has(r.id))] };
  }
  const out = (data.results || []).map(normalize).filter(r => r.ingredients.length);
  out.forEach(cacheRecipe);
  return out;
}
async function loadPriceBreakdown(r) {
  if (!r.spId || r.priceMap || !S.apiKey || !navigator.onLine) return false;
  const d = await api('/recipes/' + r.spId + '/priceBreakdownWidget.json');
  const pm = {};
  for (const i of d.ingredients || []) {
    const k = normName(i.name);
    if (k) pm[k] = (pm[k] || 0) + (+i.price || 0);
    if (k && !r.ingredients.some(x => normName(x.name) === k)) {
      const us = i.amount && i.amount.us;
      r.ingredients.push({ name: i.name, amount: us ? +us.value : null, unit: us ? us.unit : '', aisle: '', original: '' });
    }
  }
  r.priceMap = pm;
  cacheRecipe(r);
  save();
  return true;
}

/* ---------- recipe store ---------- */
function cacheRecipe(r) {
  S.recipes[r.id] = r;
  const ids = Object.keys(S.recipes);
  if (ids.length > 150) {
    const keep = new Set([...(S.results ? S.results.ids : []), ...planIds(), ...Object.keys(S.saved.recipes)]);
    ids.sort((a, b) => (S.recipes[a].at || 0) - (S.recipes[b].at || 0));
    for (const id of ids) { if (Object.keys(S.recipes).length <= 120) break; if (!keep.has(id)) delete S.recipes[id]; }
  }
}
const getRecipe = id => S.saved.recipes[id] || S.mine.find(m => m.id === id) || S.recipes[id] || SAMPLES.find(s => s.id === id) || null;
const planIds = () => S.plan ? S.plan.days.flatMap(d => d.meals.map(m => m.id)) : [];
const isSaved = id => S.saved.folders.some(f => f.ids.includes(id));

/* ---------- sample recipes (no key yet) ---------- */
const SAMPLES = [
  { id: 's1', sample: true, title: 'Chicken fried rice', time: 20, servings: 2, pricePerServing: 210, image: '', sourceName: 'Sample', sourceUrl: '',
    ingredients: [['2 cup rice'],['1 lb chicken breast'],['2 eggs'],['1 cup frozen peas'],['1 carrot'],['3 green onions'],['2 tbsp soy sauce'],['1 tbsp sesame oil'],['2 cloves garlic']].map(a => parseLine(a[0])),
    steps: ['Cook the rice and let it cool, or use leftover rice.','Dice the chicken and cook it in a hot pan with a little oil until done. Set aside.','Scramble the eggs in the same pan and set aside.','Stir-fry the carrot, peas and garlic for 3 minutes.','Add the rice, chicken, eggs, soy sauce and sesame oil. Toss until hot.','Top with sliced green onions.'] },
  { id: 's2', sample: true, title: 'Creamy garlic pasta', time: 25, servings: 2, pricePerServing: 190, image: '', sourceName: 'Sample', sourceUrl: '',
    ingredients: ['8 oz pasta','4 cloves garlic','2 tbsp butter','1 cup heavy cream','1/2 cup parmesan','1 cup spinach','salt','pepper'].map(parseLine),
    steps: ['Boil the pasta in salted water until tender. Save a cup of the water.','Melt the butter and cook the garlic for 1 minute.','Add the cream and simmer for 3 minutes.','Stir in the parmesan and spinach until the spinach wilts.','Toss with the pasta, adding pasta water if it’s thick. Season with salt and pepper.'] },
  { id: 's3', sample: true, title: 'Black bean tacos', time: 20, servings: 4, pricePerServing: 160, image: '', sourceName: 'Sample', sourceUrl: '',
    ingredients: ['2 can black beans','8 tortillas','1 onion','1 bell pepper','1 cup shredded cheese','1/2 cup sour cream','1 tsp cumin','1 cup salsa'].map(parseLine),
    steps: ['Cook the onion and bell pepper until soft.','Add the drained beans and cumin; mash a little and heat through.','Warm the tortillas.','Fill with beans, cheese, salsa and sour cream.'] },
  { id: 's4', sample: true, title: 'Veggie omelet', time: 15, servings: 2, pricePerServing: 140, image: '', sourceName: 'Sample', sourceUrl: '', dishTypes: ['breakfast'],
    ingredients: ['4 eggs','1/2 cup milk','1/2 bell pepper','1 cup spinach','1/2 cup shredded cheese','1 tbsp butter','salt'].map(parseLine),
    steps: ['Whisk the eggs and milk with a pinch of salt.','Cook the pepper in butter for 2 minutes, then add the spinach.','Pour in the eggs and cook gently until almost set.','Add the cheese, fold and serve.'] }
];

/* ---------- what you like ---------- */
function allowed(r) {
  if (!r || S.hidden[r.id] || (S.ratings[r.id] || 3) <= 2) return false;
  if (S.dislikes.cuisines.length && (r.cuisines || []).some(c => S.dislikes.cuisines.includes(c))) return false;
  if (S.dislikes.ingredients.length && r.ingredients.some(i => S.dislikes.ingredients.some(d => namesMatch(d, i.name)))) return false;
  return true;
}
// Higher is better: well-liked recipes, things you already have, few items to buy, your own ratings.
function rankScore(e) {
  const r = e.r;
  const quality = r.likes != null ? Math.log10(r.likes + 1) : 1.5;
  const haveRatio = (e.have.length + e.staple.length) / Math.max(1, r.ingredients.length);
  let sc = quality + 1.5 * haveRatio - 0.5 * e.need.length - 0.08 * e.needCost + ((S.ratings[r.id] || 3) - 3) * 0.8;
  if (S.dislikes.simple) sc -= Math.max(0, r.ingredients.length - 10) * 0.15 + Math.max(0, r.steps.length - 7) * 0.2;
  return sc;
}
const byRank = (a, b) => rankScore(b) - rankScore(a);
function keyIngredients(r) {
  const order = a => /meat|seafood|fish/i.test(a || '') ? 0 : /produce/i.test(a || '') ? 1 : /cheese|dairy/i.test(a || '') ? 2 : 3;
  const skip = i => isStaple(i.name) || /spice|seasoning|oil, vinegar|baking|condiment/i.test(i.aisle || '') || toks(i.name).some(w => ['garlic', 'onion', 'salt', 'pepper', 'water', 'butter', 'sugar', 'flour', 'egg'].includes(w));
  const seen = new Set(), out = [];
  for (const i of r.ingredients.filter(i => !skip(i)).sort((a, b) => order(a.aisle) - order(b.aisle))) {
    const k = normName(i.name);
    if (!k || seen.has(k) || S.dislikes.ingredients.some(d => normName(d) === k)) continue;
    seen.add(k); out.push(k);
    if (out.length >= 4) break;
  }
  return out;
}
let lastHide = null;
function hideRecipe(id) {
  S.hidden[id] = Date.now();
  const changed = [];
  if (S.plan) for (const d of S.plan.days) d.meals.forEach((m, i) => { if (m.id === id) changed.push({ day: d.day, i, meal: m.meal }); });
  for (const c of changed) {
    const d = S.plan.days.find(x => x.day === c.day), slot = d.meals[c.i];
    const used = new Set(planIds());
    const room = available() - planCost() + evalRecipe(getRecipe(id)).needCost;
    const next = (S.plan.pool[slot.meal] || []).map(getRecipe).filter(r => r && allowed(r) && !used.has(r.id)).map(r => evalRecipe(r))
      .filter(e => (!S.prefs.veg || e.veg) && e.needCost <= room + 0.001).sort(byRank)[0];
    c.newId = next ? next.r.id : null;
    if (next) slot.id = next.r.id;
  }
  // No replacement fits: take the meal out of the plan (last ones first so positions stay right).
  for (const c of changed.slice().reverse()) if (!c.newId) { const d = S.plan.days.find(x => x.day === c.day); d.meals.splice(c.i, 1); }
  lastHide = { id, changed };
  save();
}
function undoHide() {
  if (!lastHide) return;
  delete S.hidden[lastHide.id];
  for (const c of lastHide.changed) {
    const d = S.plan && S.plan.days.find(x => x.day === c.day);
    if (!d) continue;
    if (c.newId) { if (d.meals[c.i]) d.meals[c.i].id = lastHide.id; }
    else d.meals.splice(c.i, 0, { meal: c.meal, id: lastHide.id });
  }
  lastHide = null;
  save();
}
function nfuSheet(id) {
  const r = getRecipe(id);
  const ings = keyIngredients(r), cuis = (r.cuisines || []).filter(c => !S.dislikes.cuisines.includes(c)).slice(0, 2);
  const swapped = lastHide && lastHide.changed.length ? (lastHide.changed.some(c => c.newId) ? ' It was swapped out of your plan.' : ' Nothing else from this search fit, so it was taken out of your plan.') : '';
  const chip = (name, val, label) => `<label class="toggle chk"><input type="checkbox" class="sr" name="${name}" value="${esc(val)}">${label}</label>`;
  openSheet(`<form class="stack" data-f="nfu" data-id="${esc(id)}">
    <h2 style="font-size:20px">Hidden. Why not?</h2>
    <p class="small muted" style="margin:0">“${esc(r.title)}” won’t be suggested again.${swapped} Tap any reasons and the app will avoid them too. Optional.</p>
    <div class="wrap">
      ${ings.map(k => chip('i', k, `Don’t like ${esc(k)}`)).join('')}
      ${cuis.map(c => chip('c', c, `Don’t want ${esc(c)} food`)).join('')}
      ${S.dislikes.simple ? '' : chip('simple', '1', 'Too complicated')}
    </div>
    <button class="btn accent big block" type="submit">Done</button>
    <button class="btn light block" type="button" data-a="nfu-undo" data-id="${esc(id)}">Undo</button>
  </form>`);
}

/* ---------- planning ---------- */
function rankAndFit(cands, count, budget, taken = new Set()) {
  const ev = cands.filter(r => !taken.has(r.id) && allowed(r)).map(r => evalRecipe(r))
    .filter(e => !S.prefs.veg || e.veg);
  ev.sort(byRank);
  const picked = [], buying = new Map();
  for (const i of S.list) if (!i.checked && !i.extra) buying.set(normName(i.name), 0);
  for (const e of ev) {
    if (picked.length >= count) break;
    let add = 0;
    for (const n of e.need) { const k = normName(n.ing.name); if (!buying.has(k)) add += n.price; }
    const total = [...buying.values()].reduce((a, v) => a + v, 0);
    if (total + add > budget + 0.001) continue;
    for (const n of e.need) { const k = normName(n.ing.name); if (!buying.has(k)) buying.set(k, n.price); }
    picked.push(e);
  }
  return { picked, cost: [...buying.values()].reduce((a, v) => a + v, 0), pool: ev };
}
function planCost() {
  if (!S.plan) return 0;
  const buying = new Map();
  for (const i of S.list) if (!i.checked && !i.extra) buying.set(normName(i.name), 0);
  for (const id of planIds()) { const r = getRecipe(id); if (!r) continue; for (const n of evalRecipe(r).need) { const k = normName(n.ing.name); if (!buying.has(k)) buying.set(k, n.price); } }
  return [...buying.values()].reduce((a, v) => a + v, 0);
}

/* ---------- shopping list ---------- */
function addNeedsToList(r) {
  const e = evalRecipe(r);
  let added = 0;
  for (const n of e.need) {
    const k = normName(n.ing.name);
    const qty = n.ing.amount ? n.ing.amount * e.scale : null;
    const ex = S.list.find(i => !i.checked && !i.extra && normName(i.name) === k);
    if (ex) {
      if (!ex.recipes.includes(r.title)) { ex.recipes.push(r.title); ex.price = Math.max(+ex.price, n.price); }
      if (qty != null) { const c = ex.qty != null ? convert(qty, n.ing.unit, ex.unit) : null; if (c != null) ex.qty += c; }
      continue;
    }
    S.list.push({ id: uid(), name: n.ing.name, qty, unit: unitInfo(n.ing.unit) ? n.ing.unit : '', price: Math.round(n.price * 100) / 100, est: n.est, recipes: [r.title], aisle: n.ing.aisle || '', checked: false, extra: false });
    added++;
  }
  save();
  return added;
}
function guessLoc(name, aisle) {
  const a = String(aisle || '').toLowerCase(), n = normName(name);
  if (a.includes('frozen') || n.includes('frozen')) return 'freezer';
  if (/produce|dairy|meat|cheese|egg|refrigerat|seafood|bakery/.test(a) || !/peanut|almond/.test(n) && /milk|cheese|egg|chicken|beef|pork|turkey|cream|yogurt|butter|lettuce|spinach|tortilla/.test(n)) return 'fridge';
  return 'shelf';
}
function addToPantry(name, qty, unit, loc) {
  name = String(name || '').trim();
  if (!name) return;
  const k = normName(name);
  delete S.noMatch[k];
  const ex = S.pantry.find(p => normName(p.name) === k);
  if (ex) {
    if (qty != null && ex.qty != null) { const c = convert(qty, unit, ex.unit); if (c != null) { ex.qty = Math.round((ex.qty + c) * 100) / 100; return; } }
    if (ex.qty == null && qty != null) { ex.qty = qty; ex.unit = unit; }
    return;
  }
  S.pantry.push({ id: uid(), name: name.charAt(0).toUpperCase() + name.slice(1), qty: qty != null && !isNaN(qty) ? Math.round(qty * 100) / 100 : null, unit: unit || '', loc: loc || guessLoc(name) });
}

/* ---------- UI shell ---------- */
const app = $('#app'), layer = $('#layer'), nav = $('#nav');
let toastT;
function toast(msg) {
  clearTimeout(toastT);
  let t = $('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg;
  toastT = setTimeout(() => t.remove(), 3200);
}
function openSheet(html) {
  layer.innerHTML = `<div class="sheet-wrap" data-a="close-sheet-bg"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
  const f = layer.querySelector('input:not([type=checkbox]),select,button');
  if (f) setTimeout(() => f.focus({ preventScroll: true }), 30);
}
const closeSheet = () => { layer.innerHTML = ''; };
function go(hash) { if (location.hash === '#' + hash) render(); else location.hash = hash; }
function renderNav(view) {
  const tab = { home: 'home', find: 'home', results: 'home', plan: 'home', budget: 'home', settings: 'home', pantry: 'pantry', list: 'list', saved: 'saved', recipe: '', cook: '', myrecipe: 'saved' }[view] ?? '';
  const n = S.list.filter(i => !i.checked).length;
  const items = [['home', 'home', 'Home'], ['pantry', 'pantry', 'Pantry'], ['list', 'cart', 'List'], ['saved', 'heart', 'Saved']];
  nav.hidden = view === 'cook' || view === 'recipe';
  nav.innerHTML = items.map(([h, i, l]) => `<a href="#${h}" class="${tab === h ? 'on' : ''}" ${tab === h ? 'aria-current="page"' : `aria-label="${l}"`}>${ic(i)}${tab === h ? l : ''}${h === 'list' && n ? `<span class="badge" aria-label="${n} to buy">${n}</span>` : ''}</a>`).join('');
}
const thumb = (r, size) => `<div class="thumb" style="width:${size}px;height:${size}px">${r.image ? `<img src="${esc(r.image)}" alt="" loading="lazy">` : ic('pot')}</div>`;
function recipeCard(e, dismiss) {
  const r = e.r;
  const card = recipeCardLink(e, dismiss);
  return dismiss && !r.id.startsWith('m') ? `<div style="position:relative">${card}<button class="nfu" data-a="nfu" data-id="${esc(r.id)}" aria-label="Not for us: ${esc(r.title)}">${ic('x')}</button></div>` : card;
}
function recipeCardLink(e, dismiss) {
  const r = e.r;
  return `<a class="rcard" href="#recipe-${esc(r.id)}" ${dismiss ? 'style="padding-right:46px"' : ''}>${thumb(r, 84)}<div class="stack" style="gap:6px;flex:1">
    <div class="t">${esc(r.title)}</div>
    <div class="xs muted">${r.time ? esc(r.time) + ' min · ' : ''}${S.prefs.servings} servings${r.sample ? ' · sample' : ''}</div>
    <div class="wrap" style="gap:6px">${e.need.length === 0 ? '<span class="tag have">Have everything</span>' : `<span class="tag have">Have ${e.have.length + e.staple.length} of ${e.r.ingredients.length}</span><span class="tag need">Buy ${e.need.length} · ${money(e.needCost)}${e.est ? '*' : ''}</span>`}</div>
  </div></a>`;
}
function budgetCard(dark) {
  const w = S.budget.weekly, sp = spentThisWeek(), pl = listPlanned(), left = w - sp;
  const a = clamp(sp / w * 100, 0, 100), b = clamp(pl / w * 100, 0, 100 - a);
  return `<a href="#budget" class="${dark ? 'dark' : 'card'}" style="display:block;text-decoration:none;color:inherit">
    <div class="between"><span class="small muted">Weekly budget · ${money(w)}</span><span style="font-weight:700">${money(left)} left</span></div>
    <div class="bar" style="margin:10px 0 8px"><i class="spent" style="width:${a}%"></i><i style="width:${b}%"></i></div>
    <div class="xs muted">${money(sp)} spent${pl ? ` · ${money(pl)} on your list` : ''}</div></a>`;
}

/* ---------- views ---------- */
const V = {};
V.home = () => {
  const h = new Date().getHours();
  const hi = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  let planHtml = '';
  if (S.plan && planIds().length) {
    const rows = S.plan.days.slice(0, 7).flatMap(d => d.meals.map(m => ({ d, m, r: getRecipe(m.id) }))).filter(x => x.r);
    planHtml = `<section class="stack"><div class="between"><h2>Your plan</h2><a class="link" href="#plan">Open</a></div>
      ${rows.slice(0, 3).map(x => `<a class="rcard" href="#recipe-${esc(x.r.id)}">${thumb(x.r, 56)}<div style="flex:1"><div class="xs muted">${esc(S.plan.days.length > 1 ? 'Day ' + x.d.day + ' · ' : '')}${esc(cap(x.m.meal))}</div><div class="t" style="font-size:14px">${esc(x.r.title)}</div></div></a>`).join('')}
      ${rows.length > 3 ? `<a class="link" href="#plan">+ ${rows.length - 3} more</a>` : ''}</section>`;
  }
  let matches = '';
  const res = S.results ? S.results.ids.map(getRecipe).filter(Boolean) : [];
  if (res.length) {
    const ev = res.filter(allowed).map(r => evalRecipe(r)).filter(e => (!S.prefs.veg || e.veg) && e.needCost <= Math.max(0, available()) + 0.001).sort(byRank).slice(0, 3);
    if (ev.length) matches = `<section class="stack"><div class="between"><h2>From your last search</h2><a class="link" href="#results">See all</a></div>${ev.map(e => recipeCard(e, true)).join('')}</section>`;
  }
  const mine = S.mine.map(r => evalRecipe(r)).filter(e => e.need.length <= 2).sort((a, b) => a.need.length - b.need.length).slice(0, 3);
  const mineHtml = mine.length ? `<section class="stack"><h2>From your own recipes</h2>${mine.map(recipeCard).join('')}</section>` : '';
  const setup = !S.apiKey ? `<div class="card stack" style="gap:8px"><h3>Finish setup</h3><p class="small muted" style="margin:0">Add a free Spoonacular key so the app can find recipes. Until then you’ll see 4 sample recipes.</p><a class="btn light" href="#settings">Add key in Settings</a></div>` : '';
  const pantryHint = !S.pantry.length ? `<div class="card stack" style="gap:8px"><h3>Start with your pantry</h3><p class="small muted" style="margin:0">Add what’s in your fridge, freezer and cupboards. Recipes are matched to it.</p><a class="btn light" href="#pantry">Add pantry items</a></div>` : '';
  return `<div class="stack-lg">
    <div class="between"><div><div class="small muted">${hi}</div><h1>What’s for<br>dinner tonight?</h1></div>
      <a class="icon-btn" href="#settings">${ic('gear', 'Settings')}</a></div>
    ${budgetCard(false)}
    <a class="btn accent big block" href="#find">${ic('search')}Find recipes</a>
    ${setup}${pantryHint}${planHtml}${matches}${mineHtml}
  </div>`;
};
const cap = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);

V.find = () => {
  const p = S.prefs;
  const pr = (k, v) => `aria-pressed="${p[k] === v}"`;
  return `<form class="stack-lg" data-f="find">
    <div class="row"><a class="icon-btn" href="#home">${ic('back', 'Back')}</a><h1 style="font-size:24px">Find recipes</h1></div>
    <section class="stack"><h2>What are you planning?</h2>
      <div class="seg" role="group" aria-label="Plan"><button type="button" data-a="pref" data-k="mode" data-v="one" ${pr('mode', 'one')}>Just one meal</button><button type="button" data-a="pref" data-k="mode" data-v="week" ${pr('mode', 'week')}>A week of meals</button></div>
      ${p.mode === 'week' ? `<div class="between"><span class="small" style="font-weight:600">How many days?</span><div class="row" style="gap:6px">${[3, 5, 7].map(d => `<button type="button" class="toggle" data-a="pref" data-k="days" data-v="${d}" ${pr('days', d)} style="min-width:52px">${d}</button>`).join('')}</div></div>` : ''}
    </section>
    <label class="field">What sounds good? (optional)<input type="text" id="query" value="${esc(p.query)}" placeholder="e.g. tacos, soup, pasta" autocomplete="off"></label>
    <section class="stack"><h2>Which meals?</h2>
      <div class="wrap">${['breakfast', 'lunch', 'dinner'].map(m => `<button type="button" class="toggle" data-a="meal" data-v="${m}" aria-pressed="${p.meals.includes(m)}">${cap(m)}</button>`).join('')}</div>
    </section>
    <section class="between"><div><h2>Servings</h2><div class="xs muted">4 gives you leftovers for two</div></div>
      <div class="row"><button type="button" class="icon-btn" data-a="serv" data-v="-1" aria-label="Fewer servings">−</button><strong style="font-size:22px;min-width:28px;text-align:center">${p.servings}</strong><button type="button" class="icon-btn" data-a="serv" data-v="1" aria-label="More servings">+</button></div>
    </section>
    <section class="stack"><h2>Time to cook</h2>
      <div class="wrap">${[[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hour'], [0, 'Any']].map(([v, l]) => `<button type="button" class="toggle" data-a="pref" data-k="maxTime" data-v="${v}" ${pr('maxTime', v)}>${l}</button>`).join('')}</div>
    </section>
    <label class="card between" style="cursor:pointer"><span><strong style="font-size:15px">Must include a vegetable</strong><br><span class="xs muted">Onion and garlic don’t count</span></span><input type="checkbox" id="veg" ${p.veg ? 'checked' : ''}></label>
    <label class="field">Leave out (optional)<input type="text" id="avoid" value="${esc(p.avoid)}" placeholder="e.g. mushrooms, olives" autocomplete="off"></label>
    <div class="card small muted">Budget for this: <strong style="color:var(--ink)">${money(Math.max(0, available()))}</strong> (what’s left this week, minus what’s already on your list).</div>
    <button class="btn accent big block" type="submit">${ic('search')}${p.mode === 'week' ? 'Make my plan' : 'Show 5 recipes'}</button>
    ${!S.apiKey ? '<p class="xs muted" style="margin:0;text-align:center">No Spoonacular key yet, so this uses sample recipes.</p>' : ''}
  </form>`;
};

let busy = false;
async function runFind() {
  const p = S.prefs;
  p.veg = $('#veg').checked;
  p.avoid = $('#avoid').value.trim();
  p.query = $('#query').value.trim();
  if (!p.meals.length) { toast('Pick at least one meal.'); return; }
  save();
  if (busy) return;
  busy = true;
  app.innerHTML = `<div class="stack-lg" style="padding-top:30vh;text-align:center"><div class="spin"></div><p class="muted">Finding recipes that use what you have…</p></div>`;
  try {
    const groups = {};
    if (!S.apiKey) {
      for (const m of p.meals) groups[m] = SAMPLES.filter(s => !p.query || toks(s.title).some(w => toks(p.query).includes(w))).filter(s => m === 'breakfast' ? (s.dishTypes || []).includes('breakfast') : !(s.dishTypes || []).includes('breakfast'));
    } else {
      const per = p.mode === 'week' ? p.days * 3 + 6 : 20;
      const kinds = [...new Set(p.meals.map(m => MEAL_TYPE[m]))];
      const byType = {};
      for (const t of kinds) {
        const count = p.meals.filter(m => MEAL_TYPE[m] === t).length;
        byType[t] = await searchRecipes(p.meals.find(m => MEAL_TYPE[m] === t), Math.min(40, per * count));
      }
      for (const m of p.meals) groups[m] = byType[MEAL_TYPE[m]];
    }
    const budget = Math.max(0, available());
    if (p.mode === 'one') {
      const all = [...new Map(Object.values(groups).flat().map(r => [r.id, r])).values()];
      S.results = { at: Date.now(), ids: all.map(r => r.id), shown: 5, offset: 20, meals: p.meals.slice(), full: !!S.apiKey && Object.values(groups).some(g => g.length >= 20) };
      save(); busy = false; go('results');
    } else {
      const taken = new Set(), days = [];
      for (let d = 1; d <= p.days; d++) days.push({ day: d, meals: [] });
      let spend = 0, short = 0;
      for (const m of p.meals) {
        const { picked, cost } = rankAndFit(groups[m] || [], p.days, budget - spend, taken);
        picked.forEach((e, i) => { taken.add(e.r.id); days[i].meals.push({ meal: m, id: e.r.id }); });
        spend += cost;
        short += p.days - picked.length;
      }
      days.forEach(d => d.meals.sort((a, b) => ['breakfast', 'lunch', 'dinner'].indexOf(a.meal) - ['breakfast', 'lunch', 'dinner'].indexOf(b.meal)));
      S.plan = { at: Date.now(), days: days.filter(d => d.meals.length), pool: Object.fromEntries(Object.entries(groups).map(([m, rs]) => [m, rs.map(r => r.id)])), short };
      S.results = { at: Date.now(), ids: [...new Set(Object.values(groups).flat().map(r => r.id))] };
      save(); busy = false; go('plan');
    }
  } catch (e) {
    busy = false;
    render();
    toast(e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
    if (!(e instanceof ApiError)) console.error(e);
  }
}

V.results = () => {
  const rs = S.results ? S.results.ids.map(getRecipe).filter(Boolean) : [];
  const budget = Math.max(0, available());
  let ev = rs.filter(allowed).map(r => evalRecipe(r));
  if (S.prefs.veg) ev = ev.filter(e => e.veg);
  ev.sort(byRank);
  const fit = ev.filter(e => e.needCost <= budget + 0.001), over = ev.filter(e => e.needCost > budget + 0.001);
  const shown = Math.max(5, (S.results && S.results.shown) || 5);
  const more = fit.length > shown, canSearch = S.results && S.results.full && S.apiKey;
  return `<div class="stack-lg">
    <div class="row"><a class="icon-btn" href="#home">${ic('back', 'Back')}</a><div><h1 style="font-size:24px">Recipes for you</h1><div class="xs muted">${S.prefs.query ? 'For “' + esc(S.prefs.query) + '” · ' : ''}${fit.length} fit your ${money(budget)} · best matches first</div></div></div>
    ${fit.length ? `<div class="stack">${fit.slice(0, shown).map(e => recipeCard(e, true)).join('')}</div>` : `<div class="empty">Nothing fits the budget left this week. Try fewer restrictions, or raise the budget.</div>`}
    ${more ? `<button class="btn light block" data-a="more-results">Show 5 more</button>` : canSearch ? `<button class="btn light block" data-a="search-more">${ic('search')}Search for 5 more</button>` : ''}
    ${over.length ? `<details><summary class="small" style="cursor:pointer;font-weight:600;padding:8px 0">Over budget (${over.length})</summary><div class="stack" style="margin-top:10px">${over.map(e => recipeCard(e, true)).join('')}</div></details>` : ''}
    <p class="xs muted" style="margin:0">* Prices marked with a star are estimates. Add what you really pay in Budget &amp; prices. Recipes from Spoonacular.</p>
  </div>`;
};

V.plan = () => {
  if (!S.plan) return `<div class="stack-lg"><div class="row"><a class="icon-btn" href="#home">${ic('back', 'Back')}</a><h1 style="font-size:24px">Your plan</h1></div><div class="empty">No plan yet.<br><a class="btn accent" href="#find" style="margin-top:12px">Make a plan</a></div></div>`;
  const cost = planCost(), budget = available();
  return `<div class="stack-lg">
    <div class="row"><a class="icon-btn" href="#home">${ic('back', 'Back')}</a><div><h1 style="font-size:24px">Your ${S.plan.days.length}-day plan</h1><div class="xs muted">${S.prefs.servings} servings each</div></div></div>
    <div class="dark stack" style="gap:8px"><div class="between"><span class="muted small">Still to buy for this plan</span><strong style="font-size:22px">${money(cost)}</strong></div><div class="xs muted">${money(Math.max(0, budget))} available this week${cost > budget + 0.001 ? ' · over budget after changes' : ''}</div></div>
    ${S.plan.short ? `<div class="card small">Only ${planIds().length} meals fit your budget and filters. Swap in others or loosen the filters.</div>` : ''}
    ${S.plan.days.filter(d => d.meals.length).map(d => `<section class="stack" style="gap:8px"><h2>${S.plan.days.length > 1 ? 'Day ' + d.day : 'Your meal'}</h2>
      ${d.meals.map((m, mi) => { const r = getRecipe(m.id); if (!r) return ''; const e = evalRecipe(r); return `<div class="rcard" style="padding:8px">
        <a href="#recipe-${esc(r.id)}" style="display:flex;gap:12px;flex:1;align-items:center;color:inherit;text-decoration:none">${thumb(r, 64)}<div style="flex:1"><div class="xs muted">${esc(cap(m.meal))}${r.time ? ' · ' + esc(r.time) + ' min' : ''}</div><div class="t" style="font-size:14px">${esc(r.title)}</div><div class="xs" style="margin-top:3px">${e.need.length ? `<span style="color:var(--need);font-weight:600">Buy ${e.need.length} · ${money(e.needCost)}</span>` : '<span style="color:var(--have);font-weight:600">Have everything</span>'}</div></div></a>
        <button class="icon-btn" data-a="swap" data-d="${d.day}" data-i="${mi}" aria-label="Swap ${esc(r.title)}" style="background:var(--white)">${ic('swap')}</button></div>`; }).join('')}
    </section>`).join('')}
    <button class="btn accent big block" data-a="plan-to-list">${ic('cart')}Add everything to the list</button>
    <a class="btn light block" href="#find">Start over</a>
  </div>`;
};

let detailLoading = null;
V.recipe = id => {
  const r = getRecipe(id);
  if (!r) return `<div class="stack-lg"><div class="row"><a class="icon-btn" href="#home">${ic('back', 'Back')}</a></div><div class="empty">This recipe isn’t on this phone anymore.</div></div>`;
  if (r.spId && !r.priceMap && S.apiKey && navigator.onLine && detailLoading !== r.id) {
    detailLoading = r.id;
    loadPriceBreakdown(r).then(ok => { if (ok && location.hash === '#recipe-' + r.id) render(); }).catch(() => {});
  }
  const e = evalRecipe(r), rating = S.ratings[r.id] || 0, mine = r.id.startsWith('m');
  const onList = new Set(S.list.filter(i => !i.checked && !i.extra).map(i => normName(i.name)));
  const toAdd = e.need.filter(n => !onList.has(normName(n.ing.name)));
  const amt = ing => ing.amount ? `${fmtQty(ing.amount * e.scale)} ${esc(ing.unit || '')}` : '';
  return `<div>
    <div class="hero">${r.image ? `<img src="${esc(r.image)}" alt="">` : `<div style="height:100%;display:flex;align-items:center;justify-content:center;color:var(--have)"><svg viewBox="0 0 24 24" style="width:90px;height:90px;fill:none;stroke:currentColor;stroke-width:1.2" aria-hidden="true">${I.pot}</svg></div>`}
      <button class="icon-btn" data-a="back" style="left:18px">${ic('back', 'Back')}</button>
      <button class="icon-btn" data-a="save-sheet" data-id="${esc(r.id)}" style="right:18px" aria-pressed="${isSaved(r.id)}">${isSaved(r.id) ? `<svg viewBox="0 0 24 24" role="img" aria-label="Saved" style="fill:#C0392B;stroke:#C0392B">${I.heart}</svg>` : ic('heart', 'Save recipe')}</button>
    </div>
    <div class="sheet-top stack-lg">
      <div><h1 style="font-size:24px">${esc(r.title)}</h1><div class="small muted" style="margin-top:4px">${r.time ? esc(r.time) + ' min · ' : ''}${S.prefs.servings} servings${e.scale !== 1 ? ` (scaled from ${esc(r.servings)})` : ''}${r.sample ? ' · sample recipe' : ''}</div>
        <div class="stars" role="group" aria-label="Rate this recipe" style="margin-top:6px">${[1, 2, 3, 4, 5].map(n => `<button data-a="rate" data-id="${esc(r.id)}" data-v="${n}" aria-pressed="${n <= rating}" aria-label="${n} star${n > 1 ? 's' : ''}">${'<svg viewBox="0 0 24 24" aria-hidden="true">' + I.star + '</svg>'}</button>`).join('')}</div>
        ${mine ? '' : S.hidden[r.id] ? `<div class="row small" style="margin-top:6px"><span class="muted">Hidden from suggestions.</span><button class="link" data-a="unhide" data-id="${esc(r.id)}">Show it again</button></div>` : `<button class="btn ghost" data-a="nfu" data-id="${esc(r.id)}" style="min-height:40px;margin-top:8px;font-size:14px">${ic('x')}Not for us</button>`}</div>
      <div class="grid2">
        <div class="card" style="background:var(--have-bg);color:var(--have)"><div style="font-size:22px;font-weight:700">${e.have.length + e.staple.length}</div><div class="xs" style="font-weight:600">already have</div></div>
        <div class="card" style="background:var(--need-bg);color:var(--need)"><div style="font-size:22px;font-weight:700">${e.need.length ? e.need.length + ' · ' + money(e.needCost) : '0'}</div><div class="xs" style="font-weight:600">to buy${e.est && e.need.length ? ' (estimate)' : ''}</div></div>
      </div>
      ${e.need.length ? `<section class="stack" style="gap:8px"><h2>Need to buy</h2>
        ${e.need.map(n => `<div class="irow"><span class="n">${esc(cap(n.ing.name))} <span class="q">${amt(n.ing)}</span>${onList.has(normName(n.ing.name)) ? '<br><span class="xs" style="color:var(--have);font-weight:600">On your list</span>' : ''}</span><span class="price">${money(n.price)}${n.est ? '<span class="est">*</span>' : ''}</span></div>`).join('')}
        <div class="xs muted">${toAdd.length ? `Leaves ${money(available() - toAdd.reduce((a, n) => a + n.price, 0))} of your ${money(available())} this week` : 'All of these are on your shopping list'}${e.est ? ' · * estimated' : ''}</div></section>` : ''}
      <section class="stack" style="gap:8px"><div class="between"><h2>In your pantry</h2><span class="xs muted">Tap one you don’t have</span></div>
        ${e.have.length ? e.have.map(h => `<button class="irow" style="border:0;text-align:left;width:100%" data-a="dont-have" data-id="${esc(r.id)}" data-ing="${esc(h.ing.name)}" data-pid="${esc(h.item.id)}"><span style="color:var(--have)">${ic('check')}</span><span class="n">${esc(cap(h.ing.name))} <span class="q">${amt(h.ing)}</span></span><span class="xs muted">${normName(h.item.name) !== normName(h.ing.name) ? 'as ' + esc(h.item.name) : ''}</span></button>`).join('') : '<div class="small muted">Nothing from your pantry yet.</div>'}
        ${e.staple.length ? `<div class="small muted">Always on hand: ${e.staple.map(s => esc(s.name)).join(', ')}</div>` : ''}
      </section>
      ${r.steps.length ? `<section class="stack" style="gap:8px"><h2>Steps</h2><ol class="small" style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px">${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></section>` : ''}
      <div class="xs muted">${mine ? 'Your recipe' : r.sample ? 'Sample recipe' : `Recipe from ${r.sourceUrl ? `<a href="${esc(r.sourceUrl)}" target="_blank" rel="noopener">${esc(r.sourceName)}</a>` : esc(r.sourceName)} · via Spoonacular`}${mine ? ` · <a href="#myrecipe-${esc(r.id)}">Edit</a>` : ''}</div>
      <div style="height:70px"></div>
      <div style="position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom) + 18px);width:calc(100% - 36px);max-width:524px;display:flex;gap:10px;z-index:21">
        ${toAdd.length ? `<button class="btn big" style="flex:1" data-a="add-list" data-id="${esc(r.id)}">${ic('cart')}Add ${toAdd.length} to list</button>` : e.need.length ? `<a class="btn light big" style="flex:1" href="#list">${ic('cart')}On your list</a>` : ''}
        <a class="btn accent big" style="${e.need.length ? '' : 'flex:1'}" href="#cook-${esc(r.id)}">${ic('play')}Cook</a>
      </div>
    </div>
  </div>`;
};

let cookState = { id: null, done: [], wake: null, showIng: false };
V.cook = id => {
  const r = getRecipe(id);
  if (!r) return V.recipe(id);
  if (cookState.id !== id) { cookState = { id, done: [], wake: null, showIng: false }; }
  keepAwake(true);
  const e = evalRecipe(r);
  const cur = r.steps.findIndex((_, i) => !cookState.done.includes(i));
  const amt = ing => ing.amount ? `${fmtQty(ing.amount * e.scale)} ${esc(ing.unit || '')} ` : '';
  return `<div class="stack-lg">
    <div class="between"><button class="icon-btn" data-a="back">${ic('x', 'Leave cooking mode')}</button><div class="small muted">${cookState.done.length} of ${r.steps.length} steps</div></div>
    <h1 style="font-size:26px">${esc(r.title)}</h1>
    <button class="btn light block" data-a="cook-ing">${cookState.showIng ? 'Hide' : 'Show'} ingredients</button>
    ${cookState.showIng ? `<ul class="card" style="margin:0;padding:14px 18px 14px 34px;font-size:17px;line-height:1.7">${r.ingredients.map(i => `<li>${amt(i)}${esc(i.name)}</li>`).join('')}</ul>` : ''}
    <div class="stack">${r.steps.map((s, i) => `<label class="step ${cookState.done.includes(i) ? 'done' : ''} ${i === cur ? 'cur' : ''}"><input type="checkbox" data-a="step" data-i="${i}" ${cookState.done.includes(i) ? 'checked' : ''} aria-label="Step ${i + 1} done"><p><strong style="display:block;font-size:13px;color:var(--muted)">Step ${i + 1}</strong>${esc(s)}</p></label>`).join('') || '<div class="empty">This recipe has no steps listed.</div>'}</div>
    <button class="btn accent big block" data-a="finish" data-id="${esc(r.id)}">${ic('check')}Done cooking</button>
    <p class="xs muted" style="margin:0;text-align:center">The screen stays on while this is open.</p>
  </div>`;
};
async function keepAwake(on) {
  try {
    if (on && !cookState.wake && 'wakeLock' in navigator) { cookState.wake = await navigator.wakeLock.request('screen'); cookState.wake.addEventListener('release', () => { cookState.wake = null; }); }
    if (!on && cookState.wake) { await cookState.wake.release(); cookState.wake = null; }
  } catch (e) { /* not allowed here; fine */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && location.hash.startsWith('#cook-')) keepAwake(true); });

function finishSheet(id) {
  const r = getRecipe(id), e = evalRecipe(r);
  const rows = e.have.map(h => {
    const item = h.item;
    let used = null;
    if (h.ing.amount != null && item.qty != null) {
      const amt = h.ing.amount * e.scale;
      used = convert(amt, h.ing.unit, item.unit);
      if (used == null) {
        const a = unitInfo(h.ing.unit), b = unitInfo(item.unit), countish = x => !x || x.group === 'count';
        if (countish(a) && countish(b)) used = amt * (a ? a.f : 1) / (b ? b.f : 1);
      }
    }
    const left = item.qty == null ? null : used == null ? item.qty : Math.max(0, Math.round((item.qty - used) * 100) / 100);
    return { item, ing: h.ing, used, left };
  });
  const seen = new Set();
  const uniq = rows.filter(x => !seen.has(x.item.id) && seen.add(x.item.id));
  openSheet(`<form class="stack" data-f="finish" data-id="${esc(id)}">
    <h2 style="font-size:20px">Update your pantry</h2>
    <p class="small muted" style="margin:0">Here’s what’s left after cooking. Fix any number that looks wrong. Zero removes the item.</p>
    ${uniq.length ? uniq.map(x => `<div class="irow" style="flex-wrap:wrap">
      <input type="checkbox" name="u" value="${esc(x.item.id)}" checked aria-label="Update ${esc(x.item.name)}">
      <span class="n">${esc(x.item.name)}<br><span class="q">had ${x.item.qty == null ? '—' : fmtQty(x.item.qty) + ' ' + esc(x.item.unit)}${x.used == null && x.item.qty != null ? ' · check this one' : ''}</span></span>
      ${x.item.qty == null ? `<label class="small row" style="gap:6px">Used up <input type="checkbox" name="gone-${esc(x.item.id)}"></label>` : `<input type="number" inputmode="decimal" step="any" min="0" name="q-${esc(x.item.id)}" value="${x.left}" style="width:92px;min-height:40px;padding:6px 10px;background:var(--white)" aria-label="${esc(x.item.name)} left"><span class="xs muted">${esc(unitLabel(x.item.unit))}</span>`}
    </div>`).join('') : '<div class="empty">Nothing in this recipe was from your pantry.</div>'}
    <button class="btn accent big block" type="submit">Save pantry</button>
    <button class="btn light block" type="button" data-a="close-sheet">Skip</button>
  </form>`);
}

V.pantry = () => {
  const tab = pantryTab;
  const groups = [['fridge', 'Fridge'], ['freezer', 'Freezer'], ['shelf', 'Shelf']];
  const items = S.pantry.slice().sort((a, b) => a.name.localeCompare(b.name));
  const body = groups.filter(([k]) => tab === 'all' || tab === k).map(([k, l]) => {
    const g = items.filter(i => (i.loc || 'shelf') === k);
    return `<section class="stack" style="gap:8px"><h3>${l} · ${g.length}</h3>${g.length ? g.map(i => `<button class="irow" style="border:0;width:100%;text-align:left" data-a="edit-item" data-id="${esc(i.id)}"><span class="n">${esc(i.name)}</span><span class="q">${i.qty == null ? '' : esc(fmtQty(i.qty)) + ' ' + esc(i.unit === '' ? '' : i.unit)}</span></button>`).join('') : '<div class="small muted">Nothing here yet.</div>'}</section>`;
  }).join('');
  return `<div class="stack-lg">
    <div class="between"><div><h1>Pantry</h1><div class="small muted" style="margin-top:2px">${S.pantry.length} item${S.pantry.length === 1 ? '' : 's'}</div></div></div>
    <form class="card stack" data-f="add-pantry" style="gap:10px">
      <label class="field">Add an item<input type="text" name="name" list="common" placeholder="Pick or type, like “milk”" autocomplete="off" required></label>
      <datalist id="common">${COMMON.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      <div class="row" style="gap:8px">
        <input type="number" name="qty" inputmode="decimal" step="any" min="0" placeholder="Qty" aria-label="Amount" style="flex:1;background:var(--white)">
        <select name="unit" aria-label="Unit" style="flex:1;background:var(--white)">${PANTRY_UNITS.map(u => `<option value="${u}">${unitLabel(u)}</option>`).join('')}</select>
        <select name="loc" aria-label="Where it’s kept" style="flex:1;background:var(--white)"><option value="">Auto</option><option value="fridge">Fridge</option><option value="freezer">Freezer</option><option value="shelf">Shelf</option></select>
      </div>
      <button class="btn block" type="submit">${ic('plus')}Add to pantry</button>
    </form>
    <div class="seg" role="group" aria-label="Show">${[['all', 'All'], ['fridge', 'Fridge'], ['freezer', 'Freezer'], ['shelf', 'Shelf']].map(([k, l]) => `<button data-a="ptab" data-v="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}</div>
    ${body}
    <div class="card row"><span style="color:var(--have)">${ic('check')}</span><div style="flex:1" class="small"><strong>Always on hand</strong><br><span class="muted">${S.staples.map(esc).join(', ') || 'None'}</span></div><button class="link" data-a="staples">Edit</button></div>
  </div>`;
};
let pantryTab = 'all';
function editItemSheet(id) {
  const i = S.pantry.find(p => p.id === id);
  if (!i) return;
  openSheet(`<form class="stack" data-f="edit-item" data-id="${esc(id)}">
    <h2 style="font-size:20px">Edit item</h2>
    <label class="field">Name<input type="text" name="name" value="${esc(i.name)}" required></label>
    <div class="row" style="gap:8px">
      <label class="field" style="flex:1">Amount<input type="number" name="qty" inputmode="decimal" step="any" min="0" value="${i.qty ?? ''}"></label>
      <label class="field" style="flex:1">Unit<select name="unit">${PANTRY_UNITS.map(u => `<option value="${u}" ${u === i.unit ? 'selected' : ''}>${unitLabel(u)}</option>`).join('')}${PANTRY_UNITS.includes(i.unit) ? '' : `<option selected value="${esc(i.unit)}">${esc(i.unit)}</option>`}</select></label>
    </div>
    <label class="field">Kept in<select name="loc">${['fridge', 'freezer', 'shelf'].map(l => `<option value="${l}" ${l === i.loc ? 'selected' : ''}>${cap(l)}</option>`).join('')}</select></label>
    <button class="btn accent big block" type="submit">Save</button>
    <button class="btn ghost block" type="button" data-a="del-item" data-id="${esc(id)}">${ic('trash')}Remove from pantry</button>
  </form>`);
}

V.list = () => {
  const recipeItems = S.list.filter(i => !i.extra), extras = S.list.filter(i => i.extra);
  const groups = new Map();
  for (const i of recipeItems) { const k = i.recipes[0] || 'Recipes'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); }
  const row = i => `<label class="irow ${i.checked ? 'done' : ''}"><input type="checkbox" data-a="check" data-id="${esc(i.id)}" ${i.checked ? 'checked' : ''}><span class="n">${esc(cap(i.name))}${i.qty ? ` <span class="q">${esc(fmtQty(i.qty))} ${esc(i.unit)}</span>` : ''}${i.recipes && i.recipes.length > 1 ? `<br><span class="xs muted">also for ${esc(i.recipes.slice(1).join(', '))}</span>` : ''}</span>${i.extra ? '' : `<span class="price">${money(i.price)}${i.est ? '<span class="est">*</span>' : ''}</span>`}<button class="icon-btn" style="width:36px;height:36px;background:transparent" data-a="del-list" data-id="${esc(i.id)}" aria-label="Remove ${esc(i.name)}">${ic('x')}</button></label>`;
  const trip = recipeItems.reduce((a, i) => a + (+i.price || 0), 0);
  const left = remaining();
  return `<div class="stack-lg">
    <div class="between"><div><h1>Shopping list</h1><div class="small muted" style="margin-top:2px">${S.list.filter(i => !i.checked).length} to get · works offline</div></div></div>
    <div class="dark stack" style="gap:10px">
      <div class="between" style="align-items:baseline"><div><span style="font-size:28px;font-weight:700">${money(trip)}</span> <span class="muted small">this trip</span></div><span class="muted small">of ${money(left)} left</span></div>
      <div class="bar"><i class="spent" style="width:${clamp(spentThisWeek() / S.budget.weekly * 100, 0, 100)}%"></i><i style="width:${clamp(trip / S.budget.weekly * 100, 0, 100)}%"></i></div>
      <div class="xs muted">${left - trip >= 0 ? money(left - trip) + ' left after' : money(trip - left) + ' over budget'} · extra items don’t count</div>
    </div>
    ${[...groups.entries()].map(([k, items]) => `<section class="stack" style="gap:6px"><h3 class="muted">${esc(k)}</h3>${items.map(row).join('')}</section>`).join('')}
    <section class="stack" style="gap:6px"><h3 class="muted">Other items · not in budget</h3>${extras.map(row).join('')}
      <form class="row" data-f="add-extra" style="gap:8px"><input type="text" name="name" placeholder="Add an item, like paper towels" autocomplete="off" aria-label="Add an item" required><button class="icon-btn" type="submit" style="background:var(--dark);color:#EEF3F7">${ic('plus', 'Add')}</button></form></section>
    ${!S.list.length ? '<div class="empty">Your list is empty. Add a recipe’s missing items from its page or your plan.</div>' : ''}
    ${S.list.some(i => i.checked) ? `<button class="btn accent big block" data-a="done-shopping">${ic('check')}Done shopping</button>` : ''}
    ${S.list.length ? '<button class="btn light block" data-a="clear-list">Clear the list</button>' : ''}
  </div>`;
};
function doneShoppingSheet() {
  const checked = S.list.filter(i => i.checked);
  const est = checked.filter(i => !i.extra).reduce((a, i) => a + (+i.price || 0), 0);
  openSheet(`<form class="stack" data-f="done-shopping">
    <h2 style="font-size:20px">Done shopping</h2>
    <label class="field">What did the recipe ingredients actually cost?<input type="number" name="spent" inputmode="decimal" step="0.01" min="0" value="${est.toFixed(2)}"></label>
    <p class="xs muted" style="margin:0">Leave out the extra items, like paper towels. This comes off this week’s budget.</p>
    <label class="card between"><span class="small"><strong>Add ${checked.length} checked item${checked.length === 1 ? '' : 's'} to the pantry</strong></span><input type="checkbox" name="topantry" checked></label>
    <button class="btn accent big block" type="submit">Save</button>
    <button class="btn light block" type="button" data-a="close-sheet">Cancel</button>
  </form>`);
}

V.saved = () => {
  const f = savedFolder;
  const folders = S.saved.folders;
  const ids = f === 'mine' ? S.mine.map(m => m.id) : f === 'all' ? [...new Set(folders.flatMap(x => x.ids))] : (folders.find(x => x.id === f) || { ids: [] }).ids;
  const rs = ids.map(getRecipe).filter(Boolean);
  return `<div class="stack-lg">
    <div class="between"><h1>Saved</h1><a class="btn light" href="#myrecipe-new">${ic('plus')}My recipe</a></div>
    <div class="wrap">${[['all', 'All'], ...folders.map(x => [x.id, x.name]), ['mine', 'My recipes']].map(([k, l]) => `<button class="toggle" data-a="folder" data-v="${esc(k)}" aria-pressed="${f === k}">${esc(l)}</button>`).join('')}<button class="toggle" data-a="new-folder">${ic('plus')}<span class="sr">New folder</span></button></div>
    ${rs.length ? `<div class="stack">${rs.map(r => { const e = evalRecipe(r); const st = S.ratings[r.id]; return recipeCard(e).replace('</div></a>', `${st ? `<div class="xs muted">${'★'.repeat(st)}${'☆'.repeat(5 - st)}</div>` : ''}</div></a>`); }).join('')}</div>` : `<div class="empty">${f === 'mine' ? 'Add your own family recipes with “My recipe”. They’re matched to your pantry too.' : 'Tap the heart on a recipe to save it here. Saved recipes work offline.'}</div>`}
    ${!['all', 'mine', 'fav'].includes(f) ? `<button class="btn ghost block" data-a="del-folder" data-v="${esc(f)}">Delete this folder</button>` : ''}
  </div>`;
};
let savedFolder = 'all';
function saveSheet(id) {
  openSheet(`<form class="stack" data-f="save-recipe" data-id="${esc(id)}">
    <h2 style="font-size:20px">Save to folders</h2>
    ${S.saved.folders.map(f => `<label class="irow"><input type="checkbox" name="f" value="${esc(f.id)}" ${f.ids.includes(id) ? 'checked' : ''}><span class="n">${esc(f.name)}</span></label>`).join('')}
    <label class="field">New folder<input type="text" name="newf" placeholder="e.g. Quick dinners" autocomplete="off"></label>
    <button class="btn accent big block" type="submit">Save</button>
  </form>`);
}

V.myrecipe = id => {
  const r = id === 'new' ? { id: 'new', title: '', servings: 4, time: '', ingredients: [], steps: [] } : S.mine.find(m => m.id === id);
  if (!r) return V.saved();
  return `<form class="stack-lg" data-f="myrecipe" data-id="${esc(r.id)}">
    <div class="row"><a class="icon-btn" href="#saved">${ic('back', 'Back')}</a><h1 style="font-size:24px">${id === 'new' ? 'Add your recipe' : 'Edit recipe'}</h1></div>
    <label class="field">Name<input type="text" name="title" value="${esc(r.title)}" required></label>
    <div class="row" style="gap:10px"><label class="field" style="flex:1">Servings<input type="number" name="servings" min="1" value="${esc(r.servings)}"></label><label class="field" style="flex:1">Minutes<input type="number" name="time" min="0" value="${esc(r.time || '')}"></label></div>
    <label class="field">Ingredients, one per line<textarea name="ings" placeholder="2 cups rice&#10;1 lb chicken breast&#10;3 eggs">${esc(r.ingredients.map(i => i.original || [fmtQty(i.amount), i.unit, i.name].filter(Boolean).join(' ')).join('\n'))}</textarea></label>
    <label class="field">Steps, one per line<textarea name="steps" placeholder="Cook the rice.&#10;Brown the chicken.">${esc(r.steps.join('\n'))}</textarea></label>
    <button class="btn accent big block" type="submit">Save recipe</button>
    ${id !== 'new' ? `<button class="btn ghost block" type="button" data-a="del-mine" data-id="${esc(r.id)}">${ic('trash')}Delete recipe</button>` : ''}
  </form>`;
};

V.budget = () => {
  const ws = weekStart();
  const spends = S.budget.spends.filter(s => parseLocal(s.date) >= ws);
  return `<div class="stack-lg">
    <div class="row"><a class="icon-btn" href="#home">${ic('back', 'Back')}</a><h1 style="font-size:24px">Budget &amp; prices</h1></div>
    <div class="dark stack" style="gap:12px"><span class="muted small">Weekly grocery budget (recipe ingredients)</span>
      <div class="between"><button class="icon-btn" data-a="bud" data-v="-5" style="background:var(--dark-2);color:#EEF3F7;font-size:22px" aria-label="Lower by 5 dollars">−</button><span style="font-size:36px;font-weight:700">${money(S.budget.weekly).replace('.00', '')}</span><button class="icon-btn" data-a="bud" data-v="5" style="background:var(--accent);color:#fff;font-size:22px" aria-label="Raise by 5 dollars">+</button></div>
      <span class="muted xs" style="text-align:center">Starts over every Sunday · ${money(spentThisWeek())} spent this week</span></div>
    <section class="stack" style="gap:8px"><h2>Spent this week</h2>
      ${spends.length ? spends.map(s => `<div class="irow"><span class="n">${esc(parseLocal(s.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }))}${s.note ? ` <span class="q">${esc(s.note)}</span>` : ''}</span><span class="price">${money(s.amount)}</span><button class="icon-btn" style="width:36px;height:36px;background:transparent" data-a="del-spend" data-id="${esc(s.id)}" aria-label="Remove">${ic('x')}</button></div>`).join('') : '<div class="small muted">Nothing yet. Tap “Done shopping” on your list after a trip.</div>'}
      <form class="row" data-f="add-spend" style="gap:8px"><input type="number" name="amt" inputmode="decimal" step="0.01" min="0" placeholder="Add a spend, like 23.50" aria-label="Amount spent" required><button class="icon-btn" type="submit" style="background:var(--dark);color:#EEF3F7">${ic('plus', 'Add')}</button></form>
    </section>
    <label class="card between" style="cursor:pointer"><span><strong style="font-size:14px">Use my prices first</strong><br><span class="xs muted">Otherwise it uses Spoonacular’s estimates</span></span><input type="checkbox" data-a="myprices" ${S.budget.useMyPrices ? 'checked' : ''} role="switch"></label>
    <section class="stack" style="gap:8px"><div class="between"><h2>My prices</h2><span class="xs muted">What you pay at Walmart or Broulim’s</span></div>
      ${S.prices.map(p => `<div class="irow"><span class="n">${esc(p.name)}${p.per ? ` <span class="q">${esc(p.per)}</span>` : ''}</span><span class="price">${money(p.price)}</span><button class="icon-btn" style="width:36px;height:36px;background:transparent" data-a="del-price" data-id="${esc(p.id)}" aria-label="Remove ${esc(p.name)}">${ic('x')}</button></div>`).join('')}
      <form class="card stack" data-f="add-price" style="gap:8px">
        <input type="text" name="name" list="common" placeholder="Item, like milk" aria-label="Item" required autocomplete="off" style="background:var(--white)">
        <datalist id="common">${COMMON.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
        <div class="row" style="gap:8px"><input type="text" name="per" placeholder="Size, like 1 gallon" aria-label="Size" style="flex:1.4;background:var(--white)"><input type="number" name="price" inputmode="decimal" step="0.01" min="0" placeholder="$" aria-label="Price" required style="flex:1;background:var(--white)"></div>
        <button class="btn block" type="submit">${ic('plus')}Add price</button>
      </form>
    </section>
  </div>`;
};

V.settings = () => `<div class="stack-lg">
  <div class="row"><a class="icon-btn" href="#home">${ic('back', 'Back')}</a><h1 style="font-size:24px">Settings</h1></div>
  <form class="card stack" data-f="key" style="gap:10px">
    <h2>Spoonacular key</h2>
    <p class="small muted" style="margin:0">Make a free account at <a href="https://spoonacular.com/food-api/console" target="_blank" rel="noopener">spoonacular.com/food-api</a>, copy the API key from your profile, and paste it here. It stays on this phone.</p>
    <input type="password" name="key" value="${esc(S.apiKey)}" placeholder="Paste key" autocomplete="off" aria-label="Spoonacular API key" style="background:var(--white)">
    <button class="btn block" type="submit">Save key</button>
    ${S.quotaLeft ? `<p class="xs muted" style="margin:0">About ${esc(Math.max(0, Math.floor(S.quotaLeft.left)))} search points left today (as of ${esc(new Date(S.quotaLeft.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))}).</p>` : ''}
  </form>
  <section class="card stack" style="gap:10px">
    <h2>Not for us</h2>
    <p class="small muted" style="margin:0">Searches skip these. Tap × to allow one again.</p>
    ${S.dislikes.ingredients.length || S.dislikes.cuisines.length ? `<div class="wrap">${S.dislikes.ingredients.map(v => `<span class="chip" style="background:var(--white)">${esc(cap(v))}<button class="icon-btn" style="width:28px;height:28px;background:transparent" data-a="del-dislike" data-k="ingredients" data-v="${esc(v)}" aria-label="Allow ${esc(v)} again">${ic('x')}</button></span>`).join('')}${S.dislikes.cuisines.map(v => `<span class="chip" style="background:var(--white)">${esc(v)} food<button class="icon-btn" style="width:28px;height:28px;background:transparent" data-a="del-dislike" data-k="cuisines" data-v="${esc(v)}" aria-label="Allow ${esc(v)} food again">${ic('x')}</button></span>`).join('')}</div>` : '<div class="small muted">Nothing yet. Tap × on a recipe or “Not for us” on its page.</div>'}
    <label class="between small" style="cursor:pointer"><span><strong>Prefer simpler recipes</strong><br><span class="muted xs">Fewer ingredients and steps rank higher</span></span><input type="checkbox" data-a="simple" ${S.dislikes.simple ? 'checked' : ''}></label>
    ${Object.keys(S.hidden).length ? `<div class="between small"><span class="muted">${Object.keys(S.hidden).length} hidden recipe${Object.keys(S.hidden).length === 1 ? '' : 's'}</span><button class="link" data-a="unhide-all">Show them again</button></div>` : ''}
  </section>
  <section class="card stack" style="gap:10px">
    <h2>Backup</h2>
    <p class="small muted" style="margin:0">Everything is stored on this phone. Save a backup file now and then, so a cleared browser or a new phone doesn’t lose it.${S.lastBackup ? ` Last backup: ${esc(new Date(S.lastBackup).toLocaleDateString())}.` : ' No backup yet.'}</p>
    <button class="btn block" data-a="export">Save backup file</button>
    <label class="btn light block" style="cursor:pointer">Restore from a backup<input type="file" accept="application/json,.json" data-a="import" class="sr"></label>
  </section>
  <p class="xs muted" style="margin:0">Recipes and estimated prices come from Spoonacular. Each recipe links to its original source.</p>
</div>`;

/* ---------- router ---------- */
function route() {
  const h = location.hash.slice(1) || 'home';
  const m = h.match(/^(recipe|cook|myrecipe)-(.+)$/);
  return m ? { view: m[1], arg: decodeURIComponent(m[2]) } : { view: V[h] ? h : 'home', arg: null };
}
let lastView = '';
function render() {
  const { view, arg } = route();
  if (view !== 'cook') keepAwake(false);
  renderNav(view);
  const y = window.scrollY;
  app.innerHTML = V[view](arg);
  if (view + arg !== lastView) window.scrollTo(0, 0); else window.scrollTo(0, y);
  lastView = view + arg;
}
window.addEventListener('hashchange', () => { closeSheet(); render(); });

/* ---------- actions ---------- */
document.addEventListener('click', ev => {
  const t = ev.target.closest('[data-a]');
  if (!t) return;
  const a = t.dataset.a, id = t.dataset.id;
  if (a === 'close-sheet-bg') { if (ev.target === t) closeSheet(); return; }
  if (['step', 'check', 'myprices', 'import', 'simple'].includes(a)) return; // handled on change
  ev.preventDefault();
  const p = S.prefs;
  switch (a) {
    case 'close-sheet': closeSheet(); break;
    case 'back': if (history.length > 1) history.back(); else go('home'); break;
    case 'pref': { const v = t.dataset.v; p[t.dataset.k] = isNaN(+v) ? v : +v; keepFind(); save(); render(); break; }
    case 'meal': { const v = t.dataset.v; p.meals = p.meals.includes(v) ? p.meals.filter(x => x !== v) : [...p.meals, v]; keepFind(); save(); render(); break; }
    case 'serv': p.servings = clamp(p.servings + +t.dataset.v, 1, 12); keepFind(); save(); render(); break;
    case 'swap': swapMeal(+t.dataset.d, +t.dataset.i); break;
    case 'nfu': hideRecipe(id); render(); nfuSheet(id); break;
    case 'nfu-undo': undoHide(); closeSheet(); render(); toast('Undone'); break;
    case 'unhide': delete S.hidden[id]; save(); render(); break;
    case 'del-dislike': { const k = t.dataset.k, v = t.dataset.v; S.dislikes[k] = S.dislikes[k].filter(x => x !== v); save(); render(); break; }
    case 'unhide-all': S.hidden = {}; save(); render(); toast('Hidden recipes can show up again'); break;
    case 'more-results': S.results.shown = (S.results.shown || 5) + 5; save(); render(); break;
    case 'search-more': searchMore(); break;
    case 'plan-to-list': { let n = 0; for (const rid of planIds()) { const r = getRecipe(rid); if (r) n += addNeedsToList(r); } toast(n ? `Added ${n} item${n === 1 ? '' : 's'} to your list` : 'Everything is already on your list'); render(); break; }
    case 'add-list': { const n = addNeedsToList(getRecipe(id)); toast(n ? `Added ${n} item${n === 1 ? '' : 's'} to your list` : 'Already on your list'); render(); break; }
    case 'rate': { const v = +t.dataset.v; S.ratings[id] = S.ratings[id] === v ? 0 : v; if (!S.ratings[id]) delete S.ratings[id]; save(); render(); if (v <= 2 && S.ratings[id]) toast('Got it. Recipes rated 1–2 stars won’t be suggested.'); break; }
    case 'save-sheet': saveSheet(id); break;
    case 'dont-have': dontHaveSheet(id, t.dataset.ing, t.dataset.pid); break;
    case 'nomatch': { S.noMatch[normName(t.dataset.ing)] = true; save(); closeSheet(); render(); toast('Moved to “need to buy”'); break; }
    case 'remove-pantry': { const it = S.pantry.find(x => x.id === t.dataset.pid); S.pantry = S.pantry.filter(x => x.id !== t.dataset.pid); save(); closeSheet(); render(); toast(`Removed ${it ? it.name : 'it'} from your pantry`); break; }
    case 'cook-ing': cookState.showIng = !cookState.showIng; render(); break;
    case 'finish': finishSheet(id); break;
    case 'ptab': pantryTab = t.dataset.v; render(); break;
    case 'edit-item': editItemSheet(id); break;
    case 'del-item': S.pantry = S.pantry.filter(x => x.id !== id); save(); closeSheet(); render(); break;
    case 'staples': openSheet(`<form class="stack" data-f="staples"><h2 style="font-size:20px">Always on hand</h2><p class="small muted" style="margin:0">Things you always have, so they never show up as “need to buy”. Separate with commas.</p><textarea name="s">${esc(S.staples.join(', '))}</textarea><button class="btn accent big block" type="submit">Save</button></form>`); break;
    case 'del-list': S.list = S.list.filter(x => x.id !== id); save(); render(); break;
    case 'done-shopping': doneShoppingSheet(); break;
    case 'clear-list': openSheet(`<div class="stack"><h2 style="font-size:20px">Clear the whole list?</h2><p class="small muted" style="margin:0">This removes all ${S.list.length} items. It doesn’t change your budget or pantry.</p><button class="btn accent big block" data-a="clear-yes">Clear list</button><button class="btn light block" data-a="close-sheet">Keep it</button></div>`); break;
    case 'clear-yes': S.list = []; save(); closeSheet(); render(); break;
    case 'folder': savedFolder = t.dataset.v; render(); break;
    case 'new-folder': openSheet(`<form class="stack" data-f="new-folder"><h2 style="font-size:20px">New folder</h2><input type="text" name="n" placeholder="e.g. Sunday dinners" required autocomplete="off"><button class="btn accent big block" type="submit">Create</button></form>`); break;
    case 'del-folder': S.saved.folders = S.saved.folders.filter(f => f.id !== t.dataset.v); savedFolder = 'all'; save(); render(); break;
    case 'del-mine': S.mine = S.mine.filter(m => m.id !== id); S.saved.folders.forEach(f => f.ids = f.ids.filter(x => x !== id)); save(); go('saved'); break;
    case 'bud': S.budget.weekly = clamp(S.budget.weekly + +t.dataset.v, 5, 1000); save(); render(); break;
    case 'del-spend': S.budget.spends = S.budget.spends.filter(s => s.id !== id); save(); render(); break;
    case 'del-price': S.prices = S.prices.filter(x => x.id !== id); save(); render(); break;
    case 'export': exportBackup(); break;
  }
});
async function searchMore() {
  if (busy || !S.results) return;
  busy = true; toast('Searching…');
  try {
    const meals = S.results.meals || S.prefs.meals;
    const kinds = [...new Set(meals.map(m => MEAL_TYPE[m]))];
    let got = 0;
    for (const t of kinds) {
      const rs = await searchRecipes(meals.find(m => MEAL_TYPE[m] === t), 20, S.results.offset || 20);
      for (const r of rs) if (!S.results.ids.includes(r.id)) { S.results.ids.push(r.id); got++; }
      S.results.full = rs.length >= 20;
    }
    S.results.offset = (S.results.offset || 20) + 20;
    S.results.shown = (S.results.shown || 5) + 5;
    save(); busy = false; render();
    toast(got ? 'Found more recipes' : 'No more recipes for this search');
  } catch (e) { busy = false; toast(e instanceof ApiError ? e.message : 'Something went wrong. Try again.'); }
}
function keepFind() { const v = $('#veg'), av = $('#avoid'), q = $('#query'); if (v) S.prefs.veg = v.checked; if (av) S.prefs.avoid = av.value.trim(); if (q) S.prefs.query = q.value.trim(); }
function dontHaveSheet(rid, ing, pid) {
  const it = S.pantry.find(x => x.id === pid);
  const same = it && normName(it.name) === normName(ing);
  openSheet(`<div class="stack">
    <h2 style="font-size:20px">Don’t have ${esc(ing)}?</h2>
    ${same ? '' : `<p class="small muted" style="margin:0">It matched “${esc(it ? it.name : '')}” in your pantry.</p>`}
    ${it ? `<button class="btn accent big block" data-a="remove-pantry" data-pid="${esc(pid)}">Remove ${esc(it.name)} from pantry</button>` : ''}
    ${same ? '' : `<button class="btn block" data-a="nomatch" data-ing="${esc(ing)}">Keep ${esc(it ? it.name : 'it')}, but I need ${esc(ing)}</button>`}
    <button class="btn light block" data-a="close-sheet">Cancel</button>
  </div>`);
}
function swapMeal(day, i) {
  const d = S.plan.days.find(x => x.day === day), slot = d && d.meals[i];
  if (!slot) return;
  const pool = (S.plan.pool[slot.meal] || []).map(getRecipe).filter(Boolean);
  const used = new Set(planIds());
  const others = pool.filter(r => !used.has(r.id) && allowed(r)).map(r => evalRecipe(r)).filter(e => !S.prefs.veg || e.veg)
    .sort(byRank);
  if (!others.length) { toast('No other recipes in this search. Start over to search again.'); return; }
  const cur = evalRecipe(getRecipe(slot.id));
  const room = available() - planCost() + cur.needCost;
  const pick = others.find(e => e.needCost <= room + 0.001);
  if (!pick) { toast('No other recipes from this search fit your budget.'); return; }
  slot.id = pick.r.id;
  save(); render();
}

document.addEventListener('change', ev => {
  const t = ev.target, a = t.dataset && t.dataset.a;
  if (a === 'step') { const i = +t.dataset.i; cookState.done = t.checked ? [...new Set([...cookState.done, i])] : cookState.done.filter(x => x !== i); render(); }
  if (a === 'check') { const it = S.list.find(x => x.id === t.dataset.id); if (it) { it.checked = t.checked; save(); render(); } }
  if (a === 'myprices') { S.budget.useMyPrices = t.checked; save(); }
  if (a === 'simple') { S.dislikes.simple = t.checked; save(); }
  if (a === 'import') importBackup(t.files && t.files[0]);
});

document.addEventListener('submit', ev => {
  const f = ev.target, k = f.dataset.f;
  if (!k) return;
  ev.preventDefault();
  const fd = new FormData(f), g = n => String(fd.get(n) ?? '').trim();
  const num = n => { const v = g(n); return v === '' ? null : +v; };
  switch (k) {
    case 'find': runFind(); break;
    case 'add-pantry': {
      addToPantry(g('name'), num('qty'), g('unit'), g('loc') || null);
      save(); render(); const inp = $('form[data-f=add-pantry] input[name=name]'); if (inp) inp.focus(); toast(`Added ${g('name')}`); break;
    }
    case 'edit-item': {
      const i = S.pantry.find(p => p.id === f.dataset.id); if (!i) break;
      i.name = g('name') || i.name; i.qty = num('qty'); i.unit = g('unit'); i.loc = g('loc');
      if (i.qty === 0) S.pantry = S.pantry.filter(p => p !== i);
      save(); closeSheet(); render(); break;
    }
    case 'staples': S.staples = g('s').split(',').map(s => s.trim().toLowerCase()).filter(Boolean); save(); closeSheet(); render(); break;
    case 'finish': {
      const ids = fd.getAll('u');
      for (const pid of ids) {
        const it = S.pantry.find(p => p.id === pid); if (!it) continue;
        if (fd.has('q-' + pid)) { const v = +fd.get('q-' + pid); if (!(v > 0)) S.pantry = S.pantry.filter(p => p !== it); else it.qty = Math.round(v * 100) / 100; }
        else if (fd.get('gone-' + pid)) S.pantry = S.pantry.filter(p => p !== it);
      }
      save(); closeSheet(); cookState = { id: null, done: [], wake: null, showIng: false }; keepAwake(false);
      toast('Pantry updated'); go('recipe-' + f.dataset.id); break;
    }
    case 'add-extra': S.list.push({ id: uid(), name: g('name'), qty: null, unit: '', price: 0, est: false, recipes: [], aisle: '', checked: false, extra: true }); save(); render(); { const inp = $('form[data-f=add-extra] input'); if (inp) inp.focus(); } break;
    case 'done-shopping': {
      const spent = num('spent');
      if (spent) S.budget.spends.push({ id: uid(), date: localDate(), amount: Math.round(spent * 100) / 100, note: 'Shopping' });
      const checked = S.list.filter(i => i.checked);
      if (fd.get('topantry')) for (const i of checked) addToPantry(i.name, i.qty, i.unit, guessLoc(i.name, i.aisle));
      S.list = S.list.filter(i => !i.checked);
      save(); closeSheet(); render(); toast(spent ? `Saved ${money(spent)} toward this week` : 'List updated'); break;
    }
    case 'save-recipe': {
      const id = f.dataset.id, r = getRecipe(id); const on = new Set(fd.getAll('f'));
      const nf = g('newf'); if (nf) { const nid = uid(); S.saved.folders.push({ id: nid, name: nf, ids: [] }); on.add(nid); }
      S.saved.folders.forEach(x => { x.ids = x.ids.filter(i => i !== id); if (on.has(x.id)) x.ids.push(id); });
      if (on.size && r && !r.id.startsWith('m') && !r.sample) S.saved.recipes[id] = r; else if (!on.size) delete S.saved.recipes[id];
      save(); closeSheet(); render(); toast(on.size ? 'Saved' : 'Removed from saved'); break;
    }
    case 'nfu': {
      const ings = fd.getAll('i').map(String), cs = fd.getAll('c').map(String);
      for (const k of ings) if (!S.dislikes.ingredients.includes(k)) S.dislikes.ingredients.push(k);
      for (const c of cs) if (!S.dislikes.cuisines.includes(c)) S.dislikes.cuisines.push(c);
      if (fd.get('simple')) S.dislikes.simple = true;
      lastHide = null; save(); closeSheet();
      if (route().view === 'recipe') { if (history.length > 1) history.back(); else go('home'); } else render();
      toast(ings.length || cs.length ? 'Got it. Future searches will skip those.' : 'Hidden');
      break;
    }
    case 'new-folder': { const n = g('n'); if (n) { const nid = uid(); S.saved.folders.push({ id: nid, name: n, ids: [] }); savedFolder = nid; save(); } closeSheet(); render(); break; }
    case 'myrecipe': {
      const id = f.dataset.id === 'new' ? 'm' + uid() : f.dataset.id;
      const rec = { id, title: g('title') || 'My recipe', servings: +g('servings') || 4, time: +g('time') || null, image: '', sourceName: 'Your recipe', sourceUrl: '',
        ingredients: g('ings').split('\n').map(s => s.trim()).filter(Boolean).map(parseLine), steps: g('steps').split('\n').map(s => s.trim()).filter(Boolean), at: Date.now() };
      const i = S.mine.findIndex(m => m.id === id); if (i >= 0) S.mine[i] = rec; else S.mine.push(rec);
      save(); savedFolder = 'mine'; toast('Recipe saved'); go('recipe-' + id); break;
    }
    case 'add-spend': { const v = num('amt'); if (v) { S.budget.spends.push({ id: uid(), date: localDate(), amount: Math.round(v * 100) / 100, note: '' }); save(); render(); } break; }
    case 'add-price': { const v = num('price'); if (g('name') && v != null) { const ex = S.prices.find(p => normName(p.name) === normName(g('name'))); if (ex) { ex.price = v; ex.per = g('per'); } else S.prices.push({ id: uid(), name: cap(g('name')), per: g('per'), price: v }); save(); render(); toast('Price saved'); } break; }
    case 'key': S.apiKey = g('key'); save(); render(); toast(S.apiKey ? 'Key saved' : 'Key removed'); break;
  }
});

/* ---------- backup ---------- */
function exportBackup() {
  S.lastBackup = Date.now(); save();
  const blob = new Blob([JSON.stringify({ app: 'pantry', exported: new Date().toISOString(), data: { ...S, apiKey: S.apiKey } }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'pantry-backup-' + localDate() + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  render(); toast('Backup saved to Downloads');
}
async function importBackup(file) {
  if (!file) return;
  try {
    const j = JSON.parse(await file.text());
    const d = j && j.app === 'pantry' ? j.data : null;
    if (!d || !Array.isArray(d.pantry)) throw new Error('bad');
    const base = DEFAULTS();
    S = { ...base, ...d, budget: { ...base.budget, ...(d.budget || {}) }, prefs: { ...base.prefs, ...(d.prefs || {}) }, saved: { ...base.saved, ...(d.saved || {}) }, dislikes: { ...base.dislikes, ...(d.dislikes || {}) } };
    save(); render(); toast('Backup restored');
  } catch (e) { toast('That file isn’t a Pantry backup.'); }
}

/* ---------- start ---------- */
load();
render();
window.addEventListener('online', () => { if (route().view === 'recipe') render(); });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}
