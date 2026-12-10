(function () {
  const PATH_ALIAS = {
    '/': '/home',
    '/home.html': '/home',
    '/friends.html': '/friends',
    '/agents.html': '/agents',
    '/gifts.html': '/gifts',
    '/me.html': '/me'
  };

  const rawPath = window.location.pathname.length > 1
    ? window.location.pathname.replace(/\/+$/, '')
    : window.location.pathname;
  const currentPath = PATH_ALIAS[rawPath] || rawPath;

  const NAV_ITEMS = [
    {
      tab: 'home',
      path: '/home',
      label: 'Home',
      icon: `<svg viewBox="0 0 40 36" fill="none"><path d="M20 3L4.5 16.2C3.8 16.8 4.2 18 5.2 18H8.2V30.5C8.2 31.6 9.1 32.5 10.2 32.5H15.8V23.2C15.8 22.4 16.4 21.8 17.2 21.8H22.8C23.6 21.8 24.2 22.4 24.2 23.2V32.5H29.8C30.9 32.5 31.8 31.6 31.8 30.5V18H34.8C35.8 18 36.2 16.8 35.5 16.2L20 3Z" fill="currentColor"/></svg>`
    },
    {
      tab: 'friends',
      path: '/friends',
      label: 'Friends',
      icon: `<svg viewBox="0 0 40 36" fill="none"><circle cx="27.2" cy="11.8" r="4.2" fill="currentColor"/><path d="M23.5 19.6C24.7 18.9 26 18.6 27.5 18.6C31.8 18.6 35.2 21.5 35.2 25.6V27.6C35.2 28.4 34.6 29 33.8 29H26.4" fill="currentColor"/><circle cx="15.2" cy="10.8" r="5.3" fill="currentColor"/><path d="M5.2 27.8C5.2 22.3 9.6 18.6 15.2 18.6C20.8 18.6 25.2 22.3 25.2 27.8V29.4C25.2 30.3 24.5 31 23.6 31H6.8C5.9 31 5.2 30.3 5.2 29.4V27.8Z" fill="currentColor"/></svg>`
    },
    {
      tab: 'agents',
      path: '/agents',
      label: 'AI Trading Agents',
      center: true,
      icon: `<svg viewBox="0 0 100 100" fill="none"><g stroke="#1c1917" stroke-width="8.8" stroke-linecap="butt" stroke-linejoin="miter"><polyline points="23,35 37,21 48,32"/><polyline points="52,32 63,21 77,35"/><polyline points="47,36 37,46 47,56"/><polyline points="53,36 63,46 53,56"/><polyline points="12,47 37,72 48,61"/><polyline points="52,61 63,72 88,47"/></g></svg>`
    },
    {
      tab: 'gifts',
      path: '/gifts',
      label: 'Gifts',
      icon: `<svg viewBox="0 0 40 36" fill="none"><path d="M19.4 10C17.2 10 13 9.2 13 6.5C13 4.6 15.2 4 17 5.4C18.4 6.5 19.3 8.4 19.4 10Z" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><path d="M20.6 10C22.8 10 27 9.2 27 6.5C27 4.6 24.8 4 23 5.4C21.6 6.5 20.7 8.4 20.6 10Z" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><rect x="6.5" y="10.2" width="12.1" height="5.4" rx="1.4" fill="currentColor"/><rect x="21.4" y="10.2" width="12.1" height="5.4" rx="1.4" fill="currentColor"/><rect x="8.2" y="17.2" width="10.4" height="13.8" rx="1.6" fill="currentColor"/><rect x="21.4" y="17.2" width="10.4" height="13.8" rx="1.6" fill="currentColor"/></svg>`
    },
    {
      tab: 'account',
      path: '/me',
      label: 'Account',
      icon: `<svg viewBox="0 0 40 36" fill="none"><circle cx="20" cy="10.8" r="5.6" fill="currentColor"/><path d="M8.5 29.2C8.5 23.2 13.5 19.2 20 19.2C26.5 19.2 31.5 23.2 31.5 29.2V30.5C31.5 31.3 30.8 32 30 32H10C9.2 32 8.5 31.3 8.5 30.5V29.2Z" fill="currentColor"/></svg>`
    }
  ];

  const activeItem = NAV_ITEMS.find((item) => item.path === currentPath) || NAV_ITEMS[0];

  const navButtonsHtml = NAV_ITEMS.map((item) => {
    const isActive = item.path === activeItem.path;
    const activeClass = isActive ? ' active' : '';
    const ariaCurrent = isActive ? ' aria-current="page"' : '';

    if (item.center) {
      return `
        <a class="nav-btn nav-btn-center${activeClass}" href="${item.path}" data-tab="${item.tab}" data-path="${item.path}" aria-label="${item.label}"${ariaCurrent}>
          <span class="nav-lottie-wheel" id="navLottieWheel" aria-hidden="true"></span>
          <span class="nav-active-bar" aria-hidden="true"></span>
        </a>`;
    }

    return `
      <a class="nav-btn${activeClass}" href="${item.path}" data-tab="${item.tab}" data-path="${item.path}"${ariaCurrent}>
        <span class="nav-tile">
          <span class="nav-icon">${item.icon}</span>
          <span class="nav-label">${item.label}</span>
        </span>
        <span class="nav-active-bar" aria-hidden="true"></span>
      </a>`;
  }).join('');

  const shellHtml = `
    <nav class="bottom-nav" id="bottomNav" data-active-tab="${activeItem.tab}" aria-label="Primary Navigation">
      <div class="nav-lego-shell">
        <span class="nav-side-ear left" aria-hidden="true"></span>
        <span class="nav-side-ear right" aria-hidden="true"></span>
        <div class="nav-items">${navButtonsHtml}</div>
      </div>
    </nav>
    <div class="toast" id="toast" role="status" aria-live="polite"></div>
    <div class="modal-backdrop" id="modalBackdrop" hidden>
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
        <div class="modal-header">
          <h2 id="modalTitle">TRADORA</h2>
          <button class="modal-close" id="modalClose" type="button" aria-label="Close">&times;</button>
        </div>
        <div class="modal-body" id="modalBody"></div>
      </div>
    </div>`;

  const mount = document.getElementById('sharedShell');
  if (mount) {
    mount.outerHTML = shellHtml;
  }

  function initNavLottie() {
    const container = document.getElementById('navLottieWheel');
    if (!container || !window.lottie || container.dataset.lottieInit) return;
    container.dataset.lottieInit = '1';
    const isSpinPage = activeItem.path === '/agents';
    const anim = window.lottie.loadAnimation({
      container,
      renderer: 'svg',
      loop: !isSpinPage,
      autoplay: !isSpinPage,
      path: '/animations/agent-spin.json?v=2'
    });
    if (isSpinPage) {
      anim.addEventListener('DOMLoaded', () => {
        anim.goToAndStop(0, true);
      });
    } else {
      anim.setSpeed(0.75);
    }
    window.__navLottieAnim = anim;
  }

  if (window.lottie) {
    initNavLottie();
  } else {
    const script = document.createElement('script');
    script.src = '/vendor/lottie.min.js?v=1';
    script.async = true;
    script.onload = initNavLottie;
    document.head.appendChild(script);
  }
})();
