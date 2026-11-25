#!/usr/bin/env node
// Send a simple, bulk task to Ollama (local or cloud) instead of using Claude tokens.
//
// Usage:
//   node tools/ask-ollama.mjs "Write a 2-sentence description of a walnut coffee table"
//   node tools/ask-ollama.mjs --in tools/prompts/descriptions.md --out tools/out/descriptions.json --json
//   node tools/ask-ollama.mjs --model gpt-oss:120b-cloud "..."
//
// Options:
//   --model <name>   Ollama model (default: $OLLAMA_MODEL or qwen2.5-coder:14b)
//   --system <text>  System instruction
//   --in <file>      Read the prompt from a file (appended after any prompt text)
//   --out <file>     Write the answer to a file and print only a short summary (saves Claude tokens)
//   --json           Ask for JSON output and check that it parses
//   --host <url>     Ollama URL (default: $OLLAMA_HOST or http://localhost:11434)
//
// NEVER send secrets (.env values, passwords, API keys, customer data) to a cloud model.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const args = process.argv.slice(2);
const opts = { model: process.env.OLLAMA_MODEL || 'qwen2.5-coder:14b', host: process.env.OLLAMA_HOST || 'http://localhost:11434' };
const promptParts = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--model') opts.model = args[++i];
  else if (a === '--system') opts.system = args[++i];
  else if (a === '--in') opts.in = args[++i];
  else if (a === '--out') opts.out = args[++i];
  else if (a === '--host') opts.host = args[++i];
  else if (a === '--json') opts.json = true;
  else promptParts.push(a);
}
if (opts.in) promptParts.push(readFileSync(opts.in, 'utf8'));
const prompt = promptParts.join('\n\n').trim();
if (!prompt) {
  console.error('No prompt given. Example: node tools/ask-ollama.mjs "Say hello"');
  process.exit(1);
}
if (/MONGO_URI|JWT_SECRET|API_KEY|mongodb\+srv:\/\//i.test(prompt)) {
  console.error('Refusing to send: the prompt looks like it contains secrets.');
  process.exit(1);
}

const host = opts.host.startsWith('http') ? opts.host : `http://${opts.host}`;
const messages = [];
if (opts.system) messages.push({ role: 'system', content: opts.system });
messages.push({ role: 'user', content: prompt });

const started = Date.now();
let res;
try {
  res = await fetch(`${host}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: opts.model,
      messages,
      stream: false,
      ...(opts.json ? { format: 'json' } : {}),
      options: { temperature: 0.4 },
    }),
  });
} catch (err) {
  console.error(`Could not reach Ollama at ${host}. Is the Ollama app running? (${err.message})`);
  process.exit(2);
}
if (!res.ok) {
  console.error(`Ollama error ${res.status}: ${(await res.text()).slice(0, 500)}`);
  if (res.status === 404) console.error(`Model "${opts.model}" not found. Run: ollama pull ${opts.model}`);
  process.exit(3);
}
const data = await res.json();
// Remove hidden "thinking" blocks some models add
const text = (data.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();

if (opts.json) {
  try {
    JSON.parse(text);
  } catch {
    console.error('Warning: the answer is not valid JSON. Check it or run again.');
  }
}

const secs = ((Date.now() - started) / 1000).toFixed(1);
if (opts.out) {
  mkdirSync(dirname(opts.out), { recursive: true });
  writeFileSync(opts.out, text, 'utf8');
  console.log(`OK: ${opts.model} wrote ${text.length} chars to ${opts.out} in ${secs}s`);
  console.log(`Preview: ${text.slice(0, 300).replace(/\s+/g, ' ')}${text.length > 300 ? '…' : ''}`);
} else {
  console.log(text);
  console.error(`\n(${opts.model}, ${secs}s)`);
}
