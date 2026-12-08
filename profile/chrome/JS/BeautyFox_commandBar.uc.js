// ==UserScript==
// @name		BeautyFox - Command Bar
// @description Adds a bunch of elements such as buttons, menus, etc... related to command bar.
// @author		AngelBruni
// @loadorder   3
// ==/UserScript==

// ATTENTION: Most of this code is TERRIBLE, no worries, Geckium will bring a better one.

window.addEventListener('close', function() {
	const commandBarCollapsed = document.getElementById("commandBar").getAttribute("collapsed") === "true";
	pref('BeautyFox.option.commandBar').set.bool(!commandBarCollapsed);
});	

function createCBHomeButton() {
    try {
        const cbHomeButtonLabel = "Home";
        CustomizableUI.createWidget({
            id: 'cBHomeButton',
            defaultArea: CustomizableUI.AREA_BOOKMARKS,
            removable: true,
            label: cbHomeButtonLabel,
            tooltiptext: cbHomeButtonLabel,
            onCommand: function () { BrowserHome(event); },
            onCreated: function (button) {
                button.setAttribute('data-l10n-id', 'home_button');
                return button;
            },
        });
    }
    catch (e) { Components.utils.reportError(e); }
}

function createCBReadMailButton() {
    try {
        const cbReadMailButtonLabel = "Read mail";
        CustomizableUI.createWidget({
            id: 'cBReadMailButton',
            defaultArea: CustomizableUI.AREA_BOOKMARKS,
            removable: true,
            label: cbReadMailButtonLabel,
            tooltiptext: cbReadMailButtonLabel,
            onCommand: function () {
                _ucUtils.loadURI(window, {
                    url: 'mailto:',
                    where: "tab"
                });;
            },
            onCreated: function (button) {
                button.setAttribute('locale', 'ReadMail');
                return button;
            },
        });
    }
    catch (e) { Components.utils.reportError(e); }
}

function mailWithWindowsLive() {
    _ucUtils.loadURI(window, {
        url: 'https://outlook.live.com/mail',
        where: 'tab'
    });
}

function translatePage() {
    _ucUtils.loadURI(window, {
        url: "https://translate.google.com/translate?sl=auto&tl=en&u=" + encodeURIComponent(gBrowser.selectedBrowser.currentURI.spec),
        where: "tab"
    });
}

function findMoreAccelerators() {
    _ucUtils.loadURI(window, {
        url: 'https://addons.mozilla.org',
        where: 'tab'
    });
}

function reportUnsafeWebsite() {
    _ucUtils.loadURI(window, {
        url: 'https://www.microsoft.com/en-us/wdsi/support/report-unsafe-site',
        where: 'tab'
    });
}

function toggleToolbar(toolbarId) {
	const toolbar = document.getElementById(toolbarId);
	setToolbarVisibility(toolbar, !!toolbar.getAttribute("inactive"), true, false);
}

// ---- Command bar menus, laid out and worded as in Internet Explorer's own command bar ----

function cbIsToolbarShown(toolbar) {
    return !!toolbar && !toolbar.collapsed && toolbar.getAttribute('collapsed') !== 'true' && !toolbar.hasAttribute('inactive');
}

function cbToggleToolbar(toolbarId) {
    const toolbar = document.getElementById(toolbarId);
    if (!toolbar) return;
    if (toolbarId === 'addonbar' && window.ie8ToggleStatusBar) return window.ie8ToggleStatusBar();
    setToolbarVisibility(toolbar, !cbIsToolbarShown(toolbar), true, false);
}

// The command bar here is the group of buttons on the tab row (Home, Feeds, Mail, Print, Page, Safety, Tools, Help); showing or
// hiding it is done with an attribute on the window (see _tweaks.css) and remembered in a pref.
const CB_HIDDEN_PREF = 'RinFox.CommandBar.Hidden';
function cbCommandBarShown() {
    return document.documentElement.getAttribute('ie8-commandbar-hidden') !== 'true';
}
function cbApplyCommandBarState() {
    document.documentElement.setAttribute('ie8-commandbar-hidden', Services.prefs.getBoolPref(CB_HIDDEN_PREF, false) ? 'true' : 'false');
}
function cbToggleCommandBar() {
    Services.prefs.setBoolPref(CB_HIDDEN_PREF, cbCommandBarShown());
    cbApplyCommandBarState();
}
cbApplyCommandBarState();

function cbPrefToggle(name) {
    Services.prefs.setBoolPref(name, !Services.prefs.getBoolPref(name, false));
}

// "Add site to Apps": IE pins the site to the Start screen; here it puts an Internet Shortcut in the Start menu.
async function addSiteToApps() {
    try {
        const uri = gBrowser.currentURI;
        if (!/^https?:/i.test(uri.spec)) return;
        const title = (gBrowser.contentTitle || uri.host || 'Site').replace(/[\\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'Site';
        const progs = Services.dirsvc.get('Progs', Ci.nsIFile).path;
        await IOUtils.writeUTF8(PathUtils.join(progs, title + '.url'), '[InternetShortcut]\r\nURL=' + uri.spec + '\r\n');
    } catch (e) { console.error(e); }
}

function customZoom() {
    const cur = { value: String(Math.round(ZoomManager.zoom * 100)) };
    if (Services.prompt.prompt(window, 'Custom Zoom', 'Zoom percentage (10 to 500):', cur, null, {})) {
        const n = parseInt(cur.value, 10);
        if (n >= 10 && n <= 500) FullZoom.setZoom(n / 100);
    }
}

const CB_TEXT_SIZES = [['Largest', 1.5], ['Larger', 1.25], ['Medium', 1], ['Smaller', 0.85], ['Smallest', 0.7]];
function cbSetTextSize(f) {
    const bc = gBrowser.selectedBrowser.browsingContext;
    try { bc.textZoom = f; } catch (e) { gBrowser.selectedBrowser.textZoom = f; }
}
function cbGetTextSize() {
    try { return gBrowser.selectedBrowser.browsingContext.textZoom || 1; } catch (e) { return 1; }
}

function cbDevTools() {
    try { gDevToolsBrowser.toggleToolboxCommand(gBrowser); }
    catch (e) { document.getElementById('key_toggleToolbox')?.doCommand(); }
}

function cbForceEncodingDetection() {
    try { BrowserCommands.forceEncodingDetection(); }
    catch (e) { try { BrowserForceEncodingDetection(); } catch (e2) { console.error(e2); } }
}

function cbPageInfo(tab) {
    try { BrowserCommands.pageInfo(null, tab); } catch (e) { BrowserPageInfo(null, tab); }
}

const cBPageMenu = createMenu({
    id: 'cBPageMenu',
    name: 'Page',
    locale: 'Page',
    items: [
        { type: 'app', id: 'cBPage_newWindow', name: 'New window', image: 'chrome://browser/skin/window.svg', accelText: 'Ctrl+N', command: () => OpenBrowserWindow() },
        { type: 'app', id: 'cBPage_addToApps', name: 'Add site to Apps', command: () => addSiteToApps() },
        { type: 'separator' },
        { type: 'app', id: 'cBPage_cut', name: 'Cut', image: 'chrome://browser/skin/edit-cut.svg', accelText: 'Ctrl+X', command: () => goDoCommand('cmd_cut') },
        { type: 'app', id: 'cBPage_copy', name: 'Copy', image: 'chrome://devtools/skin/images/copy.svg', accelText: 'Ctrl+C', command: () => goDoCommand('cmd_copy') },
        { type: 'app', id: 'cBPage_paste', name: 'Paste', image: 'chrome://browser/skin/edit-paste.svg', accelText: 'Ctrl+V', command: () => goDoCommand('cmd_paste') },
        { type: 'separator' },
        { type: 'app', id: 'cBPage_saveAs', name: 'Save as...', image: 'chrome://browser/skin/save.svg', accelText: 'Ctrl+S', command: () => saveBrowser(gBrowser.selectedBrowser) },
        { type: 'app', id: 'cBPage_sendPageByEMail', name: 'Send page by e-mail...', image: 'chrome://browser/skin/mail.svg', command: () => MailIntegration.sendLinkForBrowser(gBrowser.selectedBrowser) },
        { type: 'app', id: 'cBPage_sendLinkbyEMail', name: 'Send link by e-mail...', image: 'chrome://browser/skin/mail.svg', command: () => MailIntegration.sendLinkForBrowser(gBrowser.selectedBrowser) },
        { type: 'app', id: 'cBPage_editWithWord', name: 'Edit with Microsoft Word', disabled: true },
        { type: 'separator' },
        { type: 'app', id: 'cBPage_compatibilityViewSettings', name: 'Compatibility View settings', disabled: true },
        { type: 'separator' },
        {
            type: 'subdir',
            id: 'cBPage_zoom',
            name: 'Zoom (100%)',
            image: 'chrome://global/skin/icons/search-glass.svg',
            items: [
                { type: 'app', id: 'cBPage_zoomIn', name: 'Zoom in', accelText: 'Ctrl +', command: () => FullZoom.enlarge() },
                { type: 'app', id: 'cBPage_zoomOut', name: 'Zoom out', accelText: 'Ctrl -', command: () => FullZoom.reduce() },
                { type: 'separator' },
                { type: 'app', id: 'cBPage_setZoom400', name: '400%', command: () => FullZoom.setZoom(4) },
                { type: 'app', id: 'cBPage_setZoom300', name: '300%', command: () => FullZoom.setZoom(3) },
                { type: 'app', id: 'cBPage_setZoom250', name: '250%', command: () => FullZoom.setZoom(2.5) },
                { type: 'app', id: 'cBPage_setZoom200', name: '200%', command: () => FullZoom.setZoom(2) },
                { type: 'app', id: 'cBPage_setZoom175', name: '175%', command: () => FullZoom.setZoom(1.75) },
                { type: 'app', id: 'cBPage_setZoom150', name: '150%', command: () => FullZoom.setZoom(1.5) },
                { type: 'app', id: 'cBPage_setZoom125', name: '125%', command: () => FullZoom.setZoom(1.25) },
                { type: 'app', id: 'cBPage_setZoom100', name: '100%', accelText: 'Ctrl+0', command: () => FullZoom.setZoom(1) },
                { type: 'app', id: 'cBPage_setZoom075', name: '75%', command: () => FullZoom.setZoom(.75) },
                { type: 'app', id: 'cBPage_setZoom050', name: '50%', command: () => FullZoom.setZoom(.5) },
                { type: 'separator' },
                { type: 'app', id: 'cBPage_zoomCustom', name: 'Custom...', command: () => customZoom() },
            ],
        },
        {
            type: 'subdir',
            id: 'cBPage_textSize',
            name: 'Text size',
            items: CB_TEXT_SIZES.map(([n, f]) => ({
                type: 'app', id: 'cBPage_textSize' + n, name: n, itemType: 'radio', group: 'cBPageTextSize', checked: f === 1,
                command: () => cbSetTextSize(f),
            })),
        },
        {
            type: 'subdir',
            id: 'cBPage_style',
            name: 'Style',
            items: [
                { type: 'app', id: 'cBPage_clientEdge', name: 'Client Edge', itemType: 'checkbox', checked: true, command: () => Services.prefs.setBoolPref('yarinfox.pageClientEdge', !Services.prefs.getBoolPref('yarinfox.pageClientEdge', true)) },
                { type: 'separator' },
                { type: 'app', id: 'cBPage_noStyle', name: 'No style', itemType: 'radio', group: 'cBPageStyle', command: () => gPageStyleMenu.disableStyle() },
                { type: 'app', id: 'cBPage_defaultStyle', name: 'Default style', itemType: 'radio', group: 'cBPageStyle', checked: true, command: () => gPageStyleMenu.switchStyleSheet(null) },
            ],
        },
        {
            type: 'subdir',
            id: 'cBPage_encoding',
            name: 'Encoding',
            items: [
                { type: 'app', id: 'cBPage_encodingAuto', name: 'Auto-Select', command: () => cbForceEncodingDetection() },
                { type: 'separator' },
                { type: 'app', id: 'cBPage_encodingWestern', name: 'Western European (Windows)', itemType: 'radio', group: 'cBPageEncoding', disabled: true },
                { type: 'app', id: 'cBPage_encodingUTF8', name: 'Unicode (UTF-8)', itemType: 'radio', group: 'cBPageEncoding', checked: true, disabled: true },
                { type: 'subdir', id: 'cBPage_encodingMore', name: 'More', disabled: true, items: [] },
            ],
        },
        { type: 'app', id: 'cBPage_caretBrowsing', name: 'Caret browsing', accelText: 'F7', command: () => gBrowser.toggleCaretBrowsing() },
        { type: 'separator' },
        { type: 'app', id: 'cBPage_properties', name: 'Properties', command: () => BrowserCommands.pageInfo() },
        { type: 'app', id: 'cBPage_viewSource', name: 'View source', command: () => BrowserCommands.viewSource(window.gBrowser.selectedBrowser) },
    ],
});
cBPageMenu.init();

// Cut / Copy / Paste are greyed out unless they can run; Zoom shows the page's zoom; Text size shows the current size.
function cbCommandEnabled(cmd) {
    try {
        const c = document.commandDispatcher.getControllerForCommand(cmd);
        return !!c && c.isCommandEnabled(cmd);
    } catch (e) { return false; }
}
cBPageMenu._externalAppPopup.addEventListener('popupshowing', (e) => {
    if (e.target !== cBPageMenu._externalAppPopup) return;
    for (const [id, cmd] of [['cBPage_cut', 'cmd_cut'], ['cBPage_copy', 'cmd_copy'], ['cBPage_paste', 'cmd_paste']]) {
        document.getElementById(id)?.toggleAttribute('disabled', !cbCommandEnabled(cmd));
    }
    try { document.getElementById('cBPage_zoom')?.setAttribute('label', 'Zoom (' + Math.round(ZoomManager.zoom * 100) + '%)'); } catch (err) { }
    document.getElementById('cBPage_clientEdge')?.toggleAttribute('checked', Services.prefs.getBoolPref('yarinfox.pageClientEdge', true));
    const ts = cbGetTextSize();
    for (const [n, f] of CB_TEXT_SIZES) {
        document.getElementById('cBPage_textSize' + n)?.toggleAttribute('checked', Math.abs(f - ts) < 0.01);
    }
});

// Page > Style > Client Edge: the 2px sunken grey edge around the page area (Windows' "client edge"); on by default
function cbApplyClientEdge() {
    document.documentElement.toggleAttribute('yf-noedge', !Services.prefs.getBoolPref('yarinfox.pageClientEdge', true));
}
Services.prefs.addObserver('yarinfox.pageClientEdge', cbApplyClientEdge);
window.addEventListener('unload', () => Services.prefs.removeObserver('yarinfox.pageClientEdge', cbApplyClientEdge), { once: true });
cbApplyClientEdge();

const cBSafetyMenu = createMenu({
    id: 'cBSafetyMenu',
    name: 'Safety',
    locale: 'Safety',
    items: [
        { type: 'app', id: 'cBSafety_deleteBrowsingHistory', name: 'Delete browsing history...', image: 'chrome://devtools/skin/images/clear.svg', accelText: 'Ctrl+Shift+Del', command: () => Sanitizer.showUI(window) },
        { type: 'app', id: 'cBSafety_inPrivateBrowsing', name: 'InPrivate Browsing', image: 'chrome://browser/skin/privateBrowsing.svg', accelText: 'Ctrl+Shift+P', command: () => OpenBrowserWindow({private: true}) },
        { type: 'app', id: 'cBSafety_trackingProtection', name: 'Turn on Tracking Protection', command: () => cbPrefToggle('privacy.trackingprotection.enabled') },
        { type: 'app', id: 'cBSafety_doNotTrack', name: 'Turn on Do Not Track requests', command: () => cbPrefToggle('privacy.donottrackheader.enabled') },
        { type: 'app', id: 'cBSafety_activeXFiltering', name: 'ActiveX Filtering', disabled: true },
        { type: 'app', id: 'cBSafety_webpagePrivacyReport', name: 'Webpage privacy report...', command: () => cbPageInfo('permTab') },
        { type: 'separator' },
        { type: 'app', id: 'cBSafety_securityReport', name: 'Security report', command: () => cbPageInfo('securityTab') },
        { type: 'app', id: 'cBSafety_internationalWebsiteAddress', name: 'International website address', disabled: true },
        {
            type: 'subdir',
            id: 'cBSafety_smartScreenFilter',
            name: 'Windows Defender SmartScreen Filter',
            items: [
                { type: 'app', id: 'cBSafety_checkWebsite', name: 'Check this website', command: () => _ucUtils.loadURI(window, { url: 'https://transparencyreport.google.com/safe-browsing/search?url=' + encodeURIComponent(gBrowser.selectedBrowser.currentURI.spec), where: 'tab' }) },
                { type: 'app', id: 'cBSafety_turnOffSmartScreen', name: 'Turn off Windows Defender SmartScreen...', command: () => { const on = Services.prefs.getBoolPref('browser.safebrowsing.malware.enabled', true); Services.prefs.setBoolPref('browser.safebrowsing.malware.enabled', !on); Services.prefs.setBoolPref('browser.safebrowsing.phishing.enabled', !on); } },
                { type: 'app', id: 'cBSafety_reportUnsafeWebsite', name: 'Report unsafe website', command: () => reportUnsafeWebsite() },
            ]
        },
    ],
});
cBSafetyMenu.init();

cBSafetyMenu._externalAppPopup.addEventListener('popupshowing', (e) => {
    if (e.target !== cBSafetyMenu._externalAppPopup) return;
    const tp = Services.prefs.getBoolPref('privacy.trackingprotection.enabled', false);
    document.getElementById('cBSafety_trackingProtection')?.setAttribute('label', (tp ? 'Turn off' : 'Turn on') + ' Tracking Protection');
    const dnt = Services.prefs.getBoolPref('privacy.donottrackheader.enabled', false);
    document.getElementById('cBSafety_doNotTrack')?.setAttribute('label', (dnt ? 'Turn off' : 'Turn on') + ' Do Not Track requests');
    const ss = Services.prefs.getBoolPref('browser.safebrowsing.malware.enabled', true);
    document.getElementById('cBSafety_turnOffSmartScreen')?.setAttribute('label', (ss ? 'Turn off' : 'Turn on') + ' Windows Defender SmartScreen...');
});

function openWindowsUpdate() { runFile("control.exe", "/name Microsoft.WindowsUpdate") };

const cBToolsMenu = createMenu({
    id: 'cBToolsMenu',
    name: 'Tools',
    locale: 'Tools',
    items: [
        { type: 'app', id: 'cBTools_diagnoseConnectionProblems', name: 'Fix connection problems...', command: () => runFile("msdt.exe", "-skip TRUE -path C:\\Windows\\diagnostics\\system\\networking -ep NetworkDiagnosticsConnectivity") },
        { type: 'app', id: 'cBTools_reopenLastBrowsingSession', name: 'Reopen last browsing session', command: () => SessionStore.restoreLastSession() },
        { type: 'separator' },
        {
            type: 'subdir',
            id: 'cBTools_popUpBlocker',
            name: 'Pop-up Blocker',
            image: 'chrome://browser/skin/notification-icons/popup.svg',
            items: [
                { type: 'app', id: 'cBTools_turnOffPopUpBlocker', name: 'Turn off Pop-up Blocker', command: () => cbPrefToggle('dom.disable_open_during_load') },
                { type: 'app', id: 'cBTools_popUpBlockerSettings', name: 'Pop-up Blocker settings', command: () => _ucUtils.loadURI(window, { url: 'about:preferences#privacy', where: 'tab' }) },
            ]
        },
        { type: 'app', id: 'cBTools_viewDownloads', name: 'View downloads', command: () => (window.ie8OpenDownloadsFolder ? window.ie8OpenDownloadsFolder() : PlacesCommandHook.showPlacesOrganizer('Downloads')) },
        { type: 'app', id: 'cBTools_manageAddOns', name: 'Manage add-ons', image: 'chrome://devtools/skin/images/debugging-addons.svg', command: () => (window.ie8OpenAddons ? window.ie8OpenAddons() : _ucUtils.loadURI(window, { url: 'about:addons', where: 'tab' })) },
        { type: 'separator' },
        { type: 'app', id: 'cBTools_compatibilityViewSettings', name: 'Compatibility View settings', disabled: true },
        { type: 'app', id: 'cBTools_fullScreen', name: 'Full screen', image: 'chrome://browser/skin/fullscreen.svg', accelText: 'F11', command: () => (window.BrowserCommands?.fullScreen ? BrowserCommands.fullScreen() : BrowserFullScreen()) },
        {
            type: 'subdir',
            id: 'cBTools_toolbars',
            name: 'Toolbars',
            items: [
                { type: 'app', id: 'cBTools_menuBar', name: 'Menu bar', command: () => cbToggleToolbar('toolbar-menubar') },
                { type: 'app', id: 'cBTools_favoritesBar', name: 'Favorites bar', command: () => BookmarkingUI.toggleBookmarksToolbar('shortcut') },
                { type: 'app', id: 'cBTools_commandBar', name: 'Command bar', command: () => cbToggleCommandBar() },
                { type: 'app', id: 'cBTools_statusBar', name: 'Status bar', command: () => cbToggleToolbar('addonbar') },
                { type: 'separator' },
                { type: 'app', id: 'cBTools_disableAddOns', name: 'Disable add-ons', disabled: true },
                { type: 'app', id: 'cBTools_manageAddOns2', name: 'Manage add-ons', command: () => (window.ie8OpenAddons ? window.ie8OpenAddons() : _ucUtils.loadURI(window, { url: 'about:addons', where: 'tab' })) },
                { type: 'separator' },
                { type: 'app', id: 'cBTools_lockToolbars', name: 'Lock the toolbars', itemType: 'checkbox', checked: true, disabled: true },
                { type: 'app', id: 'cBTools_customize', name: 'Customize', command: () => gCustomizeMode.enter() },
            ]
        },
        {
            type: 'subdir',
            id: 'cBTools_explorerBars',
            name: 'Explorer bars',
            items: [
                { type: 'app', id: 'cBTools_favorites', name: 'Favorites', accelText: 'Ctrl+Shift+I', command: () => (window.ie8fcExplorerBar ? ie8fcExplorerBar('viewBookmarksSidebar') : SidebarController.toggle('viewBookmarksSidebar')) },
                { type: 'app', id: 'cBTools_history', name: 'History', accelText: 'Ctrl+Shift+H', command: () => (window.ie8fcExplorerBar ? ie8fcExplorerBar('viewHistorySidebar') : SidebarController.toggle('viewHistorySidebar')) },
                { type: 'app', id: 'cBTools_feeds', name: 'Feeds', accelText: 'Ctrl+Shift+J', command: () => (window.ie8fcExplorerBar ? ie8fcExplorerBar('viewIE8FeedsSidebar') : null) },
            ]
        },
        { type: 'separator' },
        { type: 'app', id: 'cBTools_f12DeveloperTools', name: 'F12 Developer Tools', command: () => cbDevTools() },
        { type: 'separator' },
        { type: 'app', id: 'cBTools_suggestedSites', name: 'Suggested Sites', disabled: true },
        { type: 'separator' },
        { type: 'app', id: 'cBTools_internetOptions', name: 'Internet options', image: 'chrome://devtools/skin/images/settings.svg', command: () => openInternetOptions() },
    ],
});
cBToolsMenu.init();

const cBToolbarMenuItems = [
    ['cBTools_menuBar', 'toolbar-menubar'],
    ['cBTools_favoritesBar', 'PersonalToolbar'],
    ['cBTools_commandBar', 'commandBar'],
    ['cBTools_statusBar', 'addonbar'],
];

function updateCBToolbarMenuChecks() {
    for (const [menuItemId, toolbarId] of cBToolbarMenuItems) {
        const menuItem = document.getElementById(menuItemId);
        if (!menuItem) continue;
        menuItem.setAttribute('type', 'checkbox');
        menuItem.setAttribute('autocheck', 'false');
        menuItem.toggleAttribute('checked', toolbarId === 'commandBar' ? cbCommandBarShown() : cbIsToolbarShown(document.getElementById(toolbarId)));
    }
    document.getElementById('cBTools_reopenLastBrowsingSession')?.toggleAttribute('disabled', !SessionStore.canRestoreLastSession);
    document.getElementById('cBTools_turnOffPopUpBlocker')?.setAttribute('label',
        Services.prefs.getBoolPref('dom.disable_open_during_load', true) ? 'Turn off Pop-up Blocker' : 'Turn on Pop-up Blocker');
}

cBToolsMenu._externalAppPopup.addEventListener('popupshowing', updateCBToolbarMenuChecks);
updateCBToolbarMenuChecks();

function openInternetOptions() { runFile("control.exe", "inetcpl.cpl") };

const cBHelpMenu = createMenu({
    id: 'cBHelpMenu',
    image: 'url(chrome://global/skin/icons/help.svg)',
    name: 'Help',
    locale: 'Help',
    items: [
        {
            type: 'app',
            id: 'cBHelp_internetExplorerHelp',
            name: 'Internet Explorer Help',
            locale: 'InternetExplorerHelp',
            accelText: 'F1',
            command: () => openHelpLink('firefox-help'),
        },
        {
            type: 'separator',
        },
        {
            type: 'app',
            id: 'cBHelp_whatsNewInBeautyFox',
            name: "What's new in BeautyFox",
            locale: "NewBeautyFox",
            special: true,
            command: () => _ucUtils.loadURI(window,{url: 'chrome://userchrome/content/temppages/changelogs/ob-1.0.2.html', where: 'tab'}),
        },
        {
            type: 'separator',
            special: true
        },
        {
            type: 'app',
            id: 'cBHelp_whatsNewInIE',
            name: "What's new in Internet Explorer",
            locale: "NewIE",
            command: () => openWhatsNewIE()
        },
        {
            type: 'app',
            id: 'cBHelp_onlineSupport',
            name: 'Online support',
            locale: 'OnlineSupport',
            command: () => sendFeedbackLink()
        },
        {
            type: 'separator',
        },
        {
            type: 'app',
            id: 'cBHelp_aboutInternetExplorer',
            name: 'About Internet Explorer',
            locale: 'aboutIE',
            command: () => openAboutDialog(),
        },
    ],
});
cBHelpMenu.init();

function isIE8Appearance() {
    return Services.prefs.getBoolPref('RinFox.Appearance.IE8', false);
}

function openWhatsNewIE() {
    var whatsNewURL;
    if (isIE8Appearance()) { whatsNewURL = 'https://web.archive.org/web/20110322221930id_/http://windows.microsoft.com/en-US/internet-explorer/products/ie-8/welcome'; }
    else { whatsNewURL = 'https://web.archive.org/web/20090101033733id_/http://www.microsoft.com/windows/ie/ie7/tour/fre/default.mspx'; }
    _ucUtils.loadURI(window, {
        url: whatsNewURL, 
        where: 'tab'
    })
}

function sendFeedbackLink() {
    var SecondFeedBackURL;
    if (isIE8Appearance()) { SecondFeedBackURL = 'https://web.archive.org/web/20100901073034id_/http://support.microsoft.com/default.aspx'; }
    else { SecondFeedBackURL = 'https://web.archive.org/web/20080229025247id_/http://www.microsoft.com/windows/products/winfamily/ie/iefaq.mspx'; }
    _ucUtils.loadURI(window, {
        url: SecondFeedBackURL, 
        where: 'tab'
    })
}
// #endregion

const RINFOX_COMMANDBAR_LABEL_MODE_PREF = 'RinFox.CommandBar.LabelMode';

function updateCommandbarAppearance() {
    const commandbarContainers = [
        document.getElementById('commandBar'),
        document.querySelector('#TabsToolbar > .toolbar-items')
    ].filter(Boolean);
    const mode = Services.prefs.getIntPref(RINFOX_COMMANDBAR_LABEL_MODE_PREF, 0);

    for (const container of commandbarContainers) {
        switch (mode) {
            case 1:
                container.setAttribute('commandbaritem', 'text');
                break;
            case 2:
                container.setAttribute('commandbaritem', 'selective');
                break;
            case 3:
                container.setAttribute('commandbaritem', 'icons');
                break;
            case 4:
                container.setAttribute('commandbaritem', 'texticon');
                break;
            default:
                container.removeAttribute('commandbaritem');
                break;
        }
    }
}

// Customize options: large icons, and stop/refresh buttons before the address bar (Cortana)
function updateCommandbarExtras() {
    const root = document.documentElement;
    root.toggleAttribute('commandbarlarge', Services.prefs.getBoolPref('RinFox.CommandBar.LargeIcons', false));
    const before = Services.prefs.getBoolPref('RinFox.CommandBar.StopRefreshBefore', false);
    root.toggleAttribute('ie8-stopbefore', before);
    const sr = document.getElementById('stop-reload-button');
    const uc = document.getElementById('urlbar-container');
    if (sr && uc && sr.parentNode === uc.parentNode) {
        if (before) { if (sr.nextElementSibling !== uc) uc.before(sr); }
        else if (uc.nextElementSibling !== sr) uc.after(sr);
    }
}

const commandbarLabelModeObserver = {
    observe() {
        updateCommandbarAppearance();
        updateCommandbarExtras();
    }
};

Services.prefs.addObserver('RinFox.CommandBar.', commandbarLabelModeObserver);
window.addEventListener('unload', function () {
    Services.prefs.removeObserver('RinFox.CommandBar.', commandbarLabelModeObserver);
}, { once: true });
updateCommandbarAppearance();
updateCommandbarExtras();
// At start-up the toolbar items are not always in place yet, and Customize mode can put them back: apply again then.
window.addEventListener('load', updateCommandbarExtras, { once: true });
setTimeout(updateCommandbarExtras, 1000);
setTimeout(updateCommandbarExtras, 3000);
window.addEventListener('aftercustomization', function () { setTimeout(updateCommandbarExtras, 0); }, true);

function openRinFoxAboutDialog() {
    for (const aboutWindow of Services.wm.getEnumerator('Browser:About')) {
        if (!aboutWindow.closed) {
            aboutWindow.focus();
            return;
        }
    }

    window.openDialog(
        'chrome://browser/content/aboutDialog.xhtml',
        '',
        'chrome,centerscreen,resizable=no,dependent,modal'
    );
}

window.openAboutDialog = openRinFoxAboutDialog;