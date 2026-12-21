# PreClick todo
- [x] Node 20 via nvm, scaffold Next.js, deps
- [x] lib/verdict.ts + lib/url-heuristics.ts + tests
- [x] URL route + tab (smoke-tested without API keys)
- [x] Text/email route + tab (local heuristics + Claude)
- [x] Image route + tab (validation tested; real Claude vision call untested, needs key)
- [x] File route + tab
- [x] Rate limiting, errors, README

## Review
- 17 unit tests, tsc, eslint, `next build` clean. All four routes smoke-tested via curl without API keys.
- Not verified against real services (need keys): Claude analysis, Safe Browsing, VirusTotal.
- Rate limit is in-memory, per instance.

## UI: shadcn/ui + polish
- [x] shadcn init (base-nova, Tailwind v4) + button/card/tabs/input/textarea/label/badge/alert/progress/skeleton/separator
- [x] components/check-form.tsx (tabs, file pickers, loading skeleton, error alert)
- [x] components/verdict-card.tsx (level badge, risk bar, advice, reasons, per-source details, SHA-256)
- [x] layout metadata, dark mode via prefers-color-scheme, removed default public/ SVGs
- Verified: tsc, eslint, 17 vitest tests, `next build` clean; page served on :3000.
- Not yet checked by me visually: mobile width and dark mode.

## QR checker, history, lessons
- [x] Lessons: signal `code`s on all heuristic/VT/SB signals, lib/lessons.ts (28 lessons + AI fallback), per-warning expandable lesson in VerdictCard
- [x] QR tab: browser-side decode (jsqr), classifyQrPayload, destination shown as plain text (never a link), checked via url/text routes
- [x] History: localStorage (cap 50, label-only), /history page, per-item Save report (.txt) + Delete, Export all (JSON), Clear all with confirm
- Verified: 42 vitest tests, tsc, eslint, next build; headless-Chrome e2e: phishing QR dangerous + lessons, github QR safe, history add/delete/reload/clear, no console errors, no image data in storage.
- Not verified: Screenshot tab (free vision models down), mobile width/dark mode by eye.
