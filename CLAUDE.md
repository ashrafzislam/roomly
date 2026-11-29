# CLAUDE.md: notes for Claude Code

## Project
Roomly (formerly Showroom3D; tagline "See it in your room before you buy."): a full-stack 3D product showroom shop for Bangladeshi Facebook sellers. **Read PRD.md** for the goals and the release plan. Work on the release marked NEXT unless the owner asks for something else.

## Owner
Ashraf, a university student on Windows. Explain steps simply, give exact commands, and ask before anything risky.

## Structure
- `client/`: React + Vite, React Three Fiber (hero), `@google/model-viewer` (product 3D/AR). Plain CSS in `src/styles.css`.
- `server/`: Express (ES modules), Mongoose models in `src/models`, routes in `src/routes`, JWT middleware in `src/middleware/auth.js`.
- `npm run dev` in the root starts both (API on 5000, web on 5173 with an /api proxy). `npm run seed` updates the demo catalogue (`server/src/catalog.js`) and never deletes real customers' orders; `npm run seed:clean` also removes the demo customer's test orders.

## Rules
- Never print or commit secrets. `server/.env` stays out of git; update `.env.example` when you add a variable.
- The server is the source of truth for prices, stock and permissions. Never trust prices sent by the client.
- Keep the AI chat grounded in database data; it must not invent products, prices or stock.
- Mobile first: check layouts at 375 px. Keep 3D lazy-loaded.
- Bangla text must render properly (the Hind Siliguri font is loaded).
- After changes: run the client build and start the server, then test the affected flow before saying it's done.
- Commit to git after each finished task with a clear message.
- Don't stop processes or delete data the owner didn't create in this session without asking.
- Atlas: the database is `showroom3d` (old name, keep it). Don't touch other databases on the cluster.
- Vercel Hobby is for testing only; tell the owner to move to Pro before taking real orders.

## Saving Claude tokens: delegate simple work to Ollama
The owner has a limited Claude plan. Use Ollama for cheap, bulk work and keep your own tokens for complex work.

**Delegate to Ollama** with `node tools/ask-ollama.mjs` (always use `--out <file>` so only a short summary comes back):
- Bulk text: product names, descriptions, prices (draft), categories, SEO titles, alt text
- Bangla translations of UI text or product text
- Drafts of README / report / policy pages (then do a quick check)
- Simple, repetitive boilerplate or test data
Example: `node tools/ask-ollama.mjs --json --in tools/prompts/batch1.md --out tools/out/batch1.json`
- Default model is local `qwen2.5-coder:14b` (runs 100% on the owner's GPU, free, unlimited, 16K context). Keep each prompt short (about 10-15 products per call). For better quality use `--model gpt-oss:120b-cloud` (free tier, limited).
- Write the prompt to a file first, ask for JSON, then validate and fix the result in code. Don't re-read long outputs in full; spot-check them.
- If Ollama isn't running or fails twice, do the task yourself and note it.

**Keep for Claude (yourself):** architecture, debugging, security, database, deployment, 3D pipeline, anything that touches many files, and final review.

**Never send to Ollama:** .env values, passwords, API keys, connection strings, or real customer data.

The owner can also start `.\claude-local.ps1` (Claude Code running on Ollama) for small tasks of their own.
