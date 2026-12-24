<p align="center"><img src=".github/assets/hero.png" alt="DontKenaDoxx: Telegram bot that geolocates any photo using Claude Vision and 10-category OSINT analysis" width="100%"></p>

<div align="center">

# DontKenaDoxx

**Telegram bot that geolocates any photo using Claude Vision and 10-category OSINT analysis.**

![Cloudflare Workers](https://img.shields.io/badge/-Cloudflare%20Workers-F38020?logo=cloudflare&logoColor=white)
![Telegram](https://img.shields.io/badge/-Telegram-26A5E4?logo=telegram&logoColor=white)
![Claude](https://img.shields.io/badge/-Claude%20API-D97757)
![License](https://img.shields.io/badge/license-AGPLv3%20%2B%20Commercial-00D4C8.svg)

</div>

---

## What it does

DontKenaDoxx is a Telegram bot that takes any photo and tells you where it was taken — without needing GPS metadata. It passes the image to a vision model (Claude, Gemini or GPT through the fleet's LLM gateway) with a structured OSINT prompt covering 10 categories of visual evidence (text, architecture, vehicles, vegetation, culture, and more), then returns a formatted location report with a confidence score, top 3 alternative locations, the strongest determining clues, and a privacy tip about what gave the location away. Built for anyone curious about geolocation tradecraft or wanting to understand how much a photo gives away.

## Features

- Handles compressed photos, full-res documents, and forwarded images
- 10-category OSINT analysis: text/signage, architecture, roads, vegetation, vehicles, infrastructure, culture, environment, people, brands
- Confidence scoring — explicit percentage, label, and color indicator
- Top 3 alternative locations with reasoning
- Key evidence summary — the 3 strongest determining clues
- Notable OSINT finds — any actionable specifics such as readable addresses or license plates
- Privacy tip — the one clue to crop, blur or avoid next time
- Per-user rate limiting (30s cooldown) to prevent API burn
- Nothing stored: no database, no logs of locations

## Tech Stack

| Layer | Choice |
|---|---|
| Bot | Cloudflare Worker (webhook), [thebooleanjulian-bot-core](https://github.com/TheBooleanJulian/thebooleanjulian-bot-core) JS edition |
| AI | Vision models through the [thebooleanjulian-llm](https://github.com/TheBooleanJulian/thebooleanjulian-llm) gateway (use case `geo-locate`) |
| Hosting | Cloudflare Workers (dev → main) |

## Screenshots

Demo chat with sample data, drawn from the bot's own message code. It is not a capture of a real Telegram conversation.

![Demo chat: a sample street picture answered with a location guess, clues and reasoning](docs/screenshots/demo-chat.png)

## Quick Start

```bash
git clone https://github.com/TheBooleanJulian/dontkenadoxx.git
cd dontkenadoxx
npm install
npm test            # the formatter against golden output from the original Python bot, and the webhook flow
```

## Configuration

Secrets (`npx wrangler secret put <NAME>`; for `npx wrangler dev`, copy `.dev.vars.example` to `.dev.vars`):

| Secret | Description |
|---|---|
| `BOT_TOKEN` | Bot token from @BotFather (was `TELEGRAM_BOT_TOKEN`) |
| `WEBHOOK_SECRET` | Any long random string; Telegram sends it back on every update |

There is no model key in the bot any more: the gateway holds the provider keys. The model is chosen in the gateway.
It defaults to Gemini first; to keep Claude Sonnet first as before, set the gateway var
`ORDER_GEO_LOCATE = anthropic,gemini,openai` (Cloudflare dashboard → Workers → thebooleanjulian-llm → Variables).

## Project Structure

```
dontkenadoxx/
├── worker.js               # webhook, /start, /help, photo handler + cooldown, gateway call
├── core.js                 # OSINT prompt, texts, Telegram HTML formatter (pure)
├── test/                   # incl. fixtures/format-golden.json from the Python formatter
├── wrangler.jsonc
└── .github/workflows/      # CI: tests, then dev → main
```

## Deployment

Push to `dev` runs the tests and fast-forwards `main`. To go live on Workers:

1. Uncomment `routes` in `wrangler.jsonc` and set `BOT_USERNAME`.
2. Set the two secrets above, then `npx wrangler deploy` (or connect Workers Builds to `main`). `/healthz` should say `ok`.
3. `https://api.telegram.org/bot<BOT_TOKEN>/setWebhook?url=https://dontkenadoxx.thebooleanjulian.dev/webhook&secret_token=<WEBHOOK_SECRET>`.
   This also stops the old polling bot from receiving updates, so shut down the Zeabur service.
4. Add the repo to `thebooleanjulian-bot-core/deploy/workers-fleet.json` so bot-core updates redeploy it.

## Status / Roadmap

- [x] 10-category OSINT analysis via Claude Vision
- [x] Confidence scoring and alternative locations
- [x] Rate limiting per user
- [x] Dockerised deployment on Zeabur
- [x] Ported to a Cloudflare Worker on the fleet LLM gateway, with tests
- [ ] Reverse image search integration
- [ ] `/history` command to review past analyses

## Changelog

- **2026-12-10** — Ported from a Python polling bot on Zeabur to a Cloudflare Worker (webhook). Model calls go through the thebooleanjulian-llm gateway (`geo-locate`); messages are byte-identical to the Python formatter (golden tests). Long reports are trimmed to Telegram's 4096-character limit instead of failing; image files over 5 MB are refused.
- **2026-06-03** — Initial release: full bot with Claude Vision OSINT analysis, 10-category prompt, confidence scoring, rate limiting, Dockerfile, and CI/CD pipeline. Repo rename typo fix (dontkenadobxx → dontkenadoxx).

<!-- tbj:license:start · managed by tbj-brand — edits inside are overwritten -->
## License

This project is dual licensed.

- **Community Edition** — [GNU Affero General Public License v3 (AGPLv3)](LICENSE). Free to use, modify, and self-host. If you distribute a modified version or run it as a network service, you must make the corresponding source available.
- **Commercial License** — for organisations that want to embed, modify, or distribute this software without AGPLv3's obligations. See [COMMERCIAL-LICENSE.md](COMMERCIAL-LICENSE.md).
<!-- tbj:license:end -->

---

<div align="center">
<sub>Built by <a href="https://github.com/TheBooleanJulian">@TheBooleanJulian</a></sub>
</div>
