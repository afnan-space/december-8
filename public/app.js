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
    lastFreeSpinDate: null,
    depositBonusPct: 0,
    spinHistory: [],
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
  const spinCoinsEl = document.getElementById('spinCoinsVal');
  const spinUsdtEl = document.getElementById('spinUsdtVal');
  const spinBonusChipEl = document.getElementById('spinBonusChip');
  const spinBonusTextEl = document.getElementById('spinBonusText');
  const spinStatusPillEl = document.getElementById('spinStatusPill');
  const btnDrawCoins = document.getElementById('btnDrawCoins');
  const btnDrawUsdt = document.getElementById('btnDrawUsdt');
  const spinHistoryListEl = document.getElementById('spinHistoryList');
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

  let lastHistoryKey = null;

  function getPrizeIconHtml(prize) {
    if (prize && prize.type === 'usdt') {
      return `<img src="/icons/usdt-coin.png?v=1" alt="USDT" draggable="false" />`;
    }
    if (prize && prize.type === 'coins') {
      return `<img src="/icons/gold-coin.png?v=1" alt="Coins" draggable="false" />`;
    }
    return `<svg viewBox="0 0 96 96" fill="none">
      <path d="M22 24h52l14 20-40 42L8 44l14-20z" fill="#ec1084" stroke="#fbcfe8" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M22 24l12 20 14-20 14 20 12-20" stroke="#fce7f3" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M8 44h80M34 44l14 42 14-42" stroke="#fbcfe8" stroke-width="2.5"/>
    </svg>`;
  }

  function formatPrizeReward(prize) {
    if (!prize) return { text: '', cls: 'coins' };
    if (prize.type === 'usdt') {
      return { text: `+$${prize.value} USDT`, cls: 'usdt' };
    }
    if (prize.type === 'coins') {
      return { text: `+${prize.value} Coins`, cls: 'coins' };
    }
    return { text: `+${prize.value}% Bonus`, cls: 'bonus' };
  }

  function renderSpinHistory(force) {
    if (!spinHistoryListEl) return;
    const items = Array.isArray(state.spinHistory) ? state.spinHistory : [];
    const key = items.length ? `${items.length}:${items[0].id || ''}:${items[0].at || ''}` : 'empty';
    if (!force && key === lastHistoryKey) return;
    lastHistoryKey = key;

    if (!items.length) {
      spinHistoryListEl.innerHTML = `<div class="spin-history-empty">No spins yet — try Draw 5 Spin or 0.01$ Draw!</div>`;
      return;
    }
    spinHistoryListEl.innerHTML = items
      .slice(0, 12)
      .map((item) => {
        const reward = formatPrizeReward(item);
        const dt = item.at ? new Date(item.at) : null;
        const timeStr = dt && !Number.isNaN(dt.getTime())
          ? dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : '';
        const modeText = item.modeLabel || 'Spin Wheel';
        const subLine = timeStr ? `${modeText} • ${timeStr}` : modeText;
        return `<div class="spin-hist-row">
          <div class="spin-hist-icon">${getPrizeIconHtml(item)}</div>
          <div class="spin-hist-meta">
            <div class="spin-hist-name">Reward • Spin Wheel</div>
            <div class="spin-hist-sub">${subLine}</div>
          </div>
          <div class="spin-hist-amt ${reward.cls}">${reward.text}</div>
        </div>`;
      })
      .join('');
  }

  function updateSpinUi() {
    if (!btnDrawCoins && !btnDrawUsdt && !spinHistoryListEl) return;
    const today = getTodayKey();
    const hasFree = state.lastFreeSpinDate !== today && localStorage.getItem(`tradora_spin_${userId}`) !== today;
    if (spinStatusPillEl) {
      spinStatusPillEl.innerHTML = hasFree
        ? '<span class="online-dot"></span>1 Free'
        : '<span class="online-dot"></span>5 Coins';
    }
    if (spinBonusChipEl && spinBonusTextEl) {
      const pct = Number(state.depositBonusPct || 0);
      spinBonusChipEl.hidden = pct <= 0;
      if (pct > 0) spinBonusTextEl.textContent = `+${pct}% Deposit Bonus`;
    }
    renderSpinHistory(false);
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
    if (spinCoinsEl) spinCoinsEl.textContent = formattedCoins;
    if (spinUsdtEl) spinUsdtEl.textContent = formattedUsdt;
    updateGiftButtonState();
    updateSpinUi();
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
      if (data.lastFreeSpinDate) state.lastFreeSpinDate = data.lastFreeSpinDate;
      if (typeof data.depositBonusPct === 'number') state.depositBonusPct = data.depositBonusPct;
      if (Array.isArray(data.spinHistory)) state.spinHistory = data.spinHistory;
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
    const extraPct = Number(state.depositBonusPct || 0);
    const totalPct = 30 + extraPct;
    const bonusDesc = extraPct > 0
      ? `Get <strong>+30%</strong> base + <strong>+${extraPct}% Spin Bonus</strong> (<strong>+${totalPct}% total</strong>) on this deposit!`
      : `Get <strong>+30%</strong> instant bonus on every USDT deposit.`;
    openModal(
      'Top up USDT balance',
      `<p>${bonusDesc}</p>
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
      const bonus = amount * (totalPct / 100);
      const total = amount + bonus;
      const { ok, data } = await postAction('/api/topup', { amount });
      if (ok && data) {
        state.usdtBalance = data.usdtBalance;
        state.coins = data.coins;
        state.depositBonusPct = Number(data.depositBonusPct || 0);
      } else {
        state.usdtBalance += total;
        state.depositBonusPct = 0;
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

  // Lucky Spin Wheel (/agents page)
  const spinWheelCanvas = document.getElementById('spinWheelCanvas');
  const spinPointerEl = document.getElementById('spinPointer');
  const spinBulbsEl = document.getElementById('spinBulbs');
  const btnCenterSpin = document.getElementById('btnCenterSpin');

  if (spinWheelCanvas && (btnDrawCoins || btnDrawUsdt || btnCenterSpin)) {
    const WHEEL_SLOTS = [
      { id: 'usdt_1',    main: '1$',   sub: 'USDT',  title: '$1.00 USDT',        type: 'usdt',  value: 1,   weight: 4,  c1: '#26d448', c2: '#059c24', icon: 'coin' },
      { id: 'coins_200', main: '200',  sub: 'COINS', title: '200 Coins',         type: 'coins', value: 200, weight: 8,  c1: '#1d7af3', c2: '#094ec4', icon: null },
      { id: 'usdt_01',   main: '0.1$', sub: 'USDT',  title: '$0.10 USDT',        type: 'usdt',  value: 0.1, weight: 22, c1: '#35c6f7', c2: '#0284c7', icon: 'coin' },
      { id: 'bonus_20',  main: '20%',  sub: 'BONUS', title: '20% Deposit Bonus', type: 'bonus', value: 20,  weight: 12, c1: '#22c55e', c2: '#15803d', icon: 'gem' },
      { id: 'coins_50',  main: '50',   sub: 'COINS', title: '50 Coins',          type: 'coins', value: 50,  weight: 24, c1: '#1d7af3', c2: '#094ec4', icon: null },
      { id: 'usdt_05',   main: '0.5$', sub: 'USDT',  title: '$0.50 USDT',        type: 'usdt',  value: 0.5, weight: 9,  c1: '#26d448', c2: '#059c24', icon: 'coin' },
      { id: 'bonus_10',  main: '10%',  sub: 'BONUS', title: '10% Deposit Bonus', type: 'bonus', value: 10,  weight: 13, c1: '#35c6f7', c2: '#0284c7', icon: 'gem' },
      { id: 'coins_100', main: '100',  sub: 'COINS', title: '100 Coins',         type: 'coins', value: 100, weight: 8,  c1: '#22c55e', c2: '#15803d', icon: null }
    ];

    const ctx = spinWheelCanvas.getContext('2d');
    const W = spinWheelCanvas.width;
    const H = spinWheelCanvas.height;
    const cx = W / 2;
    const cy = H / 2;
    const radius = W / 2 - 2;
    const sliceAngle = (Math.PI * 2) / WHEEL_SLOTS.length;

    let currentDeg = 0;
    let isSpinning = false;

    // Build 16 raised 3D golden dome rivets around the brushed-gold outer rim
    if (spinBulbsEl) {
      const rivetCount = 16;
      for (let i = 0; i < rivetCount; i++) {
        const angle = (i * 360) / rivetCount;
        const r = document.createElement('span');
        r.className = 'spin-rivet';
        r.style.transform = `rotate(${angle}deg) translateY(-36.6cqw)`;
        spinBulbsEl.appendChild(r);
      }
    }

    function drawMiniCoin(x, y, r) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.32)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 3;
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
      g.addColorStop(0, '#fef9c3');
      g.addColorStop(0.55, '#facc15');
      g.addColorStop(1, '#b45309');
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#92400e';
      ctx.stroke();

      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#92400e';
      ctx.font = `900 ${Math.round(r * 1.15)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', x, y + 1);
      ctx.restore();
    }

    function drawMiniGem(x, y, r) {
      ctx.save();
      ctx.translate(x, y);
      ctx.shadowColor = 'rgba(0,0,0,0.3)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, -r * 0.65);
      ctx.lineTo(r * 0.65, -r * 0.65);
      ctx.lineTo(r, -r * 0.15);
      ctx.lineTo(0, r * 0.9);
      ctx.lineTo(-r, -r * 0.15);
      ctx.closePath();
      const g = ctx.createLinearGradient(-r, -r, r, r);
      g.addColorStop(0, '#ff8ad4');
      g.addColorStop(0.5, '#ec1084');
      g.addColorStop(1, '#9d0759');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fbcfe8';
      ctx.stroke();
      ctx.restore();
    }

    function drawWheel() {
      ctx.clearRect(0, 0, W, H);

      // Draw each vibrant Blue/Green wedge (index 0 centered at -90 deg / 12 o'clock)
      for (let i = 0; i < WHEEL_SLOTS.length; i++) {
        const slot = WHEEL_SLOTS[i];
        const centerAngle = i * sliceAngle - Math.PI / 2;
        const startAngle = centerAngle - sliceAngle / 2;
        const endAngle = centerAngle + sliceAngle / 2;

        const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, radius);
        grad.addColorStop(0, slot.c1);
        grad.addColorStop(0.62, slot.c1);
        grad.addColorStop(1, slot.c2);

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, startAngle, endAngle);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        // Crisp subtle dark divider line
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(8, 47, 73, 0.38)';
        ctx.stroke();

        // Draw crisp white rounded text & optional 3D coin/gem icon
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(centerAngle + Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
        ctx.shadowBlur = 4;
        ctx.shadowOffsetY = 3;

        ctx.fillStyle = '#ffffff';
        ctx.font = slot.main.length >= 4 ? '900 46px Inter, sans-serif' : '900 54px Inter, sans-serif';
        ctx.fillText(slot.main, 0, -radius * 0.78);

        ctx.font = '900 18px Inter, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.fillText(slot.sub, 0, -radius * 0.62);

        if (slot.icon === 'coin') {
          drawMiniCoin(0, -radius * 0.46, 18);
        } else if (slot.icon === 'gem') {
          drawMiniGem(0, -radius * 0.46, 17);
        }

        ctx.restore();
      }

      // Soft inner bevel shadow right inside gold rim
      ctx.beginPath();
      ctx.arc(cx, cy, radius - 4, 0, Math.PI * 2);
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
      ctx.stroke();
    }

    drawWheel();

    function pickLocalSlotIndex() {
      const total = WHEEL_SLOTS.reduce((acc, s) => acc + s.weight, 0);
      let r = Math.random() * total;
      for (let i = 0; i < WHEEL_SLOTS.length; i++) {
        r -= WHEEL_SLOTS[i].weight;
        if (r <= 0) return i;
      }
      return 0;
    }

    const spinCelebrateEl = document.getElementById('spinCelebrate');
    const spinFxCanvas = document.getElementById('spinFxCanvas');
    const spinWinIconEl = document.getElementById('spinWinIcon');
    const spinWinValueEl = document.getElementById('spinWinValue');
    const spinWinSubEl = document.getElementById('spinWinSub');
    let celebrateRaf = null;
    let celebrateHideTimer = null;
    let celebrateFadeTimer = null;

    function showSpinCelebration(prize) {
      if (!spinCelebrateEl || !spinFxCanvas) return;

      clearTimeout(celebrateFadeTimer);
      clearTimeout(celebrateHideTimer);
      if (celebrateRaf) cancelAnimationFrame(celebrateRaf);

      if (spinWinIconEl) spinWinIconEl.innerHTML = getPrizeIconHtml(prize);
      if (spinWinValueEl) {
        if (prize.type === 'usdt') spinWinValueEl.textContent = `+$${prize.value} USDT`;
        else if (prize.type === 'coins') spinWinValueEl.textContent = `+${prize.value} COINS`;
        else spinWinValueEl.textContent = `+${prize.value}% BONUS`;
      }
      if (spinWinSubEl) {
        if (prize.type === 'usdt') spinWinSubEl.textContent = 'Credited to your USDT balance!';
        else if (prize.type === 'coins') spinWinSubEl.textContent = 'Added to your Coins wallet!';
        else spinWinSubEl.textContent = 'Active on your next USDT Top up!';
      }

      spinCelebrateEl.hidden = false;
      // Trigger entrance animation cleanly
      spinCelebrateEl.classList.remove('show');
      void spinCelebrateEl.offsetWidth;
      spinCelebrateEl.classList.add('show');

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = spinCelebrateEl.clientWidth || 476;
      const ch = spinCelebrateEl.clientHeight || 950;
      spinFxCanvas.width = cw * dpr;
      spinFxCanvas.height = ch * dpr;
      const fctx = spinFxCanvas.getContext('2d');
      fctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const colors = ['#fde047', '#ff3ea5', '#22c55e', '#38bdf8', '#fb923c', '#ffffff', '#c084fc'];
      const sparks = [];
      const confetti = [];
      const rings = [];

      function spawnFirework(x, y, count) {
        rings.push({ x, y, r: 8, maxR: 75 + Math.random() * 45, alpha: 0.95, color: colors[Math.floor(Math.random() * colors.length)] });
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
          const spd = 2.4 + Math.random() * 6.2;
          sparks.push({
            x,
            y,
            px: x,
            py: y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 1,
            decay: 0.015 + Math.random() * 0.014,
            size: 2 + Math.random() * 2.8,
            color: colors[Math.floor(Math.random() * colors.length)]
          });
        }
      }

      function spawnConfettiBurst(x, y, count) {
        for (let i = 0; i < count; i++) {
          const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
          const spd = 3.5 + Math.random() * 7.5;
          confetti.push({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 1.5,
            w: 6 + Math.random() * 6,
            h: 4 + Math.random() * 4,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 0.24,
            life: 1,
            decay: 0.007 + Math.random() * 0.005,
            color: colors[Math.floor(Math.random() * colors.length)]
          });
        }
      }

      // Immediate center explosion + jarjari confetti shower
      spawnFirework(cw * 0.5, ch * 0.44, 52);
      spawnConfettiBurst(cw * 0.5, ch * 0.46, 55);
      spawnConfettiBurst(cw * 0.25, ch * 0.14, 28);
      spawnConfettiBurst(cw * 0.75, ch * 0.14, 28);

      const startFx = performance.now();
      const burstSchedule = [
        { at: 240, x: cw * 0.22, y: ch * 0.26, count: 42, done: false },
        { at: 480, x: cw * 0.78, y: ch * 0.24, count: 42, done: false },
        { at: 850, x: cw * 0.24, y: ch * 0.68, count: 38, done: false },
        { at: 1120, x: cw * 0.76, y: ch * 0.66, count: 38, done: false },
        { at: 1500, x: cw * 0.5, y: ch * 0.34, count: 48, done: false }
      ];

      function fxLoop(now) {
        const elapsed = now - startFx;
        fctx.clearRect(0, 0, cw, ch);

        for (const b of burstSchedule) {
          if (!b.done && elapsed >= b.at) {
            b.done = true;
            spawnFirework(b.x, b.y, b.count);
          }
        }

        // Expanding firework shockwave rings
        for (let i = rings.length - 1; i >= 0; i--) {
          const rg = rings[i];
          rg.r += (rg.maxR - rg.r) * 0.14;
          rg.alpha -= 0.032;
          if (rg.alpha <= 0) {
            rings.splice(i, 1);
            continue;
          }
          fctx.save();
          fctx.globalAlpha = rg.alpha;
          fctx.strokeStyle = rg.color;
          fctx.lineWidth = 2.5;
          fctx.beginPath();
          fctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
          fctx.stroke();
          fctx.restore();
        }

        // Firework spark trails
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.px = s.x;
          s.py = s.y;
          s.vx *= 0.965;
          s.vy = s.vy * 0.965 + 0.11;
          s.x += s.vx;
          s.y += s.vy;
          s.life -= s.decay;
          if (s.life <= 0) {
            sparks.splice(i, 1);
            continue;
          }
          fctx.save();
          fctx.globalAlpha = s.life;
          fctx.strokeStyle = s.color;
          fctx.lineWidth = s.size;
          fctx.lineCap = 'round';
          fctx.shadowColor = s.color;
          fctx.shadowBlur = 8;
          fctx.beginPath();
          fctx.moveTo(s.px, s.py);
          fctx.lineTo(s.x, s.y);
          fctx.stroke();
          fctx.restore();
        }

        // Tumbling jarjari confetti ribbons
        for (let i = confetti.length - 1; i >= 0; i--) {
          const c = confetti[i];
          c.vx *= 0.985;
          c.vy += 0.14;
          c.x += c.vx;
          c.y += c.vy;
          c.rot += c.vrot;
          c.life -= c.decay;
          if (c.life <= 0 || c.y > ch + 20) {
            confetti.splice(i, 1);
            continue;
          }
          fctx.save();
          fctx.globalAlpha = Math.min(1, c.life * 1.4);
          fctx.translate(c.x, c.y);
          fctx.rotate(c.rot);
          fctx.fillStyle = c.color;
          fctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
          fctx.restore();
        }

        if (elapsed < 3050 && !spinCelebrateEl.hidden) {
          celebrateRaf = requestAnimationFrame(fxLoop);
        }
      }

      celebrateRaf = requestAnimationFrame(fxLoop);

      // Fade out and auto-close after 3 seconds
      celebrateFadeTimer = setTimeout(() => {
        spinCelebrateEl.classList.remove('show');
      }, 2700);
      celebrateHideTimer = setTimeout(() => {
        spinCelebrateEl.hidden = true;
        if (celebrateRaf) cancelAnimationFrame(celebrateRaf);
      }, 3000);
    }

    function setSpinButtonsDisabled(disabled) {
      if (btnDrawCoins) btnDrawCoins.disabled = disabled;
      if (btnDrawUsdt) btnDrawUsdt.disabled = disabled;
      if (btnCenterSpin) btnCenterSpin.disabled = disabled;
    }

    async function triggerSpin(mode = 'coins') {
      if (isSpinning) return;

      const today = getTodayKey();
      const isFreeLocal = state.lastFreeSpinDate !== today && localStorage.getItem(`tradora_spin_${userId}`) !== today;
      const effectiveMode = mode === 'auto' ? (isFreeLocal ? 'auto' : 'coins') : mode;

      if (effectiveMode === 'usdt') {
        if (state.usdtBalance + 1e-9 < 0.01) {
          showToast('Need $0.01 USDT for 0.01$ Draw!');
          return;
        }
      } else if (effectiveMode === 'coins' || !isFreeLocal) {
        if (state.coins < 5) {
          showToast('Need 5 Coins for Draw 5 Spin!');
          return;
        }
      }

      isSpinning = true;
      setSpinButtonsDisabled(true);

      let targetIndex = pickLocalSlotIndex();
      let serverUser = null;
      let serverPrize = WHEEL_SLOTS[targetIndex];
      let usedServer = false;
      let modeLabel = effectiveMode === 'usdt' ? '0.01$ Draw' : (effectiveMode === 'auto' && isFreeLocal ? 'Free Spin' : 'Draw 5 Spin');

      const { ok, data } = await postAction('/api/spin', { mode: effectiveMode });
      if (ok && data && typeof data.index === 'number') {
        usedServer = true;
        targetIndex = data.index;
        serverPrize = data.prize || WHEEL_SLOTS[targetIndex];
        serverUser = data.user || null;
        if (data.modeLabel) modeLabel = data.modeLabel;
      } else if (data && data.error) {
        isSpinning = false;
        setSpinButtonsDisabled(false);
        updateSpinUi();
        showToast(data.error);
        return;
      } else {
        if (effectiveMode === 'usdt') {
          state.usdtBalance = Math.max(0, state.usdtBalance - 0.01);
        } else if (effectiveMode === 'auto' && isFreeLocal) {
          state.lastFreeSpinDate = today;
          localStorage.setItem(`tradora_spin_${userId}`, today);
        } else {
          state.coins = Math.max(0, state.coins - 5);
        }
        render();
      }

      const startDeg = currentDeg;
      const desiredMod = (360 - targetIndex * 45 + 360) % 360;
      const currentMod = ((startDeg % 360) + 360) % 360;
      const jitter = (Math.random() - 0.5) * 22;
      const deltaToTarget = (desiredMod - currentMod + 360) % 360;
      const extraSpins = 360 * 7;
      const totalDelta = extraSpins + deltaToTarget + jitter;
      const endDeg = startDeg + totalDelta;

      const duration = 4800;
      const startTime = performance.now();
      let lastPegStep = Math.floor((startDeg + 22.5) / 45);
      let pointerTimer = null;

      function frame(now) {
        const t = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - t, 4.5);
        currentDeg = startDeg + totalDelta * eased;
        spinWheelCanvas.style.transform = `rotate(${currentDeg}deg)`;

        const pegStep = Math.floor((currentDeg + 22.5) / 45);
        if (pegStep > lastPegStep && spinPointerEl) {
          lastPegStep = pegStep;
          const kick = t < 0.7 ? -26 : -14;
          spinPointerEl.style.transition = 'transform 45ms ease-out';
          spinPointerEl.style.transform = `translateX(-50%) rotate(${kick}deg)`;
          clearTimeout(pointerTimer);
          pointerTimer = setTimeout(() => {
            spinPointerEl.style.transition = 'transform 130ms cubic-bezier(0.22, 1.4, 0.36, 1)';
            spinPointerEl.style.transform = 'translateX(-50%) rotate(0deg)';
          }, 50);
        }

        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          currentDeg = endDeg;
          isSpinning = false;
          setSpinButtonsDisabled(false);

          if (usedServer && serverUser) {
            state.coins = serverUser.coins;
            state.usdtBalance = serverUser.usdtBalance;
            state.lastFreeSpinDate = serverUser.lastFreeSpinDate || today;
            state.depositBonusPct = Number(serverUser.depositBonusPct || 0);
            if (Array.isArray(serverUser.spinHistory)) {
              state.spinHistory = serverUser.spinHistory;
            }
            localStorage.setItem(`tradora_spin_${userId}`, state.lastFreeSpinDate);
          } else {
            if (serverPrize.type === 'usdt') state.usdtBalance += serverPrize.value;
            else if (serverPrize.type === 'coins') state.coins += serverPrize.value;
            else if (serverPrize.type === 'bonus') {
              state.depositBonusPct = Math.max(state.depositBonusPct || 0, serverPrize.value);
            }
            state.spinHistory = [
              {
                id: `spin_${Date.now()}`,
                title: serverPrize.title,
                label: serverPrize.main,
                type: serverPrize.type,
                value: serverPrize.value,
                modeLabel,
                at: new Date().toISOString()
              },
              ...(state.spinHistory || [])
            ].slice(0, 20);
          }

          renderSpinHistory(true);
          render();
          showSpinCelebration(serverPrize);
        }
      }

      requestAnimationFrame(frame);
    }

    if (btnDrawCoins) btnDrawCoins.addEventListener('click', () => triggerSpin('coins'));
    if (btnDrawUsdt) btnDrawUsdt.addEventListener('click', () => triggerSpin('usdt'));
    if (btnCenterSpin) btnCenterSpin.addEventListener('click', () => triggerSpin('auto'));
  }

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
