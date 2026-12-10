const http = require('http');
const fs = require('fs');
const path = require('path');

loadEnv(path.join(__dirname, '.env'));

const PORT = Number(process.env.PORT || 3000);
const BOT_TOKEN = (process.env.BOT_TOKEN || '').trim();
const WEBAPP_URL = (process.env.WEBAPP_URL || `http://localhost:${PORT}`).trim();

const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'users.json');

const PAGE_ROUTES = {
  '/': 'home.html',
  '/home': 'home.html',
  '/friends': 'friends.html',
  '/agents': 'agents.html',
  '/gifts': 'gifts.html',
  '/me': 'me.html'
};

const SPIN_COIN_COST = 5;
const SPIN_USDT_COST = 0.01;
const SPIN_SLOTS = [
  { id: 'usdt_1', label: '1$', title: '$1.00 USDT', type: 'usdt', value: 1, weight: 4 },
  { id: 'coins_200', label: '200 Coins', title: '200 Coins', type: 'coins', value: 200, weight: 8 },
  { id: 'usdt_01', label: '0.1$', title: '$0.10 USDT', type: 'usdt', value: 0.1, weight: 22 },
  { id: 'bonus_20', label: '20% Bonus', title: '20% Deposit Bonus', type: 'bonus', value: 20, weight: 12 },
  { id: 'coins_50', label: '50 Coins', title: '50 Coins', type: 'coins', value: 50, weight: 24 },
  { id: 'usdt_05', label: '0.5$', title: '$0.50 USDT', type: 'usdt', value: 0.5, weight: 9 },
  { id: 'bonus_10', label: '10% Bonus', title: '10% Deposit Bonus', type: 'bonus', value: 10, weight: 13 },
  { id: 'coins_100', label: '100 Coins', title: '100 Coins', type: 'coins', value: 100, weight: 8 }
];

function pickSpinSlotIndex() {
  const total = SPIN_SLOTS.reduce((acc, s) => acc + s.weight, 0);
  let r = Math.random() * total;
  for (let i = 0; i < SPIN_SLOTS.length; i++) {
    r -= SPIN_SLOTS[i].weight;
    if (r <= 0) return i;
  }
  return 0;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8'
};

function loadEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function readUsers() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function writeUsers(users) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(users, null, 2));
}

function getOrCreateUser(userId) {
  const id = String(userId || 'demo');
  const users = readUsers();
  if (!users[id]) {
    users[id] = {
      profit: 0.7734259480,
      coins: 60,
      usdtBalance: 0.2339,
      hourlyRate: 0.0005,
      updatedAt: Date.now()
    };
    writeUsers(users);
  } else {
    const now = Date.now();
    const elapsedHours = Math.max(0, (now - users[id].updatedAt) / 3600000);
    users[id].profit += users[id].hourlyRate * elapsedHours;
    users[id].updatedAt = now;
    writeUsers(users);
  }
  return { users, user: users[id], id };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  // API endpoints
  if (url.pathname === '/api/state' && req.method === 'GET') {
    const { user } = getOrCreateUser(url.searchParams.get('userId'));
    return sendJson(res, 200, user);
  }

  if (url.pathname === '/api/claim' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const { users, user, id } = getOrCreateUser(body.userId);
      user.usdtBalance += user.profit;
      user.profit = 0;
      user.updatedAt = Date.now();
      users[id] = user;
      writeUsers(users);
      return sendJson(res, 200, user);
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (url.pathname === '/api/topup' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return sendJson(res, 400, { error: 'Invalid top-up amount' });
      }
      const { users, user, id } = getOrCreateUser(body.userId);
      const extraPct = Number(user.depositBonusPct || 0);
      user.usdtBalance += amount * (1.3 + extraPct / 100); // +30% base + spin bonus
      user.depositBonusPct = 0;
      user.updatedAt = Date.now();
      users[id] = user;
      writeUsers(users);
      return sendJson(res, 200, user);
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (url.pathname === '/api/withdraw' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const amount = Number(body.amount);
      const { users, user, id } = getOrCreateUser(body.userId);
      if (!Number.isFinite(amount) || amount <= 0 || amount > user.usdtBalance + 1e-9) {
        return sendJson(res, 400, { error: 'Insufficient balance' });
      }
      user.usdtBalance = Math.max(0, user.usdtBalance - amount);
      user.updatedAt = Date.now();
      users[id] = user;
      writeUsers(users);
      return sendJson(res, 200, user);
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (url.pathname === '/api/gift' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const { users, user, id } = getOrCreateUser(body.userId);
      const today = new Date().toISOString().slice(0, 10);
      if (user.lastGiftDate === today) {
        return sendJson(res, 400, { error: 'Daily gift already claimed today' });
      }
      user.coins = (user.coins || 0) + 5;
      user.lastGiftDate = today;
      user.updatedAt = Date.now();
      users[id] = user;
      writeUsers(users);
      return sendJson(res, 200, user);
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (url.pathname === '/api/spin' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const { users, user, id } = getOrCreateUser(body.userId);
      const today = new Date().toISOString().slice(0, 10);
      const reqMode = body.mode === 'usdt' ? 'usdt' : (body.mode === 'coins' ? 'coins' : 'auto');
      const hasFree = user.lastFreeSpinDate !== today;

      let modeLabel = 'Draw 5 Spin';
      let isFree = false;

      if (reqMode === 'usdt') {
        if ((user.usdtBalance || 0) + 1e-9 < SPIN_USDT_COST) {
          return sendJson(res, 400, { error: `Need $${SPIN_USDT_COST.toFixed(2)} USDT to draw` });
        }
        user.usdtBalance = Math.max(0, (user.usdtBalance || 0) - SPIN_USDT_COST);
        modeLabel = '0.01$ Draw';
      } else if (reqMode === 'auto' && hasFree) {
        user.lastFreeSpinDate = today;
        isFree = true;
        modeLabel = 'Free Spin';
      } else {
        if ((user.coins || 0) < SPIN_COIN_COST) {
          return sendJson(res, 400, { error: `Need ${SPIN_COIN_COST} Coins to draw` });
        }
        user.coins -= SPIN_COIN_COST;
        modeLabel = 'Draw 5 Spin';
      }

      const index = pickSpinSlotIndex();
      const prize = SPIN_SLOTS[index];
      if (prize.type === 'usdt') {
        user.usdtBalance = (user.usdtBalance || 0) + prize.value;
      } else if (prize.type === 'coins') {
        user.coins = (user.coins || 0) + prize.value;
      } else if (prize.type === 'bonus') {
        user.depositBonusPct = Math.max(Number(user.depositBonusPct || 0), prize.value);
      }

      const historyItem = {
        id: prize.id,
        title: prize.title,
        label: prize.label,
        type: prize.type,
        value: prize.value,
        modeLabel,
        at: Date.now()
      };
      user.spinHistory = [historyItem, ...(Array.isArray(user.spinHistory) ? user.spinHistory : [])].slice(0, 20);
      user.updatedAt = Date.now();
      users[id] = user;
      writeUsers(users);
      return sendJson(res, 200, { index, prize, isFree, modeLabel, historyItem, user });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  // Page route & static file serving
  const normalizedPath = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
  let relPath = PAGE_ROUTES[normalizedPath] ? `/${PAGE_ROUTES[normalizedPath]}` : url.pathname;
  relPath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, relPath);
  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not found');
  }

  const ext = path.extname(filePath).toLowerCase();
  const stat = fs.statSync(filePath);
  const cacheControl = (ext === '.html' || ext === '.js' || ext === '.css')
    ? 'no-store, no-cache, must-revalidate'
    : 'public, max-age=86400';
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': cacheControl
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, () => {
  console.log(`TRADORA Mini App running at http://localhost:${PORT}`);
  if (BOT_TOKEN) {
    startTelegramBot(BOT_TOKEN, WEBAPP_URL);
  } else {
    console.log('BOT_TOKEN not set. Running in web preview mode. Set BOT_TOKEN in .env to enable Telegram bot polling.');
  }
});

async function startTelegramBot(token, webAppUrl) {
  console.log(`Telegram bot polling started (WebApp URL: ${webAppUrl})`);
  let offset = 0;

  while (true) {
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates?timeout=25&offset=${offset}`);
      const data = await res.json();
      if (data.ok && Array.isArray(data.result)) {
        for (const update of data.result) {
          offset = update.update_id + 1;
          const msg = update.message;
          if (!msg || !msg.text) continue;
          if (msg.text.startsWith('/start')) {
            const firstName = (msg.from && msg.from.first_name) ? msg.from.first_name : 'Trader';
            await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: msg.chat.id,
                text: `Welcome to TRADORA, ${firstName}!\nTrade • Earn • Grow Together\n\nTap below to open the bot dashboard:`,
                reply_markup: {
                  inline_keyboard: [[
                    { text: 'Open TRADORA Bot', web_app: { url: webAppUrl } }
                  ]]
                }
              })
            });
          }
        }
      }
    } catch (err) {
      console.error('Telegram polling error:', err.message);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}
