# PreClick

Check a suspicious link, message, screenshot or file *before* you click. Verdict: safe / suspicious / dangerous, with plain-English reasons.

## Setup
Requires Node 20+.
```
npm install
cp .env.example .env.local   # then add keys
npm run dev                  # http://localhost:3000
npm test
```

## API keys (all optional; missing ones disable that check)
| Variable | Used for |
|---|---|
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `AI_PROVIDER=openrouter`, `AI_TIMEOUT_MS` | Use OpenRouter instead of Anthropic for AI analysis (vision needs a vision-capable model) |
| `ANTHROPIC_API_KEY` | Claude analysis of text, URLs and screenshots (screenshots need it) |
| `SAFE_BROWSING_API_KEY` | Google Safe Browsing URL lookup |
| `VIRUSTOTAL_API_KEY` | VirusTotal URL reports and file-hash lookup (file tab needs it) |

## Privacy and safety
- QR codes are decoded in your browser; the picture is never uploaded and the address inside is never opened.
- History is saved only in your browser (localStorage): a short label plus the verdict, max 50 entries. Pasted messages are kept as a 120-character preview; images and files are never saved. Delete one or all on the History page.
- URLs are analyzed as text and never fetched.
- Images and files are held in memory only, never saved or executed. Only a file's SHA-256 goes to VirusTotal.
- Rate limit is in-memory per server instance; use a shared store if you deploy multiple instances.
- Results are likelihoods, not guarantees. AI-image detection is probabilistic.
