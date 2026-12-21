# Lessons

- Use `nvm use 20` (source /usr/local/opt/nvm/nvm.sh) in every shell; default node is v12.
- create-next-app rejects capitalised dir names: scaffold in /tmp then copy.
- Check what AI provider/env var names the user actually has before assuming one; support their config (OpenRouter via AI_PROVIDER/OPENROUTER_*).
- Free OpenRouter vision model (nvidia/nemotron-3.5-super-vl:free) returned provider 503 "content safety screening unavailable" on every image call on 2026-12-18 (text works).
