import { Router } from 'express';
import Product from '../models/Product.js';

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

function productLine(p) {
  return `- ${p.name} | category: ${p.category} | price: ${p.price} BDT | stock: ${p.stock}` +
    (p.colors?.length ? ` | colors: ${p.colors.join(', ')}` : '') +
    (p.sizes?.length ? ` | sizes: ${p.sizes.join(', ')}` : '') +
    (p.dimensions ? ` | size: ${p.dimensions}` : '') +
    (p.description ? ` | ${p.description}` : '');
}

// ---------- Option 1: Gemini LLM ----------
async function askGemini(messages, products, focusProduct) {
  const shop = shopInfo();
  const system = `You are the friendly sales assistant of "${shop.name}" (tagline: "See it in your room before you buy."), an online shop in Bangladesh where every product can be seen in 3D and AR.
Reply in the same language the customer uses: Bangla (বাংলা), English, or Banglish (Bangla written in English letters).
Keep answers short (1-4 sentences). Only use the facts below. If you don't know, say the seller will reply soon.
Never invent products, prices or stock.

Shop rules:
- Delivery charge: ${shop.deliveryDhaka} BDT inside Dhaka, ${shop.deliveryOutside} BDT outside Dhaka. Delivery takes 1-3 days in Dhaka, 3-5 days outside.
- Payment: Cash on delivery, bKash (${shop.bkash}) or Nagad (${shop.nagad}). For bKash/Nagad, the customer sends money and enters the transaction ID at checkout.
- Returns: within 3 days if the product is damaged or wrong.
- Every product page has a 3D view: drag to rotate, scroll to zoom, and "View in your room" (AR) on phones.
${focusProduct ? `\nThe customer is currently looking at: ${focusProduct.name}\n` : ''}
Products in stock right now:
${products.map(productLine).join('\n')}`;

  const contents = messages.slice(-10).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(m.content).slice(0, 1000) }],
  }));

  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { temperature: 0.4, maxOutputTokens: 400 },
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim();
  if (!text) throw new Error('Empty Gemini response');
  return text;
}

// ---------- Option 2: rule-based fallback (works with no API key) ----------
const has = (text, words) => words.some((w) => text.includes(w));

function ruleBasedReply(message, products, focusProduct) {
  const shop = shopInfo();
  const text = message.toLowerCase();
  const bangla = /[ঀ-৿]/.test(message) ||
    has(text, ['koto', 'ache', 'dam', 'kemon', 'pabo', 'deben', 'bhai', 'apu', 'ki ']);

  const found =
    products.find((p) => text.includes(p.name.toLowerCase())) ||
    products.find((p) => p.name.toLowerCase().split(' ').some((w) => w.length > 3 && text.includes(w))) ||
    focusProduct;

  if (/^(hi|hello|hey|salam|assalam|হ্যালো|সালাম|আসসালামু)/.test(text.trim()) && text.length < 25) {
    return bangla
      ? `আসসালামু আলাইকুম! ${shop.name}-এ স্বাগতম। কোন পণ্য সম্পর্কে জানতে চান?`
      : `Hello! Welcome to ${shop.name}. Which product would you like to know about?`;
  }
  if (has(text, ['delivery', 'deliver', 'ডেলিভারি', 'charge', 'চার্জ', 'shipping'])) {
    return bangla
      ? `ঢাকার ভিতরে ডেলিভারি চার্জ ${shop.deliveryDhaka} টাকা (১-৩ দিন), ঢাকার বাইরে ${shop.deliveryOutside} টাকা (৩-৫ দিন)।`
      : `Delivery is ${shop.deliveryDhaka} BDT inside Dhaka (1-3 days) and ${shop.deliveryOutside} BDT outside Dhaka (3-5 days).`;
  }
  if (has(text, ['bkash', 'nagad', 'বিকাশ', 'নগদ', 'payment', 'pay', 'পেমেন্ট', 'cod', 'cash'])) {
    return bangla
      ? `ক্যাশ অন ডেলিভারি, বিকাশ (${shop.bkash}) অথবা নগদ (${shop.nagad})-এ পেমেন্ট করতে পারবেন। বিকাশ/নগদে টাকা পাঠিয়ে চেকআউটে ট্রানজেকশন আইডি দিন।`
      : `You can pay cash on delivery, or by bKash (${shop.bkash}) or Nagad (${shop.nagad}). Send money, then enter the transaction ID at checkout.`;
  }
  if (has(text, ['return', 'refund', 'ফেরত', 'রিটার্ন'])) {
    return bangla
      ? 'পণ্য ভাঙা বা ভুল হলে ৩ দিনের মধ্যে ফেরত দিতে পারবেন।'
      : 'You can return a product within 3 days if it is damaged or wrong.';
  }
  if (has(text, ['3d', 'rotate', ' ar ', 'ar view', 'in my room', 'ঘুরিয়ে'])) {
    return bangla
      ? 'প্রতিটি পণ্যের পেজে 3D ভিউ আছে: মাউস দিয়ে টেনে ঘোরান, স্ক্রল করে জুম করুন। মোবাইলে "View in your room" চাপলে নিজের ঘরে দেখতে পারবেন।'
      : 'Every product page has a 3D view: drag to rotate and scroll to zoom. On a phone, tap "View in your room" to see it in AR.';
  }
  if (found) {
    if (has(text, ['stock', 'available', 'ache', 'আছে', 'size', 'color', 'colour', 'সাইজ', 'রং', 'kalar'])) {
      const extra = [
        found.colors?.length ? (bangla ? `রং: ${found.colors.join(', ')}` : `colors: ${found.colors.join(', ')}`) : '',
        found.sizes?.length ? (bangla ? `সাইজ: ${found.sizes.join(', ')}` : `sizes: ${found.sizes.join(', ')}`) : '',
      ].filter(Boolean).join(' | ');
      if (found.stock <= 0) {
        return bangla ? `দুঃখিত, ${found.name} এখন স্টকে নেই।` : `Sorry, ${found.name} is out of stock right now.`;
      }
      return bangla
        ? `জি, ${found.name} স্টকে আছে (${found.stock}টি)। ${extra}`
        : `Yes, ${found.name} is in stock (${found.stock} left). ${extra}`;
    }
    return bangla
      ? `${found.name}-এর দাম ${found.price} টাকা। স্টকে আছে ${found.stock}টি। ${found.description || ''}`
      : `${found.name} costs ${found.price} BDT, with ${found.stock} in stock. ${found.description || ''}`;
  }
  if (has(text, ['product', 'products', 'ki ki', 'কি কি', 'পণ্য', 'list', 'show'])) {
    const list = products.slice(0, 6).map((p) => `${p.name} (${p.price}৳)`).join(', ');
    return bangla ? `আমাদের পণ্য: ${list}` : `Our products: ${list}`;
  }
  return bangla
    ? 'দুঃখিত, বুঝতে পারিনি। পণ্যের নাম, দাম, ডেলিভারি বা পেমেন্ট নিয়ে জিজ্ঞেস করুন। বিক্রেতা শীঘ্রই উত্তর দেবেন।'
    : "Sorry, I didn't get that. Ask me about a product, price, delivery or payment. The seller will also reply soon.";
}

// POST /api/chat  { messages: [{role:'user'|'assistant', content}], productId? }
router.post('/', async (req, res) => {
  try {
    const messages = Array.isArray(req.body.messages) ? req.body.messages : [];
    const last = messages[messages.length - 1];
    if (!last || last.role !== 'user' || !last.content) {
      return res.status(400).json({ message: 'Message is required' });
    }
    // All products (only the fields the assistant needs), so it can answer about any of them
    const products = await Product.find()
      .select('name category price stock colors sizes description dimensions')
      .sort({ createdAt: -1 })
      .limit(300)
      .lean();
    const productId = String(req.body.productId || '');
    const focusProduct = /^[a-f0-9]{24}$/i.test(productId)
      ? products.find((p) => p._id.toString() === productId) || (await Product.findById(productId).lean())
      : null;

    if (process.env.GEMINI_API_KEY) {
      try {
        const reply = await askGemini(messages, products, focusProduct);
        return res.json({ reply, source: 'ai' });
      } catch (err) {
        console.error(err.message); // fall back to rules below
      }
    }
    res.json({ reply: ruleBasedReply(last.content, products, focusProduct), source: 'rules' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
