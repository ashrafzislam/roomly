// Product search for the AI chat. Understands English, Bangla and Banglish:
//   "sofa", "সোফা", "chair under 10000", "kom daamer lamp", "৫০০০ টাকার নিচে ঘড়ি", "only black", "show more"
// Results only ever come from the database, so the chat can't show products that don't exist.
import Product from '../models/Product.js';

export const PAGE = 6; // cards per answer

// Bangla / Banglish words -> English search words. Each key is one "concept"; a product must match every concept.
const WORDS = {
  sofa: ['sofa', 'সোফা', 'couch', 'settee', 'sopha'],
  chair: ['chair', 'চেয়ার', 'চেয়ার', 'cheyar', 'chear', 'armchair', 'stool'],
  table: ['table', 'টেবিল', 'tebil'],
  bed: ['bed', 'খাট', 'বিছানা', 'khat', 'bichana', 'daybed'],
  cabinet: ['cabinet', 'আলমারি', 'almari', 'almira', 'commode', 'cupboard', 'nightstand'],
  shelf: ['shelf', 'shelves', 'তাক', 'শেলফ', 'rack', 'self'],
  lamp: ['lamp', 'ল্যাম্প', 'বাতি', 'লাইট', 'light', 'batti', 'bati', 'lait', 'chandelier', 'ঝাড়বাতি', 'lantern', 'হারিকেন', 'harikane'],
  clock: ['clock', 'ঘড়ি', 'ghori', 'ghodi', 'ghari'],
  watch: ['watch', 'হাতঘড়ি', 'hatghori'],
  plant: ['plant', 'গাছ', 'gach', 'gaach', 'succulent', 'ficus', 'syngonium', 'planter', 'টব', 'tob'],
  vase: ['vase', 'ফুলদানি', 'fuldani', 'phuldani'],
  pot: ['pot', 'হাঁড়ি', 'পাতিল', 'patil', 'hari', 'pan', 'kettle', 'কেটলি', 'cooker'],
  basket: ['basket', 'ঝুড়ি', 'jhuri', 'crate'],
  mirror: ['mirror', 'আয়না', 'আয়না', 'ayna', 'aina'],
  box: ['box', 'বাক্স', 'baksho', 'chest', 'suitcase', 'trunk'],
  painting: ['painting', 'ছবি', 'chobi', 'art'],
  pillow: ['pillow', 'বালিশ', 'balish', 'cushion', 'কুশন'],
  camera: ['camera', 'ক্যামেরা', 'kamera'],
  shoe: ['sneaker', 'shoe', 'জুতা', 'juta', 'joota'],
  sunglasses: ['sunglasses', 'চশমা', 'chosma', 'choshma'],
  toy: ['toy', 'খেলনা', 'khelna', 'gnome', 'duck'],
  tool: ['tool', 'যন্ত্র', 'drill', 'saw', 'pliers', 'wrench', 'screwdriver', 'plane', 'tape', 'trowel', 'ladder'],
  bowl: ['bowl', 'বাটি', 'plate', 'থালা', 'thala', 'jug', 'জগ', 'tea set', 'flask', 'goblet'],
  statue: ['statue', 'মূর্তি', 'murti', 'elephant', 'whale', 'sculpture'],
  candle: ['candle', 'মোমবাতি', 'mombati', 'candleholder', 'diya', 'প্রদীপ'],
  brass: ['brass', 'পিতল', 'pitol', 'bronze'],
  wood: ['wood', 'কাঠ', 'kath', 'kaath', 'wooden'],
  leather: ['leather', 'চামড়া', 'চামড়া', 'chamra'],
  furniture: ['furniture', 'আসবাব', 'asbab', 'ফার্নিচার', 'farnichar'],
  kitchen: ['kitchen', 'রান্নাঘর', 'রান্না', 'ranna', 'dining'],
  decor: ['decor', 'সাজসজ্জা', 'sajsojja', 'decoration', 'ডেকোর'],
  garden: ['garden', 'বাগান', 'bagan', 'outdoor'],
  storage: ['storage'],
  collectible: ['collectible', 'antique', 'অ্যান্টিক', 'vintage', 'ভিনটেজ', 'purono', 'পুরনো', 'পুরোনো'],
};
const COLORS = {
  black: ['black', 'কালো', 'kalo', 'charcoal', 'midnight', 'espresso'],
  white: ['white', 'সাদা', 'sada', 'shada', 'ivory', 'cream'],
  grey: ['grey', 'gray', 'ধূসর', 'dhushor', 'silver', 'রুপালি', 'steel'],
  brown: ['brown', 'বাদামি', 'badami', 'walnut', 'cognac', 'tan', 'chocolate', 'oak'],
  red: ['red', 'লাল', 'lal', 'maroon', 'crimson'],
  blue: ['blue', 'নীল', 'nil', 'neel', 'navy'],
  green: ['green', 'সবুজ', 'sobuj', 'sage', 'olive'],
  gold: ['gold', 'golden', 'সোনালি', 'sonali', 'brass', 'champagne'],
  beige: ['beige', 'বেইজ', 'peach'],
  pink: ['pink', 'গোলাপি', 'golapi'],
  yellow: ['yellow', 'হলুদ', 'holud'],
  purple: ['purple', 'বেগুনি', 'beguni', 'violet'],
};
// Words that carry no product meaning (asking words in all three languages)
const STOP = new Set(`a an the me us i you we some any all of for in on with and or to my your our this that these those is are am be it its
show see view display give find search get want need looking look like would could can please pls plz do does have has got any anything something
products product items item things thing stuff options option one ones more other others only just also cheap cheaper cheapest budget expensive costly premium
price prices under below less than over above more max min maximum minimum within between from upto up taka tk bdt k around about range cost costs
hi hello which what kinds kind type types available stock new best good nice beautiful room living home house sundor shundor ghor ghore bari
সুন্দর ঘর ঘরের বাসা বাড়ি
dekhao dekhan dekhai dekhte dekhabo chai chaichi lagbe ache achhe ase ki kii koto kono konta konti ekta ekti kichu kisu amake amar apnar apnader
er r e te o ar aro aaro shudhu sudhu sobcheye beshi besi kom daam dam damer daamer daame dame sosta shosta dami dami niche nicher upore upor modhye moddhe vitore bhitore
theke porjonto jinish jinis gula gulo guli shob sob please taka bhai apu vai bhaiya
দেখাও দেখান দেখি দেখতে চাই লাগবে আছে কি কী কোন কোনো একটা একটি কিছু আমাকে আমার আপনার আপনাদের ও আর আরো আরও শুধু শুধুমাত্র কম দাম দামের দামে দামি বেশি সস্তা
নিচে নীচে উপরে মধ্যে ভিতরে থেকে পর্যন্ত টাকা টাকার জিনিস পণ্য প্রোডাক্ট গুলো গুলা সব প্লিজ ভাই আপু টি টা এর`.split(/\s+/));

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const normDigits = (t) => t.replace(/[০-৯]/g, (d) => BN_DIGITS.indexOf(d));
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Does the text contain the word w? Short words must start a word ("pot" ≠ "teapot"); longer ones may be inside one ("chair" in "Armchair").
function hasWord(text, w) {
  if (/[ঀ-৿]/.test(w)) return text.includes(w);
  return w.length >= 5 ? text.includes(w) : new RegExp(`(^|[^a-z])${esc(w)}`).test(text);
}

// Bangla / Banglish word endings: "pitoler" (of brass), "sofagulo", "ঘড়িটা", "সোফার", "kalor"
const ENDINGS = /(গুলো|গুলা|গুলি|টা|টি|খানা|ের|র|ে|gulo|gula|guli|ta|ti|er|r|e)$/;
function lookup(table, word) {
  for (const w of [word, word.replace(ENDINGS, '')]) {
    if (w.length < 2) continue;
    for (const [key, list] of Object.entries(table)) if (list.some((x) => x.trim() === w)) return key;
  }
  return null;
}
const conceptOf = (word) => lookup(WORDS, word);
const colorOf = (word) => lookup(COLORS, word);

const money = (s) => {
  const m = String(s).toLowerCase().replace(/,/g, '').match(/^(\d+(?:\.\d+)?)(k|হাজার|hajar|hazar)?$/);
  return m ? Math.round(Number(m[1]) * (m[2] ? 1000 : 1)) : NaN;
};

// Reads a customer message into search settings: { terms, color, minPrice, maxPrice, sort }
export function parseQuery(message) {
  let text = normDigits(String(message || '').toLowerCase()).replace(/[৳?!.,;:()"'।]/g, ' ').replace(/(\d)\s+(k|হাজার|hajar|hazar)\b/g, '$1$2');
  const q = { terms: [], color: '', category: '', minPrice: null, maxPrice: null, sort: '' };
  const N = '(\\d[\\d,]*(?:\\.\\d+)?(?:k|হাজার|hajar|hazar)?)';

  // price ranges: "between 2000 and 5000", "2000-5000", "২০০০ থেকে ৫০০০", "2000 theke 5000"
  let m = text.match(new RegExp(`${N}\\s*(?:-|to|থেকে|theke|and|–)\\s*${N}`));
  if (m) { q.minPrice = money(m[1]); q.maxPrice = money(m[2]); text = text.replace(m[0], ' '); }
  // "under 10000", "below 5k", "less than 3000", "max 5000", "within 4000"
  m = text.match(new RegExp(`(?:under|below|less than|cheaper than|max(?:imum)?|within|upto|up to|<)\\s*(?:tk|taka|bdt)?\\s*${N}`));
  if (m) { q.maxPrice = money(m[1]); text = text.replace(m[0], ' '); }
  // "10000 er niche", "৫০০০ টাকার নিচে", "5000 er moddhe", "5000 takar vitore"
  m = text.match(new RegExp(`${N}\\s*(?:tk|taka|takar|bdt|টাকা|টাকার)?\\s*(?:er|এর|r)?\\s*(?:niche|nicher|নিচে|নীচে|modhye|moddhe|মধ্যে|vitore|bhitore|ভিতরে|porjonto|পর্যন্ত)`));
  if (m) { q.maxPrice = money(m[1]); text = text.replace(m[0], ' '); }
  // "over 20000", "above 5k", "more than 3000", "5000 er upore", "৫০০০ টাকার বেশি"
  m = text.match(new RegExp(`(?:over|above|more than|min(?:imum)?|from|>)\\s*(?:tk|taka|bdt)?\\s*${N}`));
  if (m) { q.minPrice = money(m[1]); text = text.replace(m[0], ' '); }
  m = text.match(new RegExp(`${N}\\s*(?:tk|taka|takar|bdt|টাকা|টাকার)?\\s*(?:er|এর|r)?\\s*(?:upore|upor|উপরে|beshi|besi|বেশি)`));
  if (m) { q.minPrice = money(m[1]); text = text.replace(m[0], ' '); }

  if (/\b(cheap\w*|budget|affordable|low price|sosta|shosta|kom\s*da+m\w*)|সস্তা|কম দাম/.test(text)) q.sort = 'price-asc';
  if (/\b(expensive|premium|luxury|costly|dami|beshi\s*da+m\w*)|দামি|বেশি দাম/.test(text)) q.sort = 'price-desc';

  const words = text.split(/[\s/+&-]+/).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (/^\d/.test(w)) continue;
    const two = words[i + 1] ? `${w} ${words[i + 1]}` : '';
    const c2 = two && conceptOf(two);
    if (c2) { q.terms.push(c2); i++; continue; }
    const color = colorOf(w);
    if (color && !(color === 'gold' && w === 'brass')) { q.color = color; continue; }
    if (STOP.has(w) || w.length < 2) continue;
    // English plurals: "sofas", "lamps", "watches"
    const base = conceptOf(w) || conceptOf(w.replace(/(es|s)$/, '')) || (/^[a-z]/.test(w) ? w.replace(/(?<=[^s])s$/, '') : w);
    if (!q.terms.includes(base)) q.terms.push(base);
  }
  return q;
}

// Words the product text is matched with for one concept (a concept key or a plain word)
const variants = (term) => (WORDS[term] || [term]).map((w) => w.trim());

function haystack(p) {
  return {
    name: p.name.toLowerCase(),
    category: (p.category || '').toLowerCase(),
    colors: (p.colors || []).join(' ').toLowerCase(),
    description: (p.description || '').toLowerCase(),
  };
}
const fieldHit = (text, term) => variants(term).some((w) => hasWord(text, w));

// Score for one product, or -1 when a concept doesn't match. strict: concepts must be in the name, category or colours.
function score(p, h, q, strict) {
  let s = 0;
  if (q.category && h.category !== q.category) return -1;
  for (const t of q.terms) {
    if (fieldHit(h.name, t)) s += fieldHit(h.name.split(/\s+/).pop(), t) ? 4 : 3; // "Side Table" before "Table Lamp"
    else if (fieldHit(h.category, t) || fieldHit(h.colors, t)) s += 2;
    else if (!strict && fieldHit(h.description, t)) s += 1;
    else return -1;
  }
  if (q.color) {
    const cw = COLORS[q.color] || [q.color];
    if (cw.some((w) => hasWord(h.colors, w) || hasWord(h.name, w))) s += 2;
    else if (cw.some((w) => hasWord(h.description, w))) s += 1;
    else return -1;
  }
  return s;
}

const inPrice = (p, q) => (q.minPrice == null || p.price >= q.minPrice) && (q.maxPrice == null || p.price <= q.maxPrice);

function rank(products, q) {
  const scored = (strict) => products
    .map((p) => ({ p, s: score(p, haystack(p), q, strict) }))
    .filter((x) => x.s >= 0);
  let hits = scored(true);
  if (!hits.length) hits = scored(false); // e.g. "carved" only appears in descriptions
  hits = hits.filter((x) => inPrice(x.p, q));
  const inStock = (x) => (x.p.stock > 0 ? 0 : 1);
  if (q.sort === 'price-asc') hits.sort((a, b) => inStock(a) - inStock(b) || a.p.price - b.p.price);
  else if (q.sort === 'price-desc') hits.sort((a, b) => inStock(a) - inStock(b) || b.p.price - a.p.price);
  else hits.sort((a, b) => inStock(a) - inStock(b) || b.s - a.s || (b.p.featured ? 1 : 0) - (a.p.featured ? 1 : 0) || a.p.price - b.p.price);
  return hits.map((x) => x.p);
}

const FIELDS = 'name category price stock colors sizes description image modelUrl arModelUrl iosModelUrl featured media.thumb media.photo media.model';
export const loadCatalog = () => Product.find().select(FIELDS).sort({ createdAt: -1 }).limit(1000).lean();

// What the chat UI needs for one card
export function card(p) {
  const has3D = Boolean(p.media?.model || p.modelUrl);
  return {
    id: String(p._id),
    name: p.name,
    price: p.price,
    stock: p.stock,
    thumbnail: p.media?.thumb || p.media?.photo || p.image || '',
    has3D,
    hasAR: has3D && Boolean(p.arModelUrl || p.iosModelUrl),
    category: p.category,
    colors: p.colors || [],
    sizes: p.sizes || [],
  };
}

// Cleans search settings that came back from the browser or from Gemini
export function cleanQuery(raw = {}) {
  const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Math.round(Number(v)));
  const str = (v, n = 40) => String(v ?? '').toLowerCase().trim().slice(0, n);
  return {
    terms: (Array.isArray(raw.terms) ? raw.terms : []).map((t) => str(t)).filter(Boolean).slice(0, 6),
    color: str(raw.color, 20),
    category: str(raw.category, 60),
    minPrice: num(raw.minPrice),
    maxPrice: num(raw.maxPrice),
    sort: ['price-asc', 'price-desc'].includes(raw.sort) ? raw.sort : '',
    offset: Math.min(Math.max(parseInt(raw.offset, 10) || 0, 0), 300),
  };
}

// Search terms that appear nowhere in the catalogue (e.g. "piano") are noise words or products we don't sell
function splitKnown(products, q) {
  const texts = products.map((p) => Object.values(haystack(p)).join(' '));
  const known = [], unknown = [];
  for (const t of q.terms) (texts.some((x) => fieldHit(x, t)) ? known : unknown).push(t);
  return { known, unknown };
}

/**
 * Runs a search. Returns
 *   { query, products: [card], total, hasMore, unknown: [words we don't sell], alternatives: null | { reason, products } }
 * When nothing matches, `alternatives` holds the closest real products (same item at another price or colour,
 * or popular products) and `categories` lists what the shop sells.
 */
export function search(products, rawQuery) {
  const q = cleanQuery(rawQuery);
  const { known, unknown } = splitKnown(products, q);
  // keep unknown words only when nothing else describes what the customer wants ("piano" -> no match)
  const effective = { ...q, terms: known.length || !unknown.length ? known : q.terms };
  const all = rank(products, effective);
  const page = all.slice(q.offset, q.offset + PAGE);
  const result = {
    query: { ...q, terms: effective.terms },
    products: page.map(card),
    total: all.length,
    hasMore: all.length > q.offset + PAGE,
    unknown,
    alternatives: null,
    categories: [...new Set(products.map((p) => p.category))].sort(),
  };
  if (all.length) return result;

  // Nothing matched: find something close
  const tries = [];
  if (effective.minPrice != null || effective.maxPrice != null) tries.push(['price', { ...effective, minPrice: null, maxPrice: null, sort: effective.maxPrice != null ? 'price-asc' : 'price-desc' }]);
  if (effective.color) tries.push(['color', { ...effective, color: '' }]);
  if (effective.color && (effective.minPrice != null || effective.maxPrice != null)) tries.push(['color+price', { ...effective, color: '', minPrice: null, maxPrice: null, sort: 'price-asc' }]);
  if (effective.terms.length > 1) tries.push(['words', { ...effective, terms: [effective.terms[0]] }]);
  if (effective.category && effective.terms.length) tries.push(['category', { ...effective, category: '' }]);
  for (const [reason, alt] of tries) {
    const found = rank(products, alt);
    if (found.length) {
      // query: what the shown alternatives are, so "show more" / "cheaper ones" continue from them
      result.alternatives = { reason, query: { ...alt, offset: 0 }, products: found.slice(0, PAGE).map(card) };
      return result;
    }
  }
  const none = { ...effective, terms: [], color: '', category: '', offset: 0 };
  let popular = rank(products, none);
  if (!popular.length) popular = rank(products, { ...none, minPrice: null, maxPrice: null });
  result.alternatives = { reason: 'none', query: none, products: popular.slice(0, PAGE).map(card) };
  return result;
}

// ---------- follow-ups: "cheaper ones", "show more", "only black", "under 5000?" ----------
const MORE = /\b(show more|more please|more options|see more|next|aro|aaro)\b|আরো|আরও|অন্য/;
const CHEAPER = /\b(cheaper|less expensive|lower price|kom\s*da+m\w*|aro kom|sosta|shosta)|সস্তা|কম দাম|আরো কম|আরও কম/;
const PRICIER = /\b(more expensive|pricier|premium|dami|beshi\s*da+m\w*)|দামি|বেশি দাম/;
const ONLY = /\b(only|just|shudhu|sudhu|sirf)\b|শুধু|শুধুমাত্র/;

/**
 * If the message refines the previous search, returns the new search settings, otherwise null.
 * `shown` is what the previous answer showed (for "cheaper ones").
 */
export function refine(message, last, shown = []) {
  if (!last) return null;
  const text = normDigits(String(message).toLowerCase());
  const q = parseQuery(message);
  const prev = cleanQuery(last);
  const isMore = MORE.test(text) && !q.terms.length;
  const isCheaper = CHEAPER.test(text);
  const isPricier = !isCheaper && PRICIER.test(text);
  const isOnly = ONLY.test(text);
  const onlyFilters = !q.terms.length && (q.color || q.minPrice != null || q.maxPrice != null);
  if (!(isMore || isCheaper || isPricier || isOnly || onlyFilters)) return null;

  const next = { ...prev, offset: 0 };
  if (isMore && !isCheaper && !isPricier && !onlyFilters) return { ...prev, offset: prev.offset + PAGE, kind: 'more' };
  const prices = shown.map((p) => p.price).filter(Number.isFinite);
  if (isCheaper) {
    if (q.maxPrice == null && prices.length) next.maxPrice = Math.min(...prices) - 1;
    next.minPrice = null;
    next.sort = 'price-desc'; // the closest cheaper ones first
  }
  if (isPricier) {
    if (q.minPrice == null && prices.length) next.minPrice = Math.max(...prices) + 1;
    next.maxPrice = null;
    next.sort = 'price-asc';
  }
  if (q.color) next.color = q.color;
  if (q.maxPrice != null) next.maxPrice = q.maxPrice;
  if (q.minPrice != null) next.minPrice = q.minPrice;
  if (q.terms.length && isOnly) next.terms = [...new Set([...prev.terms, ...q.terms])];
  else if (q.terms.length) return null; // a new product: new search
  return { ...next, kind: isCheaper ? 'cheaper' : isPricier ? 'pricier' : 'filter' };
}

// Does the message ask to see products? (rule-based bot)
export const SHOW_WORDS = /\b(show|see|find|search|looking for|want|need|have|got|recommend|suggest|any|dekhao|dekhan|dekhte|dekhai|chai|lagbe|ache|achhe|ase|kinbo|kinte)\b|দেখাও|দেখান|দেখি|চাই|লাগবে|আছে|কিনব|কিনতে/;
