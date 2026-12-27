// files app

BrowserOS.AppModules.files = (() => {

  // state
  let _winId    = null;
  let _cwd      = '/';
  let _selected = null;   // full path of whatevers selected

  const ROOTS = ['/', '/Desktop', '/Documents', '/Notes', '/Downloads'];

  // dom helpers
  function $id (id)  { return document.getElementById(id); }
  function q  (sel) { return document.querySelector(`#${_winId}_content ${sel}`); }
  function qa (sel) { return document.querySelectorAll(`#${_winId}_content ${sel}`); }

  // render
  function render (container) {
    container.innerHTML = `
      <div class="files-layout">

        <!-- toolbar -->
        <div class="files-toolbar">
          <button class="icon-btn" id="${_winId}_back" title="Go up">
            &#8592;
          </button>
          <div class="files-path-bar" id="${_winId}_path">${_cwd}</div>
          <button class="icon-btn" id="${_winId}_new_folder" title="New folder">${BrowserOS.icon('folder', 16)} New folder</button>
          <button class="icon-btn" id="${_winId}_new_file"   title="New file">${BrowserOS.icon('file', 16)} New file</button>
        </div>

        <!-- body -->
        <div class="files-body">

          <!-- sidebar tree -->
          <div class="files-tree">
            <div class="files-tree-hdr">Places</div>
            ${ROOTS.map(p => `
              <div class="tree-item ${_cwd === p ? 'active' : ''}" data-path="${p}">
                ${BrowserOS.icon('folder', 16)} ${p === '/' ? 'Root' : p.split('/').pop()}
              </div>
            `).join('')}
          </div>

          <!-- main area -->
          <div class="files-main">
            <div class="files-main-hdr" id="${_winId}_main_hdr">${_folderName(_cwd)}</div>
            <div class="files-grid" id="${_winId}_grid">
              ${_renderGrid()}
            </div>
            <div class="files-status" id="${_winId}_status">${_statusText()}</div>
          </div>

        </div>
      </div>
    `;

    _bindEvents(container);
  }

  // render grid items
  function _renderGrid () {
    const items = BrowserOS.FS.ls(_cwd);
    if (!items) return `<div class="files-empty">Cannot read directory</div>`;
    if (!items.length) return `<div class="files-empty">This folder is empty</div>`;

    return items.map(name => {
      const fp   = _join(_cwd, name);
      const type = BrowserOS.FS.type(fp);
      const icon = BrowserOS.icon(type === 'dir' ? 'folder' : _fileIcon(name), 34);
      return `
        <div
          class="file-item ${_selected === fp ? 'selected' : ''}"
          data-path="${fp}"
          data-name="${_esc(name)}"
          data-type="${type}"
        >
          <div class="file-item-icon">${icon}</div>
          <div class="file-item-name">${_esc(name)}</div>
        </div>
      `;
    }).join('');
  }

  // helpers
  function _join (dir, name) {
    return dir === '/' ? '/' + name : dir + '/' + name;
  }

  function _folderName (path) {
    if (path === '/') return 'Root';
    return path.split('/').filter(Boolean).pop() || 'Root';
  }

  function _statusText () {
    const items = BrowserOS.FS.ls(_cwd) || [];
    const dirs  = items.filter(n => BrowserOS.FS.type(_join(_cwd, n)) === 'dir').length;
    const files = items.length - dirs;
    return `${dirs} folder${dirs !== 1 ? 's' : ''}, ${files} file${files !== 1 ? 's' : ''}`;
  }

  function _fileIcon (name) {
    const ext = name.split('.').pop().toLowerCase();
    const map  = { txt: 'text', md: 'text', js: 'code', html: 'code', css: 'code', json: 'code', png: 'image', jpg: 'image', gif: 'image' };
    return map[ext] || 'file';
  }

  function _esc (s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  // bind events
  function _bindEvents (container) {

    // back / up a folder
    $id(`${_winId}_back`).addEventListener('click', () => _navigateUp());

    // sidebar tree
    container.querySelectorAll('.tree-item').forEach(item => {
      item.addEventListener('click', () => _navigate(item.dataset.path));
    });

    // new folder
    $id(`${_winId}_new_folder`).addEventListener('click', () => {
      const name = prompt('New folder name:');
      if (!name || !name.trim()) return;
      const path = _join(_cwd, name.trim());
      if (BrowserOS.FS.mkdir(path)) {
        _refreshGrid();
        BrowserOS.notify(`Made a folder called "${name.trim()}"`);
      } else {
        BrowserOS.notify('Could not create folder (already exists?)');
      }
    });

    // new file
    $id(`${_winId}_new_file`).addEventListener('click', () => {
      const name = prompt('New file name:');
      if (!name || !name.trim()) return;
      const path = _join(_cwd, name.trim());
      if (BrowserOS.FS.write(path, '')) {
        _refreshGrid();
        BrowserOS.notify(`Made a file called "${name.trim()}"`);
      } else {
        BrowserOS.notify('Could not create file');
      }
    });

    // grid items
    _bindGridEvents(container);
  }

  // grid events (runs again after every refresh)
  function _bindGridEvents (container) {
    const grid = $id(`${_winId}_grid`);
    if (!grid) return;

    grid.querySelectorAll('.file-item').forEach(item => {

      // click selects
      item.addEventListener('click', e => {
        e.stopPropagation();
        _selected = item.dataset.path;
        grid.querySelectorAll('.file-item').forEach(i =>
          i.classList.toggle('selected', i.dataset.path === _selected)
        );
        _updateStatus();
      });

      // double click opens it
      item.addEventListener('dblclick', e => {
        e.stopPropagation();
        if (item.dataset.type === 'dir') {
          _navigate(item.dataset.path);
        } else {
          _openFile(item.dataset.path);
        }
      });

      // right click menu
      item.addEventListener('contextmenu', e => {
        e.preventDefault();
        e.stopPropagation();
        _selected = item.dataset.path;
        grid.querySelectorAll('.file-item').forEach(i =>
          i.classList.toggle('selected', i.dataset.path === _selected)
        );
        BrowserOS.showContextMenu(e.clientX, e.clientY, [
          { label: item.dataset.name, disabled: true },
          { sep: true },
          ...(item.dataset.type === 'file' ? [{ label: 'Open', action: () => _openFile(item.dataset.path) }] : []),
          { label: 'Rename…', action: () => _rename(item.dataset.path, item.dataset.name) },
          { sep: true },
          { label: 'Delete', action: () => _delete(item.dataset.path, item.dataset.name), danger: true },
        ]);
      });
    });

    // click empty space to deselect
    grid.addEventListener('click', () => {
      _selected = null;
      grid.querySelectorAll('.file-item').forEach(i => i.classList.remove('selected'));
      _updateStatus();
    });
  }

  // navigation
  function _navigate (path) {
    _cwd = path;
    _selected = null;
    _refreshAll();
  }

  function _navigateUp () {
    if (_cwd === '/') return;
    const parts = _cwd.split('/').filter(Boolean);
    parts.pop();
    _navigate(parts.length ? '/' + parts.join('/') : '/');
  }

  // open the file in notes
  function _openFile (path) {
    BrowserOS.openApp('notes');
    BrowserOS.notify(`Tip: Use Terminal → cat ${path} to read files`);
  }

  // rename
  function _rename (oldPath, oldName) {
    const newName = prompt('Rename to:', oldName);
    if (!newName || !newName.trim() || newName.trim() === oldName) return;
    const parent  = oldPath.substring(0, oldPath.lastIndexOf('/')) || '/';
    const newPath = _join(parent, newName.trim());
    if (BrowserOS.FS.rename(oldPath, newPath)) {
      _selected = newPath;
      _refreshGrid();
      BrowserOS.notify(`Renamed to "${newName.trim()}"`);
    } else {
      BrowserOS.notify('Rename failed (name already taken?)');
    }
  }

  // delete
  function _delete (path, name) {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    BrowserOS.FS.rm(path);
    if (_selected === path) _selected = null;
    _refreshGrid();
    BrowserOS.notify(`Deleted "${name}"`);
  }

  // refresh helpers
  function _refreshAll () {
    // path bar
    const pathEl = $id(`${_winId}_path`);
    if (pathEl) pathEl.textContent = _cwd;

    // header
    const hdrEl = $id(`${_winId}_main_hdr`);
    if (hdrEl) hdrEl.textContent = _folderName(_cwd);

    // sidebar
    const tree = document.querySelector(`#${_winId}_content .files-tree`);
    if (tree) {
      tree.querySelectorAll('.tree-item').forEach(item => {
        item.classList.toggle('active', item.dataset.path === _cwd);
      });
    }

    _refreshGrid();
  }

  function _refreshGrid () {
    const grid = $id(`${_winId}_grid`);
    if (grid) {
      grid.innerHTML = _renderGrid();
      _bindGridEvents(document.getElementById(`${_winId}_content`));
    }
    _updateStatus();
  }

  function _updateStatus () {
    const el = $id(`${_winId}_status`);
    if (!el) return;
    if (_selected) {
      const name = _selected.split('/').pop();
      const type = BrowserOS.FS.type(_selected);
      el.textContent = `Selected: ${name} (${type})`;
    } else {
      el.textContent = _statusText();
    }
  }

  // public api
  return {
    init (winId, container) {
      _winId    = winId;
      _cwd      = '/';
      _selected = null;
      render(container);
    },
  };
})();
