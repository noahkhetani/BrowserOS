// browseros lite - the core stuff (windows, taskbar, fs etc)

'use strict';

// the one big global object everything hangs off
const BrowserOS = {

  // every app + its default window size
  appDefs: {
    notes:    { title: 'Notes',    icon: 'notes',    w: 720, h: 520 },
    terminal: { title: 'Terminal', icon: 'terminal', w: 660, h: 440 },
    settings: { title: 'Settings', icon: 'settings', w: 600, h: 460 },
    files:    { title: 'Files',    icon: 'folder',   w: 700, h: 480 },
  },

  // runtime stuff, doesnt get saved
  windows:       {},     // winId -> window obj
  AppModules:    {},     // appId -> module
  _zCounter:     100,
  _activeWinId:  null,
  _drag:         null,   // { winid, offsetx, offsety }
  _resize:       null,   // { winid, startx, starty, startw, starth }

  // this part gets saved to localstorage
  state: {
    theme:    'light',
    wallpaper:'moss',
    accent:   '#2f6fde',
  },

  wallpapers: ['moss', 'navy', 'clay', 'sky', 'plum', 'graphite', 'checker', 'dots'],
};

// icons - little svgs i drew so everything matches (no more emoji)
BrowserOS.ICONS = {
  folder: `
    <path d="M2.5 6.5a1 1 0 0 1 1-1h5l2 2h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-17a1 1 0 0 1-1-1z" fill="#d99a2b" stroke="#9c6a14"/>
    <path d="M2.5 9.5h19v9a1 1 0 0 1-1 1h-17a1 1 0 0 1-1-1z" fill="#f1bb4e" stroke="#9c6a14"/>`,
  notes: `
    <rect x="4.5" y="2.5" width="15" height="19" rx="1" fill="#fffdf4" stroke="#8a826a"/>
    <rect x="4.5" y="2.5" width="15" height="4" fill="#f2cf4a" stroke="#8a826a"/>
    <path d="M7.5 10.5h9M7.5 13.5h9M7.5 16.5h6" stroke="#9fb3c8"/>`,
  terminal: `
    <rect x="2.5" y="4.5" width="19" height="15" rx="1.5" fill="#2a2a2a" stroke="#0e0e0e"/>
    <path d="M6 9.5l3 2.5-3 2.5" fill="none" stroke="#8fe28f" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M11 15h5" stroke="#8fe28f" stroke-width="1.6" stroke-linecap="round"/>`,
  settings: `
    <circle cx="12" cy="12" r="8" fill="none" stroke="#6f757c" stroke-width="3.6" stroke-dasharray="3.1 3.2"/>
    <circle cx="12" cy="12" r="6.6" fill="#a3a9b0" stroke="#5c6168"/>
    <circle cx="12" cy="12" r="2.6" fill="#eceef0" stroke="#5c6168"/>`,
  file: `
    <path d="M5.5 2.5h9l4 4v15h-13z" fill="#fff" stroke="#8a8a8a"/>
    <path d="M14.5 2.5v4h4" fill="#e6e6e6" stroke="#8a8a8a"/>`,
  text: `
    <path d="M5.5 2.5h9l4 4v15h-13z" fill="#fff" stroke="#8a8a8a"/>
    <path d="M14.5 2.5v4h4" fill="#e6e6e6" stroke="#8a8a8a"/>
    <path d="M8 10.5h8M8 13h8M8 15.5h5" stroke="#a0a0a0"/>`,
  code: `
    <path d="M5.5 2.5h9l4 4v15h-13z" fill="#fff" stroke="#8a8a8a"/>
    <path d="M14.5 2.5v4h4" fill="#e6e6e6" stroke="#8a8a8a"/>
    <path d="M10 11l-2 2 2 2M14 11l2 2-2 2" fill="none" stroke="#3b78c9" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`,
  image: `
    <path d="M5.5 2.5h9l4 4v15h-13z" fill="#fff" stroke="#8a8a8a"/>
    <path d="M14.5 2.5v4h4" fill="#e6e6e6" stroke="#8a8a8a"/>
    <path d="M7.5 18.5l3-4 2 2.5 1.5-1.5 2.5 3z" fill="#5f9e5a"/>
    <circle cx="10" cy="11" r="1.4" fill="#e6b53a"/>`,
  trash: `
    <path d="M6.5 7.5h11l-1 13h-9z" fill="#c9ccd0" stroke="#6b7076"/>
    <path d="M5 7.5h14M10 7.5V5.5h4v2" fill="none" stroke="#6b7076" stroke-linecap="round"/>
    <path d="M10 10.5v7M14 10.5v7" stroke="#8b9096"/>`,
  logo: `
    <rect x="2.5" y="4.5" width="19" height="15" rx="1.5" fill="currentColor" fill-opacity="0.15" stroke="currentColor"/>
    <path d="M2.5 8.5h19" stroke="currentColor"/>
    <rect x="5" y="11" width="6" height="5.5" fill="currentColor" fill-opacity="0.55"/>`,
};

BrowserOS.icon = function (name, size = 16) {
  const body = this.ICONS[name] || this.ICONS.file;
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${body}</svg>`;
};

BrowserOS._fillIcons = function (root = document) {
  root.querySelectorAll('[data-icon]').forEach(el => {
    el.innerHTML = this.icon(el.dataset.icon, Number(el.dataset.size) || 16);
  });
};

// boot
document.addEventListener('DOMContentLoaded', () => {
  BrowserOS._loadState();
  BrowserOS._applyTheme();
  BrowserOS._fillIcons();
  BrowserOS._initClock();
  BrowserOS._setupGlobalListeners();
  BrowserOS.FS.init();
  BrowserOS._setupDesktopIcons();
  BrowserOS._setupStartMenu();
  BrowserOS._setupTaskbar();

  // hide the boot screen after like 2s
  setTimeout(() => {
    const bs = document.getElementById('boot-screen');
    if (bs) bs.classList.add('done');
  }, 2000);
});

// saving + loading state
BrowserOS._loadState = function () {
  try {
    const s = JSON.parse(localStorage.getItem('bos_state') || '{}');
    Object.assign(this.state, s);
  } catch (_) {}
  // old wallpapers (aurora, neon etc) dont exist anymore so just use moss
  if (!this.wallpapers.includes(this.state.wallpaper)) this.state.wallpaper = 'moss';
};

BrowserOS._saveState = function () {
  localStorage.setItem('bos_state', JSON.stringify(this.state));
};

// theme + colours
BrowserOS._applyTheme = function () {
  const html = document.documentElement;
  document.body.setAttribute('data-theme',     this.state.theme);
  document.body.setAttribute('data-wallpaper', this.state.wallpaper);

  const hex = this.state.accent;
  const r   = parseInt(hex.slice(1, 3), 16);
  const g   = parseInt(hex.slice(3, 5), 16);
  const b   = parseInt(hex.slice(5, 7), 16);
  const lr  = Math.min(255, r + 28);
  const lg  = Math.min(255, g + 28);
  const lb  = Math.min(255, b + 28);
  const light = `#${lr.toString(16).padStart(2,'0')}${lg.toString(16).padStart(2,'0')}${lb.toString(16).padStart(2,'0')}`;

  html.style.setProperty('--accent',      hex);
  html.style.setProperty('--accent-light',light);
  html.style.setProperty('--accent-rgb',  `${r}, ${g}, ${b}`);
  html.style.setProperty('--accent-glow', `rgba(${r}, ${g}, ${b}, 0.35)`);
};

BrowserOS.setTheme    = function (t) { this.state.theme    = t; this._applyTheme(); this._saveState(); };
BrowserOS.setWallpaper= function (w) { this.state.wallpaper= w; this._applyTheme(); this._saveState(); };
BrowserOS.setAccent   = function (c) { this.state.accent   = c; this._applyTheme(); this._saveState(); };

// clock
BrowserOS._initClock = function () {
  const DAYS   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  const tick = () => {
    const now = new Date();
    const h   = String(now.getHours()).padStart(2, '0');
    const m   = String(now.getMinutes()).padStart(2, '0');
    document.getElementById('clock-time').textContent = `${h}:${m}`;
    document.getElementById('clock-date').textContent =
      `${DAYS[now.getDay()]} ${MONTHS[now.getMonth()]} ${now.getDate()}`;
  };
  tick();
  setInterval(tick, 1000);
};

// desktop icons, double click to open
BrowserOS._setupDesktopIcons = function () {
  let lastClick = { app: null, time: 0 };

  document.querySelectorAll('.desktop-icon').forEach(icon => {
    const app = icon.dataset.app;

    // handles dblclick AND two quick clicks bc phones dont really do dblclick
    icon.addEventListener('dblclick', () => {
      this.openApp(app);
      icon.classList.remove('selected');
    });

    icon.addEventListener('click', () => {
      // deselect everything first
      document.querySelectorAll('.desktop-icon').forEach(i => i.classList.remove('selected'));
      const now = Date.now();
      if (lastClick.app === app && now - lastClick.time < 400) {
        this.openApp(app);
        icon.classList.remove('selected');
      } else {
        icon.classList.add('selected');
      }
      lastClick = { app, time: now };
    });
  });

  // clicking empty desktop deselects icons
  document.getElementById('desktop').addEventListener('mousedown', e => {
    if (!e.target.closest('.desktop-icon') && !e.target.closest('.window')) {
      document.querySelectorAll('.desktop-icon').forEach(i => i.classList.remove('selected'));
    }
  });
};

// start menu
BrowserOS._setupStartMenu = function () {
  document.getElementById('start-btn').addEventListener('click', () => this.toggleStartMenu());

  document.getElementById('shutdown-btn').addEventListener('click', () => {
    this.closeStartMenu();
    this._shutdown();
  });

  // start menu items
  document.querySelectorAll('.start-item').forEach(item => {
    item.addEventListener('click', () => {
      this.openApp(item.dataset.app);
      this.closeStartMenu();
    });
  });

  // search box, filters as u type
  document.getElementById('start-search').addEventListener('input', e => {
    const q = e.target.value.toLowerCase().trim();
    document.querySelectorAll('.start-item').forEach(item => {
      const label = item.querySelector('.start-item-label').textContent.toLowerCase();
      item.classList.toggle('hidden', q !== '' && !label.includes(q));
    });
  });
};

BrowserOS.toggleStartMenu = function () {
  document.getElementById('start-menu').classList.toggle('hidden');
  if (!document.getElementById('start-menu').classList.contains('hidden')) {
    setTimeout(() => document.getElementById('start-search').focus(), 50);
  }
};
BrowserOS.closeStartMenu = function () {
  document.getElementById('start-menu').classList.add('hidden');
  document.getElementById('start-search').value = '';
  document.querySelectorAll('.start-item').forEach(i => i.classList.remove('hidden'));
};

// taskbar
BrowserOS._setupTaskbar = function () { /* buttons get added when windows open */ };

// global listeners (drag, resize, shortcuts)
BrowserOS._setupGlobalListeners = function () {

  // dragging
  document.addEventListener('mousemove', e => {
    if (this._drag) {
      const win = this.windows[this._drag.winId];
      if (!win || win.maximized) return;
      let nx = e.clientX - this._drag.offsetX;
      let ny = e.clientY - this._drag.offsetY;
      // clamp it so u cant drag the titlebar off screen
      const tbH = 48;
      nx = Math.max(-win.w + 120, Math.min(nx, window.innerWidth - 40));
      ny = Math.max(0,            Math.min(ny, window.innerHeight - tbH - 10));
      win.x = nx; win.y = ny;
      win.el.style.left = nx + 'px';
      win.el.style.top  = ny + 'px';
    }

    if (this._resize) {
      const win = this.windows[this._resize.winId];
      if (!win) return;
      const dw = e.clientX - this._resize.startX;
      const dh = e.clientY - this._resize.startY;
      const nw = Math.max(300, this._resize.startW + dw);
      const nh = Math.max(200, this._resize.startH + dh);
      win.w = nw; win.h = nh;
      win.el.style.width  = nw + 'px';
      win.el.style.height = nh + 'px';
    }
  });

  // stop dragging / resizing
  document.addEventListener('mouseup', () => {
    this._drag   = null;
    this._resize = null;
    document.querySelectorAll('.window').forEach(w => w.classList.remove('dragging'));
  });

  // click outside = close start menu + context menu
  document.addEventListener('mousedown', e => {
    if (!document.getElementById('start-menu').classList.contains('hidden')) {
      if (!e.target.closest('#start-menu') && !e.target.closest('#start-btn')) {
        this.closeStartMenu();
      }
    }
    const cm = document.getElementById('context-menu');
    if (cm && !cm.contains(e.target)) cm.remove();
  });

  // right click on the desktop
  document.getElementById('desktop').addEventListener('contextmenu', e => {
    if (e.target.closest('.window') || e.target.closest('.desktop-icon')) return;
    e.preventDefault();
    this.showContextMenu(e.clientX, e.clientY, [
      { label: 'Desktop', disabled: true },
      { sep: true },
      { label: 'New note',  action: () => this.openApp('notes') },
      { label: 'Open terminal', action: () => this.openApp('terminal') },
      { sep: true },
      { label: 'Change wallpaper…', action: () => this.openApp('settings') },
      { label: 'Refresh',   action: () => location.reload() },
    ]);
  });

  // keyboard shortcuts
  document.addEventListener('keydown', e => {
    // ctrl+esc toggles start menu
    if (e.ctrlKey && e.key === 'Escape') {
      e.preventDefault();
      this.toggleStartMenu();
    }
    // esc closes menus
    if (e.key === 'Escape') {
      this.closeStartMenu();
      const cm = document.getElementById('context-menu');
      if (cm) cm.remove();
    }
  });
};

// window manager

BrowserOS.openApp = function (appId) {
  // only one of each app, if its already open just focus it
  const existing = Object.values(this.windows).find(w => w.appId === appId);
  if (existing) {
    if (existing.minimized) this.restoreWindow(existing.id);
    else this.focusWindow(existing.id);
    return;
  }

  const def = this.appDefs[appId];
  if (!def) return;

  const winId = `win_${appId}_${Date.now()}`;
  const count = Object.keys(this.windows).length;
  const x = 60 + (count % 8) * 28;
  const y = 40 + (count % 6) * 24;

  // build the window
  const el = document.createElement('div');
  el.className = 'window';
  el.id = winId;
  el.style.cssText = `width:${def.w}px;height:${def.h}px;left:${x}px;top:${y}px;z-index:${++this._zCounter}`;

  el.innerHTML = `
    <div class="window-titlebar">
      ${this.icon(def.icon, 16)}
      <span class="win-title">${def.title}</span>
      <div class="window-controls">
        <button class="win-btn minimize" title="Minimize" aria-label="Minimize">
          <svg viewBox="0 0 10 10"><path d="M1 8.5h8" stroke="currentColor" stroke-width="1.4"/></svg>
        </button>
        <button class="win-btn maximize" title="Maximize" aria-label="Maximize">
          <svg viewBox="0 0 10 10"><rect x="1.2" y="1.2" width="7.6" height="7.6" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>
        </button>
        <button class="win-btn close" title="Close" aria-label="Close">
          <svg viewBox="0 0 10 10"><path d="M1.5 1.5l7 7M8.5 1.5l-7 7" stroke="currentColor" stroke-width="1.4"/></svg>
        </button>
      </div>
    </div>
    <div class="window-content" id="${winId}_content"></div>
    <div class="window-resize"></div>
  `;

  document.getElementById('windows-container').appendChild(el);

  // keep track of it
  const win = {
    id: winId, appId,
    title: def.title, icon: def.icon,
    el,
    contentEl: document.getElementById(`${winId}_content`),
    x, y, w: def.w, h: def.h,
    zIndex: this._zCounter,
    minimized: false, maximized: false,
    taskbarBtn: null,
  };
  this.windows[winId] = win;

  // min / max / close buttons
  el.querySelector('.win-btn.close')   .addEventListener('click', e => { e.stopPropagation(); this.closeWindow(winId); });
  el.querySelector('.win-btn.minimize').addEventListener('click', e => { e.stopPropagation(); this.minimizeWindow(winId); });
  el.querySelector('.win-btn.maximize').addEventListener('click', e => { e.stopPropagation(); this.toggleMaximize(winId); });

  // drag by the title bar
  el.querySelector('.window-titlebar').addEventListener('mousedown', e => {
    if (e.target.closest('.window-controls')) return;
    if (e.button !== 0) return;
    this.focusWindow(winId);
    if (this.windows[winId].maximized) return;
    el.classList.add('dragging');
    const rect = el.getBoundingClientRect();
    this._drag = { winId, offsetX: e.clientX - rect.left, offsetY: e.clientY - rect.top };
  });

  // resize handle (bottom right)
  el.querySelector('.window-resize').addEventListener('mousedown', e => {
    e.stopPropagation();
    if (e.button !== 0) return;
    this._resize = {
      winId,
      startX: e.clientX, startY: e.clientY,
      startW: win.w, startH: win.h,
    };
  });

  // clicking anywhere in the window focuses it
  el.addEventListener('mousedown', () => this.focusWindow(winId));

  // double click titlebar to maximize
  el.querySelector('.window-titlebar').addEventListener('dblclick', e => {
    if (e.target.closest('.window-controls')) return;
    this.toggleMaximize(winId);
  });

  // taskbar button
  this._addTaskbarBtn(winId);

  // focus it
  this.focusWindow(winId);

  // start the app
  const mod = this.AppModules[appId];
  if (mod && typeof mod.init === 'function') {
    mod.init(winId, win.contentEl);
  }
};

// close
BrowserOS.closeWindow = function (winId) {
  const win = this.windows[winId];
  if (!win) return;

  // let the app clean up if it has a destroy()
  const mod = this.AppModules[win.appId];
  if (mod && typeof mod.destroy === 'function') mod.destroy(winId);

  win.el.classList.add('closing');
  win.el.addEventListener('animationend', () => {
    win.el.remove();
    if (win.taskbarBtn) win.taskbarBtn.remove();
    delete this.windows[winId];
    if (this._activeWinId === winId) this._activeWinId = null;
  }, { once: true });
};

// minimize
BrowserOS.minimizeWindow = function (winId) {
  const win = this.windows[winId];
  if (!win || win.minimized) return;
  win.el.classList.add('minimizing');
  win.el.addEventListener('animationend', () => {
    win.el.style.display = 'none';
    win.el.classList.remove('minimizing');
    win.minimized = true;
    win.taskbarBtn && win.taskbarBtn.classList.remove('active');
  }, { once: true });
  if (this._activeWinId === winId) this._activeWinId = null;
};

// restore
BrowserOS.restoreWindow = function (winId) {
  const win = this.windows[winId];
  if (!win || !win.minimized) return;
  win.el.style.display = 'flex';
  win.el.classList.add('restoring');
  win.el.addEventListener('animationend', () => win.el.classList.remove('restoring'), { once: true });
  win.minimized = false;
  this.focusWindow(winId);
};

// maximize toggle
BrowserOS.toggleMaximize = function (winId) {
  const win = this.windows[winId];
  if (!win) return;
  if (win.maximized) {
    win.el.style.width  = win.w + 'px';
    win.el.style.height = win.h + 'px';
    win.el.style.left   = win.x + 'px';
    win.el.style.top    = win.y + 'px';
    win.el.classList.remove('maximized');
    win.maximized = false;
  } else {
    // remember where it was
    win.x = win.el.offsetLeft;
    win.y = win.el.offsetTop;
    win.w = win.el.offsetWidth;
    win.h = win.el.offsetHeight;
    win.el.classList.add('maximized');
    win.maximized = true;
  }
};

// focus
BrowserOS.focusWindow = function (winId) {
  const win = this.windows[winId];
  if (!win) return;
  win.zIndex = ++this._zCounter;
  win.el.style.zIndex = win.zIndex;

  // unfocus everything else
  Object.values(this.windows).forEach(w => {
    w.el.classList.remove('focused');
    w.taskbarBtn && w.taskbarBtn.classList.remove('active');
  });

  win.el.classList.add('focused');
  win.taskbarBtn && win.taskbarBtn.classList.add('active');
  this._activeWinId = winId;
};

// taskbar button
BrowserOS._addTaskbarBtn = function (winId) {
  const win = this.windows[winId];
  if (!win) return;
  const btn = document.createElement('button');
  btn.className = 'taskbar-btn';
  btn.dataset.winId = winId;
  btn.innerHTML = `<span class="btn-icon">${this.icon(win.icon, 16)}</span><span>${win.title}</span>`;

  btn.addEventListener('click', () => {
    if (win.minimized) {
      this.restoreWindow(winId);
    } else if (this._activeWinId === winId) {
      this.minimizeWindow(winId);
    } else {
      this.focusWindow(winId);
    }
  });

  btn.addEventListener('contextmenu', e => {
    e.preventDefault();
    this.showContextMenu(e.clientX, e.clientY, [
      { label: win.title, disabled: true },
      { sep: true },
      { label: 'Restore',   action: () => win.minimized ? this.restoreWindow(winId) : this.focusWindow(winId) },
      { label: 'Minimize',  action: () => this.minimizeWindow(winId) },
      { label: 'Maximize',  action: () => this.toggleMaximize(winId) },
      { sep: true },
      { label: 'Close',     action: () => this.closeWindow(winId), danger: true },
    ]);
  });

  document.getElementById('taskbar-apps').appendChild(btn);
  win.taskbarBtn = btn;
};

// context menu
BrowserOS.showContextMenu = function (x, y, items) {
  const old = document.getElementById('context-menu');
  if (old) old.remove();

  const menu = document.createElement('div');
  menu.id = 'context-menu';

  items.forEach(item => {
    if (item.sep) {
      const s = document.createElement('div');
      s.className = 'ctx-sep';
      menu.appendChild(s);
    } else {
      const el = document.createElement('div');
      el.className = 'ctx-item' + (item.danger ? ' danger' : '') + (item.disabled ? ' disabled' : '');
      el.textContent = item.label;
      if (item.action && !item.disabled) {
        el.addEventListener('click', () => { item.action(); menu.remove(); });
      }
      menu.appendChild(el);
    }
  });

  menu.style.left = x + 'px';
  menu.style.top  = y + 'px';
  document.body.appendChild(menu);

  // flip it if it goes off screen
  requestAnimationFrame(() => {
    const r = menu.getBoundingClientRect();
    if (r.right  > window.innerWidth)  menu.style.left = (x - r.width)  + 'px';
    if (r.bottom > window.innerHeight) menu.style.top  = (y - r.height) + 'px';
  });
};

// notifications (the little popups)
BrowserOS.notify = function (msg, duration = 3000) {
  const area = document.getElementById('notification-area');
  const el   = document.createElement('div');
  el.className = 'notif';
  el.textContent = msg;
  area.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    el.addEventListener('animationend', () => el.remove(), { once: true });
  }, duration);
};

// shutdown
BrowserOS._shutdown = function () {
  this._saveState();
  const overlay = document.createElement('div');
  overlay.style.cssText = [
    'position:fixed;inset:0;background:#000;z-index:999999',
    'display:flex;align-items:center;justify-content:center',
    'flex-direction:column;gap:14px;opacity:0;transition:opacity 0.5s ease',
    "font-family:'Segoe UI',system-ui;color:#ddd",
  ].join(';');
  overlay.innerHTML = `<div style="font-size:15px;opacity:.7">Saving your stuff and shutting down…</div>`;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => { overlay.style.opacity = '1'; });
  setTimeout(() => {
    overlay.innerHTML = `
      <div style="font-size:18px;font-weight:700">It's now safe to close this tab.</div>
      <div style="font-size:13px;opacity:.5">Or refresh to start BrowserOS again.</div>
    `;
  }, 1400);
};

// fake filesystem, its all in localstorage
BrowserOS.FS = {
  _db: null,

  init () {
    try { this._db = JSON.parse(localStorage.getItem('bos_fs') || 'null'); } catch (_) {}
    if (!this._db) {
      this._db = {
        '/':             { type: 'dir', children: ['Desktop', 'Documents', 'Notes', 'Downloads'] },
        '/Desktop':      { type: 'dir', children: [] },
        '/Documents':    { type: 'dir', children: ['readme.txt', 'about.txt'] },
        '/Notes':        { type: 'dir', children: [] },
        '/Downloads':    { type: 'dir', children: [] },
        '/Documents/readme.txt': {
          type: 'file',
          content: 'Hey, this is a pretend filesystem.\n\nEverything in here lives in your browser\'s localStorage, so it\'s still here after a refresh.\n\nMake files and folders in the Files app, or try mkdir and touch in the Terminal.',
        },
        '/Documents/about.txt': {
          type: 'file',
          content: 'BrowserOS Lite 1.0\n\nA desktop that runs in a browser tab.\nPlain HTML, CSS and JavaScript. No frameworks.',
        },
      };
      this._save();
    }
  },

  _save () { localStorage.setItem('bos_fs', JSON.stringify(this._db)); },

  // gives back child names, or null if its not a folder
  ls (path) {
    const node = this._db[this._norm(path)];
    return (node && node.type === 'dir') ? [...node.children] : null;
  },

  // file contents or null
  cat (path) {
    const node = this._db[this._norm(path)];
    return (node && node.type === 'file') ? node.content : null;
  },

  // write a file (overwrites)
  write (path, content) {
    path = this._norm(path);
    const parent = this._parent(path);
    const name   = this._basename(path);
    if (!this._db[parent] || this._db[parent].type !== 'dir') return false;
    this._db[path] = { type: 'file', content };
    if (!this._db[parent].children.includes(name)) this._db[parent].children.push(name);
    this._save();
    return true;
  },

  // make a folder
  mkdir (path) {
    path = this._norm(path);
    const parent = this._parent(path);
    const name   = this._basename(path);
    if (!this._db[parent] || this._db[parent].type !== 'dir') return false;
    if (this._db[path]) return false;
    this._db[path] = { type: 'dir', children: [] };
    this._db[parent].children.push(name);
    this._save();
    return true;
  },

  // delete a file or folder, recursive
  rm (path) {
    path = this._norm(path);
    if (!this._db[path]) return false;
    const parent = this._parent(path);
    const name   = this._basename(path);
    // take it out of the parent
    if (this._db[parent]) {
      this._db[parent].children = this._db[parent].children.filter(c => c !== name);
    }
    // and delete everything inside
    const _del = (p) => {
      const node = this._db[p];
      if (!node) return;
      if (node.type === 'dir') node.children.forEach(c => _del(p === '/' ? '/' + c : p + '/' + c));
      delete this._db[p];
    };
    _del(path);
    this._save();
    return true;
  },

  // rename / move
  rename (oldPath, newPath) {
    oldPath = this._norm(oldPath);
    newPath = this._norm(newPath);
    if (!this._db[oldPath] || this._db[newPath]) return false;
    const oldParent  = this._parent(oldPath);
    const newParent  = this._parent(newPath);
    const oldName    = this._basename(oldPath);
    const newName    = this._basename(newPath);
    if (!this._db[newParent] || this._db[newParent].type !== 'dir') return false;
    this._db[newPath] = this._db[oldPath];
    delete this._db[oldPath];
    if (this._db[oldParent]) {
      this._db[oldParent].children = this._db[oldParent].children.filter(c => c !== oldName);
    }
    if (!this._db[newParent].children.includes(newName)) {
      this._db[newParent].children.push(newName);
    }
    this._save();
    return true;
  },

  exists (path) { return !!this._db[this._norm(path)]; },
  type   (path) { const n = this._db[this._norm(path)]; return n ? n.type : null; },

  // helpers
  _norm (p) { p = p.replace(/\/+$/, '').replace(/\/{2,}/g, '/'); return p || '/'; },
  _parent (p) {
    const idx = p.lastIndexOf('/');
    if (idx <= 0) return '/';
    return p.substring(0, idx);
  },
  _basename (p) { return p.substring(p.lastIndexOf('/') + 1); },
};
