# Morning report: 26 Nov 2026 (work in progress)

## ⏯ Where the work is (for "continue")
| Step | Status |
|---|---|
| 1. Fix the new theme (mobile hero, chat button, image fallbacks, serving dish) | ✅ done, commit `8cd086a` |
| 2. Go live with the new theme | ✅ done: https://showroom3d-xi.vercel.app shows the light theme and sharp images |
| 3. Poly Haven products, 4 batches (0-29, 30-59, 60-89, 90-109; batches 2-4 mixed by category since commit `de11ee8`) + 10 kept Khronos products | ✅ batch 1 + Khronos live (40 products, commit `afd6d47`) · ✅ batch 2 live (74) · ✅ batch 3 live (100) · ⏳ batch 4 (90-109) running |
| 4. Shop improvements (load more, price range, counts, sort, search, gallery, home) | ✅ live (commit `95c6359`) |
| 5. Final check and report | ⬜ not started |

### How to resume a batch (in `D:\Projects\showroom3d\tools`)
```
node catalog-copy.mjs <start> 30     # names/descriptions/prices by Ollama (qwen2.5-coder:14b), validated
node polyhaven.mjs <start> 30        # download, compress, render 2 photos, upload model to Vercel Blob
node khronos.mjs                     # the 10 kept Khronos products (once)
cd .. && npm run seed && npx vercel --prod
```
Both scripts skip products that are already done, so running them again is safe.

The full report will replace this page when the work is finished.
