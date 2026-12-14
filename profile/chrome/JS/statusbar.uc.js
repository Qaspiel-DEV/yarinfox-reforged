
window.addEventListener("load", function() {
  var statusBar = document.getElementById('addonbar');

  const newElementDiv = document.createElement('div');
  const newElementButton = document.createElement('customtoolbarbutton');

  newElementDiv.classList.add('internet-options');
  newElementDiv.setAttribute('tooltiptext', 'Double-click to see page security settings');
  newElementButton.classList.add('zoom-button');
  newElementButton.setAttribute('tooltiptext', 'Change zoom level');

  newElementDiv.addEventListener('dblclick', function() {
    BrowserCommands.pageInfo();
  });

  const securityButton = document.createElement('customtoolbarbutton');
  securityButton.classList.add('security-button');
  securityButton.setAttribute('tooltiptext', 'InPrivate Filtering');
  securityButton.style.filter = 'saturate(0)';

  securityButton.addEventListener('click', function() {
    if (securityButton.style.filter === 'none') {
      securityButton.style.filter = 'saturate(0)';
    } else {
      securityButton.style.filter = 'none';
    }
  });

  const securitySeparator = document.createElement('div');
  securitySeparator.classList.add('security-separator');

  // The zoom control is IE11's status bar control (its pixels are cut from IE11 and the behaviour measured frame by frame): a frame shown on hover (fading in
  // 4 steps), the magnifier and percentage that cycle 100, 125, 150 and 75% when clicked, and an arrow half that opens the zoom menu on the press (Zoom in,
  // Zoom out, 400% ... 50%, Custom...). While the menu is open the arrow stays pressed. Pressing the arrow again fades the menu out and leaves the arrow looking
  // pressed, whatever the mouse does, until the next press; closing the menu any other way takes the pressed look away at once.
  const zoomFrame = document.createElement('span');
  zoomFrame.className = 'zoom-frame';
  const zoomPress = document.createElement('span');
  zoomPress.className = 'zoom-press';
  const zoomApress = document.createElement('span');
  zoomApress.className = 'zoom-apress';
  const zoomIcon = document.createElement('span');
  zoomIcon.className = 'zoom-icon';
  const zoomText = document.createElement('span');
  zoomText.className = 'zoom-text';
  const zoomArrow = document.createElement('span');
  zoomArrow.className = 'zoom-arrow';
  // the percentage for the common zoom levels is drawn from strips cut from IE11 (see userChrome.css); other levels use the browser's own text
  const zoomTiles = ['idle', 'hover', 'press'].map(k => {
    const t = document.createElement('span');
    t.className = `zoom-t zoom-t-${k}`;
    return t;
  });
  newElementButton.append(zoomFrame, zoomPress, zoomApress, ...zoomTiles, zoomIcon, zoomText, zoomArrow);

  const ZOOM_LEVELS = [4, 3, 2.5, 2, 1.75, 1.5, 1.25, 1, 0.75, 0.5];
  const ZOOM_TILE_VALUES = [30, 50, 67, 75, 80, 90, 100, 110, 120, 125, 133, 150, 170, 175, 200, 240, 250, 300, 400, 500];
  const currentPercent = () => Math.round(ZoomManager.zoom * 100);

  function updateButtonText() {
    const pct = currentPercent();
    zoomText.textContent = `${pct}%`;
    const i = ZOOM_TILE_VALUES.indexOf(pct);
    if (i >= 0) {
      newElementButton.style.setProperty('--zt-y', `${-i * 14}px`);
      newElementButton.setAttribute('zoomtile', '');
    } else {
      newElementButton.removeAttribute('zoomtile');
    }
  }

  updateButtonText();
  window.addEventListener('FullZoomChange', updateButtonText);
  window.addEventListener('TabAttrModified', updateButtonText);
  window.addEventListener('TabSelect', updateButtonText);

  const zoomPopup = document.createXULElement('menupopup');
  zoomPopup.id = 'ie8zoom-popup';
  zoomPopup.setAttribute('ie8ctx2', 'true');

  // the labels are drawn from strips cut from IE11 (see userChrome.css): item n uses row n of the strips
  let zoomItemCount = 0;
  function zoomItem(label, command, opts = {}) {
    const mi = document.createXULElement('menuitem');
    mi.setAttribute('label', label);
    mi.setAttribute('mtile', String(zoomItemCount));
    mi.style.setProperty('--mt-y', `${-22 * zoomItemCount}px`);
    // highlighted: rows 0-12 of the strip are the items, rows 13-22 the ten levels when they are the checked one (the mark is part of the picture)
    const hiRow = (opts.checked && opts.radio) ? 13 + (zoomItemCount - 2) : zoomItemCount;
    mi.style.setProperty('--mh-y', `${-22 * hiRow}px`);
    zoomItemCount++;
    // levels are radio items (only the current size is marked); the other entries are checkbox items without a mark, so the labels line up in one column
    mi.setAttribute('type', opts.radio ? 'radio' : 'checkbox');
    if (opts.accel) mi.setAttribute('acceltext', opts.accel);
    if (opts.checked) mi.setAttribute('checked', 'true');
    if (opts.disabled) mi.setAttribute('disabled', 'true');
    mi.addEventListener('command', command);
    zoomPopup.appendChild(mi);
  }

  function customZoom() {
    const val = { value: String(currentPercent()) };
    if (!Services.prompt.prompt(window, 'Custom Zoom', 'Percentage zoom:', val, null, { value: false })) return;
    const n = parseInt(val.value, 10);
    if (n >= 10 && n <= 1000) FullZoom.setZoom(Math.min(ZoomManager.MAX, Math.max(ZoomManager.MIN, n / 100)));
  }

  function fillZoomMenu() {
    zoomPopup.textContent = '';
    zoomItemCount = 0;
    const pct = currentPercent();
    const steps = [0.3, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5];
    zoomItem('Zoom in', () => {
      const next = steps.find(l => Math.round(l * 100) > currentPercent());
      if (next) FullZoom.setZoom(next);
    }, { accel: 'Ctrl +', disabled: pct >= 500 });
    zoomItem('Zoom out', () => {
      const next = [...steps].reverse().find(l => Math.round(l * 100) < currentPercent());
      if (next) FullZoom.setZoom(next);
    }, { accel: 'Ctrl -', disabled: pct <= 30 });
    zoomPopup.appendChild(document.createXULElement('menuseparator'));
    for (const l of ZOOM_LEVELS) {
      zoomItem(`${Math.round(l * 100)}%`, () => FullZoom.setZoom(l), { radio: true, checked: pct === Math.round(l * 100), accel: l === 1 ? 'Ctrl+0' : '' });
    }
    zoomPopup.appendChild(document.createXULElement('menuseparator'));
    // the dialog opens after the menu has closed, so the pressed arrow is cleared first
    zoomItem('Custom...', () => setTimeout(customZoom, 0));
  }

  // idle: nothing pressed; open: the menu is up; fading: the arrow was pressed again and the menu is fading out; stuck: the menu is gone but the arrow
  // still looks pressed (IE11 leaves it so until the next press)
  let zoomMode = 'idle';
  let zoomForceHide = false;
  let zoomWantOpen = false;
  let zoomLastPress = 0; // IE11 does not close the menu for a second press that follows the first one quickly
  // diagnostics for the zoom control: with the preference yarinfox.zoomdebug set to true, its events and states are written to zoomdebug.log in the profile folder
  const zdbg = msg => {
    try {
      if (!Services.prefs.getBoolPref('yarinfox.zoomdebug', false)) return;
      IOUtils.writeUTF8(PathUtils.join(PathUtils.profileDir, 'zoomdebug.log'), `${Math.round(performance.now())} ${msg} [mode=${zoomMode} popup=${zoomPopup.state} apress=${newElementButton.hasAttribute('apress')}]\n`, { mode: 'appendOrCreate' });
    } catch (e) { /* diagnostics only */ }
  };
  function clearPressed(instant) {
    if (!newElementButton.hasAttribute('apress')) return;
    if (instant) newElementButton.setAttribute('zoominstant', '');
    newElementButton.removeAttribute('apress');
    if (instant) requestAnimationFrame(() => requestAnimationFrame(() => newElementButton.removeAttribute('zoominstant')));
  }

  // the arrow half is the last 15px of the 79px frame (its divider sits 16px from the right edge), not just the 7px arrow glyph
  const inZoomArrow = e => e.button === 0 && e.clientX >= newElementButton.getBoundingClientRect().right - 15;
  const overZoomArrow = (x, y) => {
    const r = newElementButton.getBoundingClientRect();
    return x >= r.right - 15 && x <= r.right && y >= r.top && y <= r.bottom;
  };
  let lastX = -1, lastY = -1;
  window.addEventListener('mousemove', e => { lastX = e.clientX; lastY = e.clientY; }, true);
  let getKeyState = null;
  function leftButtonDown() {
    try {
      if (!getKeyState) {
        const { ctypes } = ChromeUtils.importESModule('resource://gre/modules/ctypes.sys.mjs');
        getKeyState = ctypes.open('user32.dll').declare('GetAsyncKeyState', ctypes.winapi_abi, ctypes.int16_t, ctypes.int32_t);
      }
      return getKeyState(0x01) < 0;
    } catch (e) { return false; }
  }

  zoomPopup.addEventListener('popupshowing', e => {
    if (e.target !== zoomPopup) return;
    zdbg('popupshowing');
    fillZoomMenu();
  });
  zoomPopup.addEventListener('popupshown', e => {
    if (e.target !== zoomPopup) return;
    zoomMode = 'open';
    newElementButton.setAttribute('apress', '');
    zdbg('popupshown');
  });
  // While the menu is open, a press on the arrow rolls the menu up before this window sees the press. IE11 fades the menu out in that case, so the
  // roll-up is cancelled and the menu's window is faded by IE8MenuFade, which then closes it.
  function startFadeOut() {
    if (zoomMode !== 'open' || zoomPopup.state !== 'open' || !window.__ie8MenuFadeOut) return false;
    if (performance.now() - zoomLastPress < 600) return false;
    zoomMode = 'fading';
    window.__ie8MenuFadeOut(zoomPopup, 165, () => {
      if (zoomMode !== 'fading') return;
      zoomMode = 'stuck';
      zoomForceHide = true;
      try { zoomPopup.hidePopup(); } finally { zoomForceHide = false; }
    });
    return true;
  }
  zoomPopup.addEventListener('popuphiding', e => {
    if (e.target !== zoomPopup || zoomForceHide) return;
    zdbg(`popuphiding x=${lastX} y=${lastY} down=${leftButtonDown()}`);
    if (zoomMode !== 'open' || !overZoomArrow(lastX, lastY) || !leftButtonDown()) return;
    if (performance.now() - zoomLastPress < 600) { zoomLastPress = performance.now(); zoomWantOpen = true; return; }
    if (startFadeOut()) e.preventDefault();
  });
  zoomPopup.addEventListener('popuphidden', e => {
    if (e.target !== zoomPopup) return;
    zdbg('popuphidden');
    if (zoomMode !== 'stuck') {
      zoomMode = 'idle';
      if (!zoomWantOpen) clearPressed(true);
    }
    if (zoomWantOpen) { zoomWantOpen = false; openZoomMenu(); }
  });
  document.getElementById('mainPopupSet').appendChild(zoomPopup);

  // The browser refuses to open the menu again for a moment after it has closed, so a refused open is retried a few times; if it never opens,
  // the pressed look is taken away again instead of being left on a button that did nothing.
  function openZoomMenu(tries = 10) {
    if (zoomPopup.state === 'open' || zoomPopup.state === 'showing') return;
    if (zoomPopup.state === 'hiding') { zoomWantOpen = true; return; }
    zoomPopup.openPopup(newElementButton, 'before_end', 3, -1);
    setTimeout(() => {
      if (zoomPopup.state !== 'closed' || zoomMode !== 'idle') return;
      zdbg('open refused, tries left ' + tries);
      if (tries > 0) openZoomMenu(tries - 1); else clearPressed(true);
    }, 40);
  }
  // the next press after the arrow was left pressed ends that state (it is a new press, so the menu opens again if it was on the arrow)
  window.addEventListener('mousedown', e => {
    zdbg(`window mousedown x=${e.clientX} y=${e.clientY}`);
    if (zoomMode !== 'stuck') return;
    zoomMode = 'idle';
    clearPressed(true);
  }, true);
  newElementButton.addEventListener('mousedown', function(e) {
    zdbg(`button mousedown x=${e.clientX} arrow=${inZoomArrow(e)}`);
    if (!inZoomArrow(e)) return;
    e.preventDefault();
    // a press on the arrow while the menu is up (the browser does not always roll the menu up for it, e.g. just after it opened) closes it the same way
    if (zoomMode === 'open' && zoomPopup.state === 'open') {
      if (performance.now() - zoomLastPress < 600) {
        // IE11: a quick second press closes the menu at once and it fades in again
        zoomLastPress = performance.now();
        zoomWantOpen = true;
        zoomForceHide = true;
        try { zoomPopup.hidePopup(); } finally { zoomForceHide = false; }
      } else startFadeOut();
      return;
    }
    zoomLastPress = performance.now();
    if (zoomPopup.state === 'showing') return;
    if (zoomMode === 'fading') return;
    newElementButton.setAttribute('apress', '');
    openZoomMenu();
  });

  newElementButton.addEventListener('click', function(e) {
    if (e.button !== 0) return;
    if (inZoomArrow(e)) return;
    const currentZoomLevel = currentPercent();

    if (currentZoomLevel === 100) {
      FullZoom.setZoom(1.25);
    } else if (currentZoomLevel === 125) {
      FullZoom.setZoom(1.5);
    } else if (currentZoomLevel === 150) {
      FullZoom.setZoom(0.75);
    } else {
      FullZoom.setZoom(1);
    }
  });

  statusBar.appendChild(newElementDiv);
  statusBar.appendChild(securityButton);
  statusBar.appendChild(securitySeparator);
  statusBar.appendChild(newElementButton);

  const cornerIcon = document.createElement('div');
  cornerIcon.classList.add('corner-icon');
  statusBar.insertBefore(cornerIcon, newElementButton.nextSibling);

  for (let i = 0; i < 7; i++) {
    const separators = document.createElement('div');
    separators.classList.add(`separator-${i + 1}`);
    statusBar.insertBefore(separators, newElementDiv);
  }

  const statusText = document.createElement('div');
  statusText.classList.add('status-text');
  statusText.textContent = '';
  statusBar.insertBefore(statusText, statusBar.firstChild);

  const statusProgress = document.createElement('progress');
  statusProgress.classList.add('status-progress');
  statusProgress.max = 100;
  statusProgress.value = 0;
  const progressSeparator = statusBar.querySelector('.separator-1');
  progressSeparator.hidden = true;
  progressSeparator.appendChild(statusProgress);

  const progressListener = {
    QueryInterface: ChromeUtils.generateQI([
      'nsIWebProgressListener',
      'nsISupportsWeakReference'
    ]),

    progressTimer: null,
    hideTimer: null,

    onProgressChange(webProgress, request, currentSelf, maximumSelf, currentTotal, maximumTotal) {
      if (!webProgress.isTopLevel || maximumTotal <= 0) {
        return;
      }

      const percentage = Math.min(95, Math.round(currentTotal / maximumTotal * 100));
      if (percentage > statusProgress.value) {
        statusProgress.value = percentage;
      }
    },

    onStateChange(webProgress, request, stateFlags) {
      if (!webProgress.isTopLevel || !(stateFlags & Ci.nsIWebProgressListener.STATE_IS_NETWORK)) {
        return;
      }

      const progressState = Ci.nsIWebProgressListener;
      if (stateFlags & progressState.STATE_START) {
        clearTimeout(this.hideTimer);
        clearInterval(this.progressTimer);
        statusProgress.value = 2;
        progressSeparator.hidden = false;
        this.progressTimer = setInterval(() => {
          if (statusProgress.value < 90) {
            statusProgress.value += 1;
          }
        }, 200);
      } else if (stateFlags & progressState.STATE_STOP) {
        clearInterval(this.progressTimer);
        this.progressTimer = null;
        statusProgress.value = 100;
        this.hideTimer = setTimeout(() => {
          progressSeparator.hidden = true;
          statusProgress.value = 0;
          this.hideTimer = null;
        }, 150);
      }
    },

    onLocationChange() {},
    onStatusChange() {},
    onSecurityChange() {}
  };

  gBrowser.addProgressListener(progressListener);
  window.addEventListener('unload', function() {
    clearInterval(progressListener.progressTimer);
    clearTimeout(progressListener.hideTimer);
    gBrowser.removeProgressListener(progressListener);
  }, { once: true });

  const originalStatusPanel = document.getElementById('statuspanel-label');
  if (originalStatusPanel) {
    let observer = new MutationObserver(mutations => {
      mutations.forEach(mutation => {
        if (mutation.attributeName === 'value') {
          statusText.textContent = originalStatusPanel.value;
          statusText.style.display = 'block';
        }
      });
    });

    observer.observe(originalStatusPanel, {
      attributes: true,
      attributeFilter: ['value']
    });

    const statusPanel = document.getElementById('statuspanel');
    let activityObserver = new MutationObserver(mutations => {
      mutations.forEach(mutation => {
        if (mutation.attributeName === 'inactive' && statusPanel.hasAttribute('inactive')) {
          statusText.style.display = 'none';
        }
      });
    });
    activityObserver.observe(statusPanel, {
      attributes: true
    });
  }

  const doneText = document.createElement('div');
  doneText.classList.add('doneText');
  doneText.textContent = 'Done';

  statusBar.appendChild(doneText);

  function updateDoneTextVisibility() {
    const statusPanel = document.querySelector('#statuspanel[type="defaultStatus"][previoustype="status"]');

    if (statusPanel && statusPanel.hasAttribute('inactive')) {
      doneText.style.display = 'flex';
    } else {
      doneText.style.display = 'none';
    }
  }

  updateDoneTextVisibility();
  new MutationObserver(updateDoneTextVisibility).observe(document.body, {
    attributes: true,
    childList: true,
    subtree: true
  });

  window.addEventListener('click', function(event) {
    const unifiedExtensionsButton = event.composedPath().find(
      node => node.id === 'unified-extensions-button'
    );

    if (
      event.button !== 0 ||
      !unifiedExtensionsButton ||
      !document.getElementById('addonbar')?.contains(unifiedExtensionsButton)
    ) {
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();

    gUnifiedExtensions.togglePanel(event);
  }, true);

  window.addEventListener('popupshown', function(event) {
    if (event.target.id !== 'unified-extensions-panel') {
      return;
    }

    const unifiedExtensionsButton = document.getElementById('unified-extensions-button');
    if (document.getElementById('addonbar')?.contains(unifiedExtensionsButton)) {
      event.target.moveToAnchor(
        unifiedExtensionsButton,
        'topright bottomright',
        0,
        0,
        false
      );
    }
  }, true);
});