// Product names, descriptions, prices and stock for Poly Haven products, drafted by a local LLM
// (Ollama, default qwen2.5-coder:14b via ask-ollama.mjs, ~12 products per call) and validated here.
// Colours and sizes stay from the reference list, because they must match what the 3D model shows.
// Results go to server/src/catalog-copy.json, which catalog.js merges over the reference entries.
// Run BEFORE polyhaven.mjs for a batch, because photo file names come from the product name.
//   node catalog-copy.mjs <start> <count> [--force]
// Prompts are saved in tools/prompts/, raw answers in tools/out/ (both git-ignored).
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { reference } from '../server/src/catalog.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, 'server/src/catalog-copy.json');
const INFO = join(ROOT, 'tools/.cache/polyhaven/models.json'); // Poly Haven /assets?type=models (cached)
const PROMPTS = join(ROOT, 'tools/prompts');
const RAW = join(ROOT, 'tools/out');
const GROUP = 12;
for (const d of [PROMPTS, RAW]) mkdirSync(d, { recursive: true });
const copy = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
const info = JSON.parse(readFileSync(INFO, 'utf8'));

const lo = (p) => Math.round((p * 0.75) / 100) * 100;
const hi = (p) => Math.round((p * 1.3) / 100) * 100;

// real brand names must not appear in our listings
const BRANDS = /\b(casio|rolex|seiko|ikea|nike|adidas|puma|sony|samsung|apple|philips|bosch|makita|dewalt|stanley|black ?& ?decker|leica|nikon|canon|kodak|polaroid|zippo|walkman|thermos|pyrex|tupperware|le creuset|singer|hatil|otobi|regal)\b/i;

const SYSTEM = 'You write product listings for an online furniture and home shop in Bangladesh. Answer with JSON only.';

function line(ref) {
  const ph = info[ref.ph] || { name: ref.name };
  const d = (ph.dimensions || []).map((n) => Math.round(n / 10));
  return `- id "${ref.ph}": ${ph.name.replace(/\s*\d+$/, '')} (${ref.category}); tags: ${(ph.tags || []).slice(0, 6).join(', ')}` +
    `${d.length ? `; about ${d[0]}x${d[1]}x${d[2]} cm` : ''}; fair price ${lo(ref.price)}-${hi(ref.price)} BDT`;
}

function promptFor(refs) {
  return [
    'Write a shop listing for each product below.',
    ...refs.map(line),
    '',
    'Return JSON: {"products": [{"id": same id, "name": 2-5 words, no numbers or codes, all names different,',
    ' "description": 2-3 plain sentences about look, material and how to use it at home (do not start with "Elevate", "Introducing" or "Discover"; no brand names),',
    ' "price": whole BDT number inside the fair price range, "stock": 1-40, fewer for big furniture}]}',
  ].join('\n');
}

function validate(j, ref, used) {
  const errors = [];
  const name = String(j?.name || '').trim().replace(/\s+/g, ' ');
  if (!/^[A-Za-z][A-Za-z '&(),.-]{2,44}$/.test(name)) errors.push('name format');
  if (/\b\d+\b|_/.test(name)) errors.push('name has a code');
  const words = name.split(' ').length;
  if (words < 2 || words > 6) errors.push('name length');
  if (used.has(name.toLowerCase())) errors.push('duplicate name');
  const description = String(j?.description || '').trim().replace(/\s+/g, ' ');
  const sentences = description.split(/(?<=[.!?])\s+/).filter(Boolean).length;
  if (sentences < 2 || sentences > 3 || description.length < 70 || description.length > 420) errors.push('description');
  if (/polyhaven|poly haven|3d model|cc0|render/i.test(description)) errors.push('mentions source');
  if (/^(elevate|introducing|discover)\b/i.test(description)) errors.push('stock opener');
  if (BRANDS.test(name) || BRANDS.test(description)) errors.push('brand name');
  const price = Math.round(Number(j?.price) / 50) * 50;
  if (!(price >= lo(ref.price) && price <= hi(ref.price))) errors.push(`price ${j?.price}`);
  const stock = Math.round(Number(j?.stock));
  if (!(stock >= 1 && stock <= 40)) errors.push('stock');
  const title = name.replace(/\b\w/g, (c) => c.toUpperCase());
  return { errors, value: { name: title, description, price, stock, colors: ref.colors || [], sizes: ref.sizes || [] } };
}

// One Ollama call for a group of products -> { id: answer }
function ask(refs, tag) {
  const promptFile = join(PROMPTS, `${tag}.md`);
  const outFile = join(RAW, `${tag}.json`);
  writeFileSync(promptFile, promptFor(refs));
  const r = spawnSync(process.execPath, [join(ROOT, 'tools/ask-ollama.mjs'), '--json', '--system', SYSTEM, '--in', promptFile, '--out', outFile], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error((r.stderr || r.stdout).trim().slice(0, 200));
  const parsed = JSON.parse(readFileSync(outFile, 'utf8'));
  const list = Array.isArray(parsed) ? parsed : parsed.products || [];
  return Object.fromEntries(list.filter((x) => x && x.id).map((x) => [String(x.id), x]));
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const start = Number(args[0] || 0);
const items = reference.filter((p) => p.ph).slice(start, start + Number(args[1] || 999)).filter((p) => force || !copy[p.ph]);
const used = new Set(Object.entries(copy).filter(([id]) => !items.some((p) => p.ph === id)).map(([, c]) => c.name.toLowerCase()));
let llm = 0, fallback = 0, calls = 0;

for (let g = 0; g < items.length; g += GROUP) {
  let todo = items.slice(g, g + GROUP);
  const reasons = {};
  for (let attempt = 0; attempt < 2 && todo.length; attempt++) {
    let answers = {};
    try { answers = ask(todo, `copy-${start + g}-${attempt}`); calls++; } catch (err) { console.log(`  Ollama call failed: ${err.message}`); }
    const failed = [];
    for (const ref of todo) {
      const v = validate(answers[ref.ph], ref, used);
      if (v.errors.length) { reasons[ref.ph] = answers[ref.ph] ? v.errors.join(', ') : 'missing'; failed.push(ref); continue; }
      copy[ref.ph] = { ...v.value, by: 'qwen2.5-coder:14b' };
      used.add(v.value.name.toLowerCase());
      llm++;
      console.log(`${ref.ph}: ${v.value.name} · ৳${v.value.price}`);
    }
    todo = failed; // retry only the ones that failed validation
  }
  for (const ref of todo) {
    copy[ref.ph] = { name: ref.name, description: ref.description, price: ref.price, stock: ref.stock, colors: ref.colors || [], sizes: ref.sizes || [], by: 'reference', why: reasons[ref.ph] };
    used.add(ref.name.toLowerCase());
    fallback++;
    console.log(`${ref.ph}: ${ref.name} · ৳${ref.price} · reference (${reasons[ref.ph]})`);
  }
  writeFileSync(OUT, JSON.stringify(copy, null, 1));
}
console.log(`\n${llm} drafted by Ollama in ${calls} call(s), ${fallback} kept from the reference list`);
