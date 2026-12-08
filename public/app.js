(function () {
  if (window.location.pathname === '/') {
    history.replaceState(null, '', '/home' + window.location.search + window.location.hash);
  }

  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  if (tg) {
    tg.ready();
    tg.expand();
    if (typeof tg.setHeaderColor === 'function') tg.setHeaderColor('#ffe000');
    if (typeof tg.setBackgroundColor === 'function') tg.setBackgroundColor('#ffe000');
  }

  const tgUser = tg && tg.initDataUnsafe && tg.initDataUnsafe.user ? tg.initDataUnsafe.user : null;
  if (tgUser && tgUser.id) {
    try {
      sessionStorage.setItem('tradora_user_id', String(tgUser.id));
    } catch (_) {}
  }

  let storedUserId = null;
  try {
    storedUserId = sessionStorage.getItem('tradora_user_id');
  } catch (_) {}

  const userId = tgUser ? String(tgUser.id) : (storedUserId || 'demo');

  const state = {
    profit: 0.7734259480,
    coins: 60,
    usdtBalance: 0.2339,
    hourlyRate: 0.0005,
    lastGiftDate: null,
    lastTick: Date.now()
  };

  const profitEl = document.getElementById('profitCounter');
  const coinsEl = document.getElementById('coinsValue');
  const usdtEl = document.getElementById('usdtValue');
  const agentProfitEl = document.getElementById('agentProfit');
  const accCoinsEl = document.getElementById('accCoins');
  const accUsdtEl = document.getElementById('accUsdt');
  const accProfitEl = document.getElementById('accProfit');
  const accUserIdEl = document.getElementById('accUserId');
  const btnClaimDailyGift = document.getElementById('btnClaimDailyGift');
  const toastEl = document.getElementById('toast');
  const modalBackdrop = document.getElementById('modalBackdrop');
  const modalTitle = document.getElementById('modalTitle');
  const modalBody = document.getElementById('modalBody');

  if (accUserIdEl) accUserIdEl.textContent = userId;

  function onClick(id, handler) {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', handler);
    return el;
  }

  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  function getTodayKey() {
    return new Date().toISOString().slice(0, 10);
  }

  function updateGiftButtonState() {
    if (!btnClaimDailyGift) return;
    const today = getTodayKey();
    const claimed = state.lastGiftDate === today || localStorage.getItem(`tradora_gift_${userId}`) === today;
    btnClaimDailyGift.disabled = claimed;
    btnClaimDailyGift.textContent = claimed ? 'Claimed Today (+5 Coins)' : 'Claim +5 Coins Today';
  }

  function render() {
    const formattedProfit = '$' + state.profit.toFixed(10);
    const formattedCoins = String(Math.round(state.coins));
    const formattedUsdt = '$' + state.usdtBalance.toFixed(4);

    if (profitEl) profitEl.textContent = formattedProfit;
    if (coinsEl) coinsEl.textContent = formattedCoins;
    if (usdtEl) usdtEl.textContent = formattedUsdt;
    if (agentProfitEl) agentProfitEl.textContent = formattedProfit;
    if (accCoinsEl) accCoinsEl.textContent = formattedCoins;
    if (accUsdtEl) accUsdtEl.textContent = formattedUsdt;
    if (accProfitEl) accProfitEl.textContent = formattedProfit;
    updateGiftButtonState();
  }

  function openModal(title, html) {
    if (!modalBackdrop || !modalTitle || !modalBody) return;
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalBackdrop.hidden = false;
  }

  function closeModal() {
    if (modalBackdrop) modalBackdrop.hidden = true;
  }

  onClick('modalClose', closeModal);
  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
  }

  async function syncStateFromServer() {
    try {
      const res = await fetch(`/api/state?userId=${encodeURIComponent(userId)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (typeof data.profit === 'number') state.profit = data.profit;
      if (typeof data.coins === 'number') state.coins = data.coins;
      if (typeof data.usdtBalance === 'number') state.usdtBalance = data.usdtBalance;
      if (data.lastGiftDate) state.lastGiftDate = data.lastGiftDate;
      state.lastTick = Date.now();
      render();
    } catch (_) {
      // Fallback to local state when opened statically
    }
  }

  async function postAction(endpoint, payload) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, ...payload })
      });
      const data = await res.json().catch(() => null);
      return { ok: res.ok, data };
    } catch (_) {
      return { ok: false, data: null };
    }
  }

  // Live profit accrual tick every 100ms
  setInterval(() => {
    const now = Date.now();
    const dtHours = (now - state.lastTick) / 3600000;
    state.lastTick = now;
    state.profit += Math.max(state.hourlyRate * dtHours, 0.0000000008);
    render();
  }, 100);

  // Claim Profit (Home & Agents page)
  async function handleClaimProfit() {
    const claimed = state.profit;
    if (claimed <= 0) {
      showToast('No profit to claim yet');
      return;
    }
    const { ok, data } = await postAction('/api/claim', {});
    if (ok && data) {
      state.profit = data.profit;
      state.usdtBalance = data.usdtBalance;
    } else {
      state.usdtBalance += claimed;
      state.profit = 0;
    }
    render();
    showToast(`Claimed $${claimed.toFixed(4)} to USDT balance!`);
  }

  onClick('btnClaimProfit', handleClaimProfit);
  onClick('btnAgentClaim', handleClaimProfit);

  // How to Earn?
  onClick('btnHowToEarn', () => {
    openModal(
      'How to Earn?',
      `<p><strong>1. Live Trading Yield:</strong> Your active Coins (${Math.round(state.coins)}) generate continuous hourly income ($0.0005/hr).</p>
       <p><strong>2. Claim Profit:</strong> Tap <em>Claim Profit</em> anytime to move accrued earnings into your USDT balance.</p>
       <p><strong>3. +30% Instant Bonus:</strong> Top up your USDT balance to boost your earning speed and get +30% instant bonus.</p>
       <div class="modal-actions">
         <button class="modal-btn modal-btn-primary" id="closeHowBtn" type="button">Got it</button>
       </div>`
    );
    onClick('closeHowBtn', closeModal);
  });

  // Top up flow
  function openTopUpModal() {
    openModal(
      'Top up USDT balance',
      `<p>Get <strong>+30%</strong> instant bonus on every USDT deposit.</p>
       <div class="modal-field">
         <label for="topupAmount">Amount (USDT)</label>
         <input id="topupAmount" type="number" min="1" step="1" value="10" />
       </div>
       <div class="modal-actions">
         <button class="modal-btn modal-btn-secondary" id="cancelTopup" type="button">Cancel</button>
         <button class="modal-btn modal-btn-primary" id="confirmTopup" type="button">Confirm Top up</button>
       </div>`
    );
    onClick('cancelTopup', closeModal);
    onClick('confirmTopup', async () => {
      const amount = parseFloat(document.getElementById('topupAmount').value);
      if (!amount || amount <= 0) {
        showToast('Enter a valid amount');
        return;
      }
      const bonus = amount * 0.3;
      const total = amount + bonus;
      const { ok, data } = await postAction('/api/topup', { amount });
      if (ok && data) {
        state.usdtBalance = data.usdtBalance;
        state.coins = data.coins;
      } else {
        state.usdtBalance += total;
      }
      render();
      closeModal();
      showToast(`Topped up $${amount.toFixed(2)} + $${bonus.toFixed(2)} bonus!`);
    });
  }

  onClick('btnTopUp', openTopUpModal);
  onClick('btnBottomTopUp', openTopUpModal);
  onClick('btnAgentBoost', openTopUpModal);
  document.querySelectorAll('.js-open-topup').forEach((el) => {
    el.addEventListener('click', openTopUpModal);
  });

  // Withdraw flow
  function openWithdrawModal() {
    openModal(
      'Withdraw USDT',
      `<p>Available USDT balance: <strong>$${state.usdtBalance.toFixed(4)}</strong></p>
       <div class="modal-field">
         <label for="withdrawWallet">TRC20 / BEP20 Wallet Address</label>
         <input id="withdrawWallet" type="text" placeholder="Enter your USDT address" />
       </div>
       <div class="modal-field">
         <label for="withdrawAmount">Amount (USDT)</label>
         <input id="withdrawAmount" type="number" min="0.01" step="0.01" value="${state.usdtBalance.toFixed(4)}" />
       </div>
       <div class="modal-actions">
         <button class="modal-btn modal-btn-secondary" id="cancelWithdraw" type="button">Cancel</button>
         <button class="modal-btn modal-btn-primary" id="confirmWithdraw" type="button">Withdraw</button>
       </div>`
    );
    onClick('cancelWithdraw', closeModal);
    onClick('confirmWithdraw', async () => {
      const addr = document.getElementById('withdrawWallet').value.trim();
      const amount = parseFloat(document.getElementById('withdrawAmount').value);
      if (!addr) {
        showToast('Please enter a wallet address');
        return;
      }
      if (!amount || amount <= 0 || amount > state.usdtBalance + 1e-9) {
        showToast('Insufficient USDT balance');
        return;
      }
      const { ok, data } = await postAction('/api/withdraw', { amount, address: addr });
      if (ok && data) {
        state.usdtBalance = data.usdtBalance;
      } else {
        state.usdtBalance = Math.max(0, state.usdtBalance - amount);
      }
      render();
      closeModal();
      showToast(`Withdrawal of $${amount.toFixed(4)} submitted!`);
    });
  }

  onClick('btnWithdraw', openWithdrawModal);
  onClick('btnAccWithdraw', openWithdrawModal);

  // Settings & Level modals
  function openSettingsModal() {
    openModal('Settings', `<p><strong>Account:</strong> Alamin</p><p><strong>Bot Status:</strong> Connected &amp; Active</p><p><strong>Notifications:</strong> Enabled</p>`);
  }

  onClick('btnSettings', openSettingsModal);
  onClick('btnAccSettings', openSettingsModal);

  onClick('btnLevel', () => {
    openModal('Level 1', `<p>You are currently on <strong>Level 1</strong>.</p><p>Current earning rate: <strong>$0.0005/hr</strong> ($0.01/day, $0.36/month).</p><p>Invite friends or top up to unlock Level 2 multipliers!</p>`);
  });

  // Friends page actions
  const refLinkText = document.getElementById('refLinkText');
  if (refLinkText) {
    const refCode = userId === 'demo' ? '123456' : `ref_${userId}`;
    refLinkText.textContent = `https://t.me/tradora_bot?start=${refCode}`;
  }

  onClick('btnCopyRef', async () => {
    const link = refLinkText ? refLinkText.textContent : '';
    try {
      await navigator.clipboard.writeText(link);
      showToast('Referral link copied!');
    } catch (_) {
      showToast('Link: ' + link);
    }
  });

  onClick('btnShareRef', async () => {
    const link = refLinkText ? refLinkText.textContent : '';
    const shareText = 'Join TRADORA and earn daily USDT + 10% referral bonus!';
    if (tg && typeof tg.openTelegramLink === 'function') {
      tg.openTelegramLink(
        `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(shareText)}`
      );
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join TRADORA',
          text: shareText,
          url: link
        });
        return;
      } catch (_) {}
    }
    try {
      await navigator.clipboard.writeText(link);
    } catch (_) {}
    showToast('Invite link ready to share!');
  });

  // Compact ISO-18004 Byte-mode QR Code SVG generator (Versions 1-6, ECC-L)
  function buildQrSvg(text) {
    const bytes = Array.from(new TextEncoder().encode(text));
    const VERSIONS = [
      null,
      { size: 21, data: 19, ec: 7, align: [] },
      { size: 25, data: 34, ec: 10, align: [6, 18] },
      { size: 29, data: 55, ec: 15, align: [6, 22] },
      { size: 33, data: 80, ec: 20, align: [6, 26] },
      { size: 37, data: 108, ec: 26, align: [6, 30] },
      { size: 41, data: 136, ec: 18, blocks: 2, align: [6, 34] }
    ];
    const ver = VERSIONS.findIndex((v) => v && bytes.length + 2 <= v.data);
    if (ver === -1) return '<p>Link too long for QR</p>';
    const spec = VERSIONS[ver];
    const n = spec.size;

    // GF(256) with primitive polynomial 0x11d
    const exp = new Uint8Array(512);
    const log = new Uint8Array(256);
    let x = 1;
    for (let i = 0; i < 255; i++) {
      exp[i] = x;
      log[x] = i;
      x = x & 0x80 ? ((x << 1) ^ 0x11d) & 0xff : (x << 1);
    }
    for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
    const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : exp[log[a] + log[b]]);

    function rsGenPoly(deg) {
      let poly = [1];
      for (let i = 0; i < deg; i++) {
        const next = new Array(poly.length + 1).fill(0);
        for (let j = 0; j < poly.length; j++) {
          next[j] ^= poly[j];
          next[j + 1] ^= gfMul(poly[j], exp[i]);
        }
        poly = next;
      }
      return poly;
    }

    function rsRemainder(data, ecCount) {
      const gen = rsGenPoly(ecCount);
      const buf = data.concat(new Array(ecCount).fill(0));
      for (let i = 0; i < data.length; i++) {
        const factor = buf[i];
        if (factor === 0) continue;
        for (let j = 0; j < gen.length; j++) {
          buf[i + j] ^= gfMul(gen[j], factor);
        }
      }
      return buf.slice(data.length);
    }

    // Encode byte mode stream
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    bytes.forEach((b) => pushBits(b, 8));
    pushBits(0, Math.min(4, spec.data * 8 - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      codewords.push(byte);
    }
    const padBytes = [0xec, 0x11];
    let p = 0;
    while (codewords.length < spec.data) {
      codewords.push(padBytes[p % 2]);
      p++;
    }

    const blocks = spec.blocks || 1;
    const perBlock = Math.floor(spec.data / blocks);
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let b = 0; b < blocks; b++) {
      const slice = codewords.slice(offset, offset + perBlock);
      offset += perBlock;
      dataBlocks.push(slice);
      ecBlocks.push(rsRemainder(slice, spec.ec));
    }
    const finalBytes = [];
    for (let i = 0; i < perBlock; i++) {
      for (let b = 0; b < blocks; b++) finalBytes.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < spec.ec; i++) {
      for (let b = 0; b < blocks; b++) finalBytes.push(ecBlocks[b][i]);
    }

    const grid = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
    const isFunc = Array.from({ length: n }, () => new Uint8Array(n));

    const setMod = (r, c, v, fn = true) => {
      if (r < 0 || r >= n || c < 0 || c >= n) return;
      grid[r][c] = v ? 1 : 0;
      if (fn) isFunc[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || r >= n || c < 0 || c >= n) continue;
          const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark = inBox && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setMod(r, c, dark, true);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, n - 7);
    drawFinder(n - 7, 0);

    for (let i = 8; i < n - 8; i++) {
      setMod(6, i, i % 2 === 0, true);
      setMod(i, 6, i % 2 === 0, true);
    }

    if (spec.align.length >= 2) {
      const ac = spec.align;
      for (const r of ac) {
        for (const c of ac) {
          if (isFunc[r][c]) continue;
          for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
              const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
              setMod(r + dr, c + dc, dark, true);
            }
          }
        }
      }
    }

    setMod(n - 8, 8, 1, true);
    // Reserve format info cells
    for (let i = 0; i <= 8; i++) {
      if (!isFunc[8][i]) setMod(8, i, 0, true);
      if (!isFunc[i][8]) setMod(i, 8, 0, true);
    }
    for (let i = n - 8; i < n; i++) {
      if (!isFunc[8][i]) setMod(8, i, 0, true);
      if (!isFunc[i][8]) setMod(i, 8, 0, true);
    }

    // Place data bits (mask 0: (r + c) % 2 === 0)
    const allBits = [];
    finalBytes.forEach((b) => {
      for (let i = 7; i >= 0; i--) allBits.push((b >> i) & 1);
    });
    let bitIdx = 0;
    let up = true;
    for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < n; step++) {
        const r = up ? n - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = right - dx;
          if (isFunc[r][c]) continue;
          const bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
          grid[r][c] = bit ^ (((r + c) % 2 === 0) ? 1 : 0);
        }
      }
      up = !up;
    }

    // Format string for ECC-L (01) + Mask 0 (000) -> 111011111000100
    const fmt = 0b111011111000100;
    for (let i = 0; i <= 5; i++) setMod(8, i, (fmt >> (14 - i)) & 1, true);
    setMod(8, 7, (fmt >> 8) & 1, true);
    setMod(8, 8, (fmt >> 7) & 1, true);
    setMod(7, 8, (fmt >> 6) & 1, true);
    for (let i = 9; i <= 14; i++) setMod(14 - i, 8, (fmt >> (14 - i)) & 1, true);
    for (let i = 0; i < 7; i++) setMod(n - 1 - i, 8, (fmt >> i) & 1, true);
    for (let i = 0; i < 8; i++) setMod(8, n - 8 + i, (fmt >> (7 - i)) & 1, true);

    const quiet = 2;
    const total = n + quiet * 2;
    let rects = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (grid[r][c] === 1) {
          rects += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`;
        }
      }
    }
    return `<svg viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect width="${total}" height="${total}" fill="#ffffff"/><g fill="#111827">${rects}</g></svg>`;
  }

  onClick('btnShowQr', () => {
    const link = refLinkText ? refLinkText.textContent : 'https://t.me/tradora_bot?start=123456';
    openModal(
      'Your Referral QR Code',
      `<div class="qr-modal-box">
         <div class="qr-frame">${buildQrSvg(link)}</div>
         <div class="qr-caption">${link}</div>
       </div>
       <div class="modal-actions">
         <button class="modal-btn modal-btn-secondary" id="closeQrBtn" type="button">Close</button>
         <button class="modal-btn modal-btn-primary" id="copyQrBtn" type="button">Copy Link</button>
       </div>`
    );
    onClick('closeQrBtn', closeModal);
    onClick('copyQrBtn', async () => {
      try {
        await navigator.clipboard.writeText(link);
        showToast('Referral link copied!');
      } catch (_) {
        showToast('Link: ' + link);
      }
    });
  });

  onClick('btnViewAllReferrers', () => {
    const leaders = [
      { rank: 1, name: 'CryptoKing', amount: '+245.50 USDT' },
      { rank: 2, name: 'TraderPro', amount: '+123.75 USDT' },
      { rank: 3, name: 'FuturesStar', amount: '+87.20 USDT' },
      { rank: 4, name: 'YieldMaster', amount: '+64.90 USDT' },
      { rank: 5, name: 'BlockNinja', amount: '+51.40 USDT' },
      { rank: 6, name: 'TonWhale', amount: '+42.10 USDT' }
    ];
    const rowsHtml = leaders
      .map(
        (row) => `
          <div class="list-row">
            <div class="avatar-badge ${row.rank <= 3 ? 'av-yellow' : 'av-green'}">${row.rank}</div>
            <div class="list-meta"><div class="list-name">${row.name}</div></div>
            <div class="list-right green">${row.amount}</div>
          </div>`
      )
      .join('');
    openModal(
      'Top Referrers',
      `<div class="list-stack">${rowsHtml}</div>
       <div class="modal-actions">
         <button class="modal-btn modal-btn-primary" id="closeLeadersBtn" type="button">Close</button>
       </div>`
    );
    onClick('closeLeadersBtn', closeModal);
  });

  // Daily Gift claim on Gifts page
  if (btnClaimDailyGift) {
    btnClaimDailyGift.addEventListener('click', async () => {
      const today = getTodayKey();
      const { ok, data } = await postAction('/api/gift', {});
      if (ok && data) {
        state.coins = data.coins;
        state.lastGiftDate = data.lastGiftDate || today;
        localStorage.setItem(`tradora_gift_${userId}`, today);
        render();
        showToast('Claimed +5 Daily Coins!');
      } else if (data && data.error) {
        state.lastGiftDate = today;
        localStorage.setItem(`tradora_gift_${userId}`, today);
        render();
        showToast(data.error);
      } else {
        state.coins += 5;
        state.lastGiftDate = today;
        localStorage.setItem(`tradora_gift_${userId}`, today);
        render();
        showToast('Claimed +5 Daily Coins!');
      }
    });
  }

  render();
  syncStateFromServer();
})();
