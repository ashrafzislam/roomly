import { Router } from 'express';
import Product from '../models/Product.js';
import { parseQuery, search, refine, cleanQuery, loadCatalog, card, SHOW_WORDS, PAGE } from '../chat/search.js';

const router = Router();

function shopInfo() {
  return {
    name: process.env.SHOP_NAME || 'Roomly',
    deliveryDhaka: Number(process.env.DELIVERY_DHAKA || 70),
    deliveryOutside: Number(process.env.DELIVERY_OUTSIDE || 130),
    bkash: process.env.BKASH_NUMBER || '01XXXXXXXXX',
    nagad: process.env.NAGAD_NUMBER || '01XXXXXXXXX',
  };
}

const tk = (n) => `৳${Number(n).toLocaleString('en-IN')}`;

function productLine(p) {
  return `- ${p.name} | category: ${p.category} | price: ${p.price} BDT | stock: ${p.stock}` +
    (p.colors?.length ? ` | colors: ${p.colors.join(', ')}` : '') +
    (p.sizes?.length ? ` | sizes: ${p.sizes.join(', ')}` : '') +
    (p.dimensions ? ` | size: ${p.dimensions}` : '') +
    (p.description ? ` | ${p.description}` : '');
}

// The cards shown for a search (the matches, or the closest alternatives when nothing matched)
// and the search settings the next follow-up ("cheaper ones", "show more") continues from.
function shownOf(result) {
  if (result.products.length || !result.alternatives) return { products: result.products, query: result.query };
  return { products: result.alternatives.products, query: result.alternatives.query };
}

// ---------- Option 1: Gemini with a search_products tool ----------
function searchTool(categories) {
  return {
    functionDeclarations: [{
      name: 'search_products',
      description: 'Searches the shop\'s real product database. Call it whenever the customer wants to see, find, browse or compare products, '
        + 'asks what is available, or asks for the price or stock of a kind of product. Product cards with photos are shown to the customer '
        + 'under your reply automatically. Never mention a product that this tool did not return.',
      parameters: {
        type: 'OBJECT',
        properties: {
          keywords: { type: 'STRING', description: 'What the customer is looking for, translated to simple English words (e.g. সোফা -> "sofa", "kom daamer bati" -> "lamp", "pitoler jinish" -> "brass"). Leave empty to search everything.' },
          category: { type: 'STRING', description: 'Only if the customer clearly asks for a whole category.', ...(categories.length ? { enum: categories } : {}) },
          color: { type: 'STRING', description: 'Colour in English, e.g. "black" (কালো / kalo).' },
          min_price: { type: 'NUMBER', description: 'Lowest price in BDT.' },
          max_price: { type: 'NUMBER', description: 'Highest price in BDT ("under 10000", "১০ হাজারের মধ্যে").' },
          sort: { type: 'STRING', enum: ['relevance', 'price-asc', 'price-desc'], description: 'price-asc for cheap / budget / kom dam, price-desc for premium / dami.' },
          refine_previous: { type: 'BOOLEAN', description: 'true when the customer refines the previous search ("cheaper ones", "only black", "under 5000?"): the previous search is kept and only the given fields change.' },
          cheaper: { type: 'BOOLEAN', description: 'true for "cheaper ones" / "aro kom dame": shows products cheaper than the ones just shown.' },
          more_expensive: { type: 'BOOLEAN', description: 'true for "more expensive / better ones".' },
          show_more: { type: 'BOOLEAN', description: 'true for "show more" / "aro dekhao": the next page of the previous search.' },
        },
      },
    }],
  };
}

// Turns Gemini's tool arguments into search settings (keywords go through the same parser as the rule-based bot)
function queryFromArgs(args, last, lastShown) {
  const prev = last ? cleanQuery(last) : null;
  if (args.show_more && prev) return { ...prev, offset: prev.offset + PAGE };
  const parsed = parseQuery(args.keywords || '');
  const fresh = {
    terms: parsed.terms,
    color: args.color ? parseQuery(args.color).color || String(args.color) : parsed.color,
    category: args.category || '',
    minPrice: args.min_price ?? parsed.minPrice,
    maxPrice: args.max_price ?? parsed.maxPrice,
    sort: ['price-asc', 'price-desc'].includes(args.sort) ? args.sort : parsed.sort,
    offset: 0,
  };
  if (!(args.refine_previous || args.cheaper || args.more_expensive) || !prev) return fresh;
  const next = { ...prev, offset: 0 };
  if (fresh.terms.length) next.terms = [...new Set([...prev.terms, ...fresh.terms])];
  for (const k of ['color', 'category', 'sort']) if (fresh[k]) next[k] = fresh[k];
  if (fresh.minPrice != null) next.minPrice = fresh.minPrice;
  if (fresh.maxPrice != null) next.maxPrice = fresh.maxPrice;
  const prices = lastShown.map((p) => p.price);
  if (args.cheaper && prices.length && args.max_price == null) Object.assign(next, { maxPrice: Math.min(...prices) - 1, minPrice: null, sort: 'price-desc' });
  if (args.more_expensive && prices.length && args.min_price == null) Object.assign(next, { minPrice: Math.max(...prices) + 1, maxPrice: null, sort: 'price-asc' });
  return next;
}

// What Gemini sees from a search (it writes the reply around these real results)
function toolResult(result) {
  const brief = (c) => ({ name: c.name, price_bdt: c.price, stock: c.stock, category: c.category, colors: c.colors, has_3d_and_ar: c.has3D });
  if (result.products.length) {
    return { found: result.total, shown: result.products.map(brief), more_available: result.hasMore, words_not_sold: result.unknown };
  }
  if (result.total && result.query.offset) return { found: result.total, shown: [], note: 'No more results for this search.' };
  return {
    found: 0,
    words_not_sold: result.unknown,
    shop_categories: result.categories,
    closest_alternatives: result.alternatives
      ? { why: { price: 'nothing in that price range; these ignore the price', color: 'nothing in that colour; these are other colours', 'color+price': 'nothing in that colour and price; these ignore both', words: 'no exact match; these match part of the request', category: 'nothing in that category; these are from other categories', none: 'nothing similar; these are popular products' }[result.alternatives.reason], shown: result.alternatives.products.map(brief) }
      : null,
  };
}

async function askGemini({ messages, catalog, focusProduct, last }) {
  const shop = shopInfo();
  const categories = [...new Set(catalog.map((p) => p.category))].sort();
  const lastShown = last ? shownOf(search(catalog, last)).products : [];
  const system = `You are the friendly sales assistant of "${shop.name}" (tagline: "See it in your room before you buy."), an online shop in Bangladesh where every product can be seen in 3D and AR.
Reply in the same language the customer uses: Bangla (বাংলা), English, or Banglish (Bangla written in English letters).
Keep answers short (1-3 sentences). Only use the facts below and the results of search_products. If you don't know, say the seller will reply soon.
Never invent products, prices or stock. To talk about products, call search_products first; the cards with photos appear under your reply, so don't repeat every price, just help the customer choose.
If a search finds nothing, say so honestly and suggest the closest alternatives or the shop's categories from the tool result.

Shop rules:
- Delivery charge: ${shop.deliveryDhaka} BDT inside Dhaka, ${shop.deliveryOutside} BDT outside Dhaka. Delivery takes 1-3 days in Dhaka, 3-5 days outside.
- Payment: Cash on delivery, bKash (${shop.bkash}) or Nagad (${shop.nagad}). For bKash/Nagad, the customer sends money and enters the transaction ID at checkout.
- Returns: within 3 days if the product is damaged or wrong.
- Every product page has a 3D view: drag to rotate, scroll to zoom, and "View in your room" (AR) on phones.
- Categories: ${categories.join(', ')}.
${focusProduct ? `\nThe customer is looking at this product right now:\n${productLine(focusProduct)}\n` : ''}${last ? `\nPrevious search: ${JSON.stringify(cleanQuery(last))}. It showed: ${lastShown.map((p) => `${p.name} (${p.price} BDT)`).join(', ') || 'nothing'}.\n` : ''}`;

  const contents = messages.slice(-10).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(m.content).slice(0, 1500) }],
  }));
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  let shown = null;

  for (let turn = 0; turn < 3; turn++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        tools: [searchTool(categories)],
        // last turn: no more tool calls, just write the answer
        toolConfig: { functionCallingConfig: { mode: turn < 2 ? 'AUTO' : 'NONE' } },
        generationConfig: { temperature: 0.4, maxOutputTokens: 500 },
      }),
    });
    if (!res.ok) throw new Error(`Gemini error ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = await res.json();
    const content = data.candidates?.[0]?.content;
    const parts = content?.parts || [];
    const calls = parts.filter((p) => p.functionCall);
    if (!calls.length) {
      const text = parts.map((p) => p.text || '').join('').trim();
      if (!text) throw new Error('Empty Gemini response');
      return { reply: text, products: shown?.products || [], search: shown?.query || null };
    }
    contents.push(content); // keeps Gemini's thought signatures, which function calling needs
    const responses = [];
    for (const { functionCall } of calls) {
      if (functionCall.name !== 'search_products') {
        responses.push({ functionResponse: { name: functionCall.name, response: { error: 'Unknown tool' } } });
        continue;
      }
      const q = queryFromArgs(functionCall.args || {}, shown?.query || last, shown?.products || lastShown);
      const result = search(catalog, q);
      shown = shownOf(result);
      responses.push({ functionResponse: { name: 'search_products', response: toolResult(result) } });
    }
    contents.push({ role: 'user', parts: responses });
  }
  throw new Error('Gemini did not answer');
}

// ---------- Option 2: rule-based fallback (works with no API key) ----------
const has = (text, words) => words.some((w) => text.includes(w));

// Words for replies. Bangla names for the common search words; anything else is shown as typed.
const BN = {
  sofa: 'সোফা', chair: 'চেয়ার', table: 'টেবিল', bed: 'খাট', cabinet: 'আলমারি', shelf: 'শেলফ', lamp: 'বাতি', clock: 'ঘড়ি', watch: 'হাতঘড়ি',
  plant: 'গাছ', vase: 'ফুলদানি', pot: 'হাঁড়ি-পাতিল', basket: 'ঝুড়ি', mirror: 'আয়না', box: 'বাক্স', painting: 'ছবি', pillow: 'বালিশ', camera: 'ক্যামেরা',
  shoe: 'জুতা', sunglasses: 'চশমা', toy: 'খেলনা', tool: 'যন্ত্রপাতি', bowl: 'বাটি-থালা', statue: 'মূর্তি', candle: 'মোমদানি', brass: 'পিতলের',
  wood: 'কাঠের', leather: 'চামড়ার', furniture: 'আসবাব', kitchen: 'রান্নাঘরের জিনিস', decor: 'সাজসজ্জা', garden: 'বাগানের জিনিস', collectible: 'অ্যান্টিক',
  black: 'কালো', white: 'সাদা', grey: 'ধূসর', brown: 'বাদামি', red: 'লাল', blue: 'নীল', green: 'সবুজ', gold: 'সোনালি', beige: 'বেইজ', pink: 'গোলাপি', yellow: 'হলুদ', purple: 'বেগুনি',
};
const EN = { wood: 'wooden', brass: 'brass', leather: 'leather', collectible: 'antique', kitchen: 'kitchen', decor: 'decor', garden: 'garden', tool: 'tool' };
const UNCOUNTABLE = /(furniture|decor|storage|brass|kitchen|garden|ware)$/;

function label(q, bangla, n = 2) {
  const words = [q.color, ...q.terms].filter(Boolean);
  if (bangla) return words.length ? words.map((w) => BN[w] || w).join(' ') : 'পণ্য';
  if (!words.length) return n === 1 ? 'product' : 'products';
  const text = words.map((w) => EN[w] || w).join(' ');
  if (n === 1 || UNCOUNTABLE.test(text)) return text;
  if (/(s|sh|ch|x)$/.test(text)) return `${text}es`;
  return /[^aeiou]y$/.test(text) ? `${text.slice(0, -1)}ies` : `${text}s`;
}
function priceText(q, bangla, kind) {
  // "cheaper ones" searches below the cheapest shown price, so say "cheaper than ৳3,400", not "under ৳3,399"
  if (kind === 'cheaper' && q.maxPrice != null && q.minPrice == null) return bangla ? ` ${tk(q.maxPrice + 1)}-এর চেয়ে কম দামে` : ` cheaper than ${tk(q.maxPrice + 1)}`;
  if (kind === 'pricier' && q.minPrice != null && q.maxPrice == null) return bangla ? ` ${tk(q.minPrice - 1)}-এর বেশি দামে` : ` over ${tk(q.minPrice - 1)}`;
  if (q.minPrice != null && q.maxPrice != null) return bangla ? ` ${tk(q.minPrice)} থেকে ${tk(q.maxPrice)}-এর মধ্যে` : ` between ${tk(q.minPrice)} and ${tk(q.maxPrice)}`;
  // 3399 (set by "cheaper ones") reads better as "under ৳3,400"
  if (q.maxPrice != null) {
    if ((q.maxPrice + 1) % 100 === 0) return bangla ? ` ${tk(q.maxPrice + 1)}-এর কম দামে` : ` under ${tk(q.maxPrice + 1)}`;
    return bangla ? ` ${tk(q.maxPrice)}-এর মধ্যে` : ` under ${tk(q.maxPrice)}`;
  }
  if (q.minPrice != null) return bangla ? ` ${tk(q.minPrice)}-এর বেশি দামে` : ` over ${tk(q.minPrice)}`;
  return '';
}

// Reply text for a search result, in Bangla or English
function searchReply(result, bangla, kind) {
  const q = result.query;
  const price = priceText(q, bangla, kind);
  if (result.products.length) {
    const n = result.products.length;
    const what = label(q, bangla, n);
    const more = result.hasMore ? (bangla ? ' আরো দেখতে লিখুন "আরো দেখাও"।' : ' Say "show more" to see more.') : '';
    const unknown = result.unknown.length ? (bangla ? ` ("${result.unknown.join(', ')}" আমাদের কাছে নেই।)` : ` (We don't have "${result.unknown.join(', ')}".)`) : '';
    const head = bangla
      ? `${q.offset ? 'আরো ' : ''}${what}${price} — ${n}টি পেয়েছি:`
      : `${n === 1 ? 'Here is' : 'Here are'} ${n}${q.offset ? ' more' : ''} ${what}${price}:`;
    return head + unknown + more;
  }
  if (result.total && q.offset) return bangla ? 'এই খোঁজে আর কোনো পণ্য নেই।' : "That's everything I have for this search.";

  const what = label(q, bangla);
  const alt = result.alternatives;
  const cats = result.categories.join(', ');
  if (!alt || alt.reason === 'none') {
    const missing = result.unknown.length ? `"${result.unknown.join(', ')}"` : what;
    return bangla
      ? `দুঃখিত, ${missing}${price} আমাদের কাছে নেই। আমাদের ক্যাটাগরি: ${cats}। কিছু জনপ্রিয় পণ্য:`
      : `Sorry, we don't have ${missing}${price}. We sell: ${cats}. Some popular picks:`;
  }
  const noColor = label({ ...q, color: '' }, bangla);
  const lines = {
    price: kind === 'cheaper'
      ? (bangla ? `দুঃখিত, এর চেয়ে কম দামের ${what} নেই। সবচেয়ে কম দামের গুলো:` : `Sorry, there are no cheaper ${what}. These are the lowest priced:`)
      : (bangla ? `দুঃখিত, ${what}${price} নেই। সবচেয়ে কাছের দামের গুলো:` : `Sorry, no ${what}${price}. The closest prices:`),
    color: bangla ? `দুঃখিত, ${BN[q.color] || q.color} রঙের ${noColor} নেই। অন্য রঙে আছে:` : `Sorry, no ${q.color} ${noColor}. Here they are in other colours:`,
    'color+price': bangla ? `দুঃখিত, ${what}${price} নেই। কাছাকাছি গুলো:` : `Sorry, no ${what}${price}. The closest ones:`,
    words: bangla ? `হুবহু "${what}" পাইনি, কাছাকাছি গুলো:` : `No exact match for ${what}. The closest ones:`,
    category: bangla ? 'এই ক্যাটাগরিতে পাইনি, অন্য ক্যাটাগরিতে আছে:' : 'Not in that category, but these are close:',
  };
  return lines[alt.reason];
}

function searchAnswer(catalog, q, bangla, kind) {
  const result = search(catalog, q);
  const shown = shownOf(result);
  return { reply: searchReply(result, bangla, kind), products: shown.products, search: shown.query };
}

function ruleBasedReply({ message, catalog, focusProduct, last }) {
  const shop = shopInfo();
  const text = message.toLowerCase();
  // Banglish: whole words only ("chai" must not match "chair")
  const bangla = /[ঀ-৿]/.test(message) ||
    /\b(koto|ache|achhe|ase|dam|daam|damer|daamer|kemon|pabo|deben|bhai|apu|vai|ki|kii|dekhao|dekhan|chai|lagbe|kom|kalo|sada|sudhu|shudhu|aro|gach|jinish|er|ta|ti|koi|kothay|nai|nei)\b/.test(text);
  const say = (reply, products = [], search = null) => ({ reply, products, search });

  if (/^(hi|hello|hey|salam|assalam|হ্যালো|সালাম|আসসালামু)/.test(text.trim()) && text.length < 25) {
    return say(bangla
      ? `আসসালামু আলাইকুম! ${shop.name}-এ স্বাগতম। কোন পণ্য খুঁজছেন? যেমন: "সোফা দেখাও" বা "১০ হাজারের মধ্যে চেয়ার"।`
      : `Hello! Welcome to ${shop.name}. What are you looking for? Try "show me sofas" or "chairs under 10000".`);
  }
  if (has(text, ['delivery', 'deliver', 'ডেলিভারি', 'charge', 'চার্জ', 'shipping'])) {
    return say(bangla
      ? `ঢাকার ভিতরে ডেলিভারি চার্জ ${shop.deliveryDhaka} টাকা (১-৩ দিন), ঢাকার বাইরে ${shop.deliveryOutside} টাকা (৩-৫ দিন)।`
      : `Delivery is ${shop.deliveryDhaka} BDT inside Dhaka (1-3 days) and ${shop.deliveryOutside} BDT outside Dhaka (3-5 days).`);
  }
  if (has(text, ['bkash', 'nagad', 'বিকাশ', 'নগদ', 'payment', 'pay ', 'পেমেন্ট', 'cod', 'cash'])) {
    return say(bangla
      ? `ক্যাশ অন ডেলিভারি, বিকাশ (${shop.bkash}) অথবা নগদ (${shop.nagad})-এ পেমেন্ট করতে পারবেন। বিকাশ/নগদে টাকা পাঠিয়ে চেকআউটে ট্রানজেকশন আইডি দিন।`
      : `You can pay cash on delivery, or by bKash (${shop.bkash}) or Nagad (${shop.nagad}). Send money, then enter the transaction ID at checkout.`);
  }
  if (has(text, ['return', 'refund', 'ফেরত', 'রিটার্ন'])) {
    return say(bangla ? 'পণ্য ভাঙা বা ভুল হলে ৩ দিনের মধ্যে ফেরত দিতে পারবেন।' : 'You can return a product within 3 days if it is damaged or wrong.');
  }

  // A product named in full ("Leather Sofa koto dam?"): answer about it and show its card
  const named = [...catalog].sort((a, b) => b.name.length - a.name.length).find((p) => text.includes(p.name.toLowerCase()));
  const asksDetail = has(text, ['stock', 'available', 'ache', 'আছে', 'size', 'color', 'colour', 'সাইজ', 'রং', 'kalar']);
  const detail = (p) => {
    if (asksDetail) {
      const extra = [
        p.colors?.length ? (bangla ? `রং: ${p.colors.join(', ')}` : `colors: ${p.colors.join(', ')}`) : '',
        p.sizes?.length ? (bangla ? `সাইজ: ${p.sizes.join(', ')}` : `sizes: ${p.sizes.join(', ')}`) : '',
      ].filter(Boolean).join(' | ');
      if (p.stock <= 0) return bangla ? `দুঃখিত, ${p.name} এখন স্টকে নেই।` : `Sorry, ${p.name} is out of stock right now.`;
      return (bangla ? `জি, ${p.name} স্টকে আছে (${p.stock}টি)। ` : `Yes, ${p.name} is in stock (${p.stock} left). `) + extra;
    }
    return bangla ? `${p.name}-এর দাম ${tk(p.price)}। স্টকে আছে ${p.stock}টি।` : `${p.name} costs ${tk(p.price)}, with ${p.stock} in stock.`;
  };
  const q = parseQuery(message);
  const browsing = /\b(show|see|find|search|dekhao|dekhan|options)\b|দেখাও|দেখান/.test(text);
  // a full product name with a price/stock question; "leather sofa dekhao" or "leather sofa over 40000" is a search instead
  if (named && !browsing && q.minPrice == null && q.maxPrice == null && !q.sort) return say(detail(named).trim(), [card(named)]);

  // Follow-ups to the previous search: "cheaper ones", "show more", "only black", "under 5000?"
  if (last) {
    const lastShown = shownOf(search(catalog, last)).products;
    const next = refine(message, last, lastShown);
    if (next) return searchAnswer(catalog, next, bangla, next.kind);
  }

  const wantsList = has(text, ['product', 'products', 'ki ki', 'কি কি', 'পণ্য', 'list', 'what do you sell', 'what do you have']);
  const filters = q.terms.length || q.color || q.minPrice != null || q.maxPrice != null || q.sort;
  if (filters || wantsList) return searchAnswer(catalog, q, bangla, 'search');
  if (has(text, ['3d', 'rotate', ' ar ', 'ar view', 'in my room', 'ঘুরিয়ে'])) {
    return say(bangla
      ? 'প্রতিটি পণ্যের পেজে 3D ভিউ আছে: টেনে ঘোরান, জুম করুন। মোবাইলে "View in your room" চাপলে নিজের ঘরে দেখতে পারবেন।'
      : 'Every product page has a 3D view: drag to rotate and scroll to zoom. On a phone, tap "View in your room" to see it in AR.');
  }
  if (focusProduct) return say(detail(focusProduct).trim(), [card(focusProduct)]);
  // "kichu dekhao", "show me something": popular products
  if (SHOW_WORDS.test(text)) return searchAnswer(catalog, q, bangla, 'search');
  return say(bangla
    ? 'দুঃখিত, বুঝতে পারিনি। কোন পণ্য খুঁজছেন লিখুন (যেমন "সোফা দেখাও"), অথবা দাম, ডেলিভারি বা পেমেন্ট নিয়ে জিজ্ঞেস করুন।'
    : "Sorry, I didn't get that. Tell me what you're looking for (e.g. \"show me lamps\"), or ask about price, delivery or payment.");
}

// POST /api/chat  { messages: [{role:'user'|'assistant', content}], productId?, lastSearch? }
//   -> { reply, products: [{ id, name, price, stock, thumbnail, has3D, hasAR, ... }] (max 6), search, source }
// lastSearch is the `search` of the previous answer, for follow-ups like "cheaper ones" or "show more".
router.post('/', async (req, res) => {
  try {
    const messages = (Array.isArray(req.body.messages) ? req.body.messages : [])
      .filter((m) => m && typeof m.content === 'string' && m.content.trim())
      .slice(-20);
    const last = messages[messages.length - 1];
    if (!last || last.role !== 'user') return res.status(400).json({ message: 'Message is required' });
    const message = last.content.slice(0, 500);
    const lastSearch = req.body.lastSearch && typeof req.body.lastSearch === 'object' ? cleanQuery(req.body.lastSearch) : null;

    const catalog = await loadCatalog();
    const productId = String(req.body.productId || '');
    const focusProduct = /^[a-f0-9]{24}$/i.test(productId)
      ? catalog.find((p) => p._id.toString() === productId) || (await Product.findById(productId).lean())
      : null;

    if (process.env.GEMINI_API_KEY) {
      try {
        const out = await askGemini({ messages, catalog, focusProduct, last: lastSearch });
        return res.json({ ...out, search: out.search || lastSearch, source: 'ai' });
      } catch (err) {
        console.error(err.message); // fall back to rules below
      }
    }
    const out = ruleBasedReply({ message, catalog, focusProduct, last: lastSearch });
    res.json({ ...out, search: out.search || lastSearch, source: 'rules' });
  } catch (err) {
    console.error('Chat failed:', err.message);
    res.status(500).json({ message: 'The assistant is busy, please try again' });
  }
});

export default router;
