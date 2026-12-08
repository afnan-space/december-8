# TRADORA Telegram Mini App Bot

## Run Locally
```bash
node server.js
```
Open `http://localhost:3000` in your browser.

## Connect to Telegram
1. Create a bot via `@BotFather` on Telegram and copy the bot token.
2. Copy `.env.example` to `.env` and fill in `BOT_TOKEN` and your public HTTPS `WEBAPP_URL` (e.g. from Cloudflare Tunnel / ngrok / VPS).
3. Run `node server.js` and send `/start` to your bot in Telegram.
