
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

  // The zoom control is IE8's: a frame (shown on hover, fading in 4 steps), the magnifier and percentage that cycle 100, 125, 150 and 75%
  // when clicked, and an arrow half that opens the zoom menu (Zoom in, Zoom out, 400% ... 50%).
  const zoomFrame = document.createElement('span');
  zoomFrame.className = 'zoom-frame';
  const zoomIcon = document.createElement('span');
  zoomIcon.className = 'zoom-icon';
  const zoomText = document.createElement('span');
  zoomText.className = 'zoom-text';
  const zoomArrow = document.createElement('span');
  zoomArrow.className = 'zoom-arrow';
  newElementButton.append(zoomFrame, zoomIcon, zoomText, zoomArrow);

  const ZOOM_LEVELS = [4, 3, 2.5, 2, 1.75, 1.5, 1.25, 1, 0.75, 0.5];
  const currentPercent = () => Math.round(ZoomManager.zoom * 100);

  function updateButtonText() {
    zoomText.textContent = `${currentPercent()}%`;
  }

  updateButtonText();
  window.addEventListener('FullZoomChange', updateButtonText);
  window.addEventListener('TabAttrModified', updateButtonText);
  window.addEventListener('TabSelect', updateButtonText);

  const zoomPopup = document.createXULElement('menupopup');
  zoomPopup.id = 'ie8zoom-popup';
  zoomPopup.setAttribute('ie8ctx2', 'true');

  function zoomItem(label, command, opts = {}) {
    const mi = document.createXULElement('menuitem');
    mi.setAttribute('label', label);
    // every entry is a checkbox item (only the current size is checked) so the labels line up in one column, as in IE8
    mi.setAttribute('type', 'checkbox');
    if (opts.checked) mi.setAttribute('checked', 'true');
    if (opts.disabled) mi.setAttribute('disabled', 'true');
    mi.addEventListener('command', command);
    zoomPopup.appendChild(mi);
  }

  function fillZoomMenu() {
    zoomPopup.textContent = '';
    const pct = currentPercent();
    zoomItem('Zoom in', () => {
      const next = [...ZOOM_LEVELS].reverse().find(l => Math.round(l * 100) > currentPercent());
      if (next) FullZoom.setZoom(next);
    }, { disabled: pct >= 400 });
    zoomItem('Zoom out', () => {
      const next = ZOOM_LEVELS.find(l => Math.round(l * 100) < currentPercent());
      if (next) FullZoom.setZoom(next);
    }, { disabled: pct <= 50 });
    zoomPopup.appendChild(document.createXULElement('menuseparator'));
    for (const l of ZOOM_LEVELS) {
      zoomItem(`${Math.round(l * 100)}%`, () => FullZoom.setZoom(l), { checked: pct === Math.round(l * 100) });
    }
  }

  // IE8 fades the hover frame out as the menu comes up, even with the pointer still on the button; "open" does that. It stays on
  // while the mouse button is held after a press on the arrow rolled the menu up (the menu is about to open again).
  let zoomHold = false;
  zoomPopup.addEventListener('popupshowing', e => {
    if (e.target !== zoomPopup) return;
    fillZoomMenu();
  });
  zoomPopup.addEventListener('popupshown', e => {
    if (e.target !== zoomPopup) return;
    zoomHold = false;
    newElementButton.setAttribute('open', 'true');
  });
  zoomPopup.addEventListener('popuphiding', e => { if (e.target === zoomPopup) zoomPopup._hideAt = Date.now(); });
  zoomPopup.addEventListener('popuphidden', e => {
    if (e.target === zoomPopup && !zoomHold) newElementButton.removeAttribute('open');
  });
  document.getElementById('mainPopupSet').appendChild(zoomPopup);

  // IE8 (measured): pressing the arrow half does nothing visible until the mouse is let go; the menu then opens (fading in) and the hover
  // frame fades out at the same moment, though the pointer is still on the button. Pressing it again while the menu is open closes the
  // menu at once, and letting go opens it again, so the menu appears to stay open.
  // the arrow half is the last 15px of the 79px frame (its divider sits 16px from the right edge), not just the 7px arrow glyph
  const inZoomArrow = e => e.button === 0 && e.clientX >= newElementButton.getBoundingClientRect().right - 15;
  let zoomArmed = false;
  let zoomWantOpen = false;
  function openZoomMenu() {
    if (zoomPopup.state === 'open' || zoomPopup.state === 'showing') return;
    if (zoomPopup.state === 'hiding') { zoomWantOpen = true; return; }
    zoomPopup.openPopup(newElementButton, 'before_end', 3, -1);
  }
  zoomPopup.addEventListener('popuphidden', e => {
    if (e.target === zoomPopup && zoomWantOpen) { zoomWantOpen = false; openZoomMenu(); }
  });
  // While the menu is open, a press on the arrow rolls the menu up before this window sees the press (and the release is not seen
  // either), so the mouse button is watched: when the menu went away because of a press on the arrow, letting go of the button
  // over the arrow opens it again, as in IE8.
  let lastX = -1, lastY = -1;
  window.addEventListener('mousemove', e => { lastX = e.clientX; lastY = e.clientY; }, true);
  const overZoomArrow = (x, y) => {
    const r = newElementButton.getBoundingClientRect();
    return x >= r.right - 15 && x <= r.right && y >= r.top && y <= r.bottom;
  };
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
  zoomPopup.addEventListener('popuphiding', e => {
    if (e.target !== zoomPopup || !overZoomArrow(lastX, lastY) || !leftButtonDown()) return;
    zoomHold = true;
    const t0 = Date.now();
    const timer = setInterval(() => {
      if (leftButtonDown() && Date.now() - t0 < 6000) return;
      clearInterval(timer);
      if (Date.now() - t0 < 6000 && overZoomArrow(lastX, lastY)) openZoomMenu();
      else { zoomHold = false; newElementButton.removeAttribute('open'); }
    }, 15);
  });
  newElementButton.addEventListener('mousedown', function(e) {
    if (!inZoomArrow(e)) return;
    e.preventDefault();
    zoomArmed = true;
    if (zoomPopup.state === 'open' || zoomPopup.state === 'showing') zoomPopup.hidePopup();
  });
  window.addEventListener('mouseup', function(e) {
    if (e.button !== 0) return;
    const pressed = zoomArmed;
    zoomArmed = false;
    if (pressed && overZoomArrow(e.clientX, e.clientY)) openZoomMenu();
  }, true);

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