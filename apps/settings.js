// settings app

BrowserOS.AppModules.settings = (() => {

  let _winId       = null;
  let _activePanel = 'appearance';

  // data
  // these have to match the [data-wallpaper] rules in style.css
  const WALLPAPERS = [
    { id: 'moss',     name: 'Moss' },
    { id: 'navy',     name: 'Navy' },
    { id: 'clay',     name: 'Clay' },
    { id: 'sky',      name: 'Sky' },
    { id: 'plum',     name: 'Plum' },
    { id: 'graphite', name: 'Graphite' },
    { id: 'checker',  name: 'Checker' },
    { id: 'dots',     name: 'Dots' },
  ];

  const ACCENTS = [
    { name: 'Blue',     value: '#2f6fde' },
    { name: 'Green',    value: '#2e8b57' },
    { name: 'Teal',     value: '#1f8585' },
    { name: 'Orange',   value: '#d1652a' },
    { name: 'Red',      value: '#c0392b' },
    { name: 'Pink',     value: '#c24a82' },
    { name: 'Purple',   value: '#6d4fc4' },
    { name: 'Graphite', value: '#4f555c' },
  ];

  const PANELS = [
    { id: 'appearance', label: 'Appearance' },
    { id: 'wallpaper',  label: 'Wallpaper'  },
    { id: 'system',     label: 'System'     },
    { id: 'about',      label: 'About'      },
  ];

  // dom helper
  function $id (id) { return document.getElementById(id); }

  // render
  function render (container) {
    container.innerHTML = `
      <div class="settings-layout">

        <!-- navigation -->
        <nav class="settings-nav">
          ${PANELS.map(p => `
            <div class="settings-nav-item ${p.id === _activePanel ? 'active' : ''}" data-panel="${p.id}">
              ${p.label}
            </div>
          `).join('')}
        </nav>

        <!-- content -->
        <div class="settings-body">

          <!-- appearance panel -->
          <div class="settings-panel ${_activePanel === 'appearance' ? 'active' : ''}" data-panel="appearance">
            <div class="settings-section">
              <div class="settings-section-title">Theme</div>
              <div class="settings-row">
                <div class="settings-row-info">
                  <div class="settings-row-label">Dark windows</div>
                  <div class="settings-row-sub">Easier on the eyes at night</div>
                </div>
                <div
                  class="toggle ${BrowserOS.state.theme === 'dark' ? 'on' : ''}"
                  id="${_winId}_theme_toggle"
                  role="switch"
                  aria-checked="${BrowserOS.state.theme === 'dark'}"
                ></div>
              </div>
            </div>

            <div class="settings-section">
              <div class="settings-section-title">Accent colour</div>
              <div class="swatch-row" id="${_winId}_swatches">
                ${ACCENTS.map(a => `
                  <div
                    class="color-swatch ${BrowserOS.state.accent === a.value ? 'active' : ''}"
                    style="background:${a.value}"
                    title="${a.name}"
                    data-color="${a.value}"
                  ></div>
                `).join('')}
              </div>
            </div>
          </div>

          <!-- wallpaper panel -->
          <div class="settings-panel ${_activePanel === 'wallpaper' ? 'active' : ''}" data-panel="wallpaper">
            <div class="settings-section">
              <div class="settings-section-title">Wallpaper</div>
              <div class="wallpaper-grid">
                ${WALLPAPERS.map(w => `
                  <div
                    class="wp-thumb ${BrowserOS.state.wallpaper === w.id ? 'active' : ''}"
                    data-wallpaper="${w.id}"
                    title="${w.name}"
                  >
                    <span>${w.name}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>

          <!-- system panel -->
          <div class="settings-panel ${_activePanel === 'system' ? 'active' : ''}" data-panel="system">
            <div class="settings-section">
              <div class="settings-section-title">Storage</div>
              <div class="settings-row">
                <div class="settings-row-info">
                  <div class="settings-row-label">Space used</div>
                  <div class="settings-row-sub" id="${_winId}_storage_sub">Calculating…</div>
                </div>
              </div>
              <div class="settings-row">
                <div class="settings-row-info">
                  <div class="settings-row-label">Clear everything</div>
                  <div class="settings-row-sub">Deletes your notes, files and settings. There is no undo.</div>
                </div>
                <button class="danger-btn" id="${_winId}_clear_btn">Clear</button>
              </div>
            </div>

            <div class="settings-section">
              <div class="settings-section-title">Display</div>
              <div class="settings-row">
                <div class="settings-row-label">Viewport</div>
                <span style="font-size:12px;color:var(--text-dim)">${window.innerWidth} × ${window.innerHeight} px</span>
              </div>
              <div class="settings-row">
                <div class="settings-row-label">Pixel ratio</div>
                <span style="font-size:12px;color:var(--text-dim)">${window.devicePixelRatio}×</span>
              </div>
            </div>
          </div>

          <!-- about panel -->
          <div class="settings-panel ${_activePanel === 'about' ? 'active' : ''}" data-panel="about">
            <div class="about-card">
              <div class="about-card-icon">${BrowserOS.icon('logo', 44)}</div>
              <div>
                <div class="about-card-title">BrowserOS Lite</div>
                <div class="about-card-ver">Version 1.0.0</div>
                <div class="about-card-desc">A desktop that runs in a browser tab</div>
              </div>
            </div>
            <div class="info-row"><span>Engine</span><span>HTML + CSS + JavaScript</span></div>
            <div class="info-row"><span>Storage</span><span>localStorage</span></div>
            <div class="info-row"><span>Frameworks</span><span>None (vanilla)</span></div>
            <div class="info-row"><span>Apps</span><span>Notes · Terminal · Files · Settings</span></div>
            <div class="info-row"><span>License</span><span>MIT</span></div>
          </div>

        </div>
      </div>
    `;

    _bindEvents(container);
    _calcStorage();
  }

  // events
  function _bindEvents (container) {

    // panel navigation
    container.querySelectorAll('.settings-nav-item').forEach(item => {
      item.addEventListener('click', () => {
        _activePanel = item.dataset.panel;
        container.querySelectorAll('.settings-nav-item').forEach(i =>
          i.classList.toggle('active', i.dataset.panel === _activePanel)
        );
        container.querySelectorAll('.settings-panel').forEach(p =>
          p.classList.toggle('active', p.dataset.panel === _activePanel)
        );
      });
    });

    // theme toggle
    $id(`${_winId}_theme_toggle`).addEventListener('click', function () {
      const isDark = BrowserOS.state.theme === 'dark';
      BrowserOS.setTheme(isDark ? 'light' : 'dark');
      this.classList.toggle('on', !isDark);
      this.setAttribute('aria-checked', String(!isDark));
    });

    // accent swatches
    container.querySelectorAll('.color-swatch').forEach(swatch => {
      swatch.addEventListener('click', () => {
        BrowserOS.setAccent(swatch.dataset.color);
        container.querySelectorAll('.color-swatch').forEach(s =>
          s.classList.toggle('active', s.dataset.color === swatch.dataset.color)
        );
      });
    });

    // wallpaper thumbs
    container.querySelectorAll('.wp-thumb').forEach(thumb => {
      thumb.addEventListener('click', () => {
        BrowserOS.setWallpaper(thumb.dataset.wallpaper);
        container.querySelectorAll('.wp-thumb').forEach(t =>
          t.classList.toggle('active', t.dataset.wallpaper === thumb.dataset.wallpaper)
        );
      });
    });

    // clear data
    $id(`${_winId}_clear_btn`).addEventListener('click', () => {
      if (confirm('This will erase all notes, files, and settings. Continue?')) {
        localStorage.clear();
        BrowserOS.notify('All data cleared. Reloading…');
        setTimeout(() => location.reload(), 1200);
      }
    });
  }

  // how much localstorage were using
  function _calcStorage () {
    const el = $id(`${_winId}_storage_sub`);
    if (!el) return;
    try {
      const bytes = new Blob(Object.values(localStorage)).size;
      const kb    = (bytes / 1024).toFixed(1);
      el.textContent = `${kb} KB used`;
    } catch (_) {
      el.textContent = 'Unable to calculate';
    }
  }

  // public api
  return {
    init (winId, container) {
      _winId = winId;
      render(container);
    },
  };
})();
