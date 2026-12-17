// Builds the two self-patching userscripts (VORAPIS and StarTube) in this folder's parent.
// Run with: node build-loaders.js
const fs = require('fs');
const path = require('path');
const base = path.join(__dirname, '..') + '/';
const engine = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8').replace(/if \(typeof module[\s\S]*$/, '');
const vp = JSON.parse(fs.readFileSync(base + 'vorapis/patches.json', 'utf8'));
const sp = fs.readFileSync(base + 'startube/startube.patch', 'utf8');

const common = `
  var TTL = 12 * 3600 * 1000;
  function log() { try { console.log.apply(console, ['[' + NAME + ' loader]'].concat([].slice.call(arguments))); } catch (e) {} }
  function fetchText(url, cb) {
    GM_xmlhttpRequest({ method: 'GET', url: url, anonymous: true, timeout: 90000,
      onload: function (r) { if (r.status >= 200 && r.status < 300 && r.responseText) cb(null, r.responseText); else cb(new Error('HTTP ' + r.status)); },
      onerror: function () { cb(new Error('network error')); }, ontimeout: function () { cb(new Error('timeout')); } });
  }
  // Fetches the newest upstream script, patches it, and stores the result. Keeps the last good patched copy if a patch no longer fits.
  function refresh(first, done) {
    fetchText(UPSTREAM, function (err, text) {
      if (err) { log('could not download the upstream script:', err.message); if (done) done(null); return; }
      var entry;
      try { entry = { t: Date.now(), patched: true, code: build(text) }; }
      catch (e) {
        log('PATCH DID NOT FIT the new upstream script (' + e.message + '). ' + (GM_getValue(KEY, null) ? 'Keeping the last good patched copy.' : 'Running the plain upstream script without the 2009 edits.'));
        var old = GM_getValue(KEY, null);
        if (old) { old.t = Date.now(); GM_setValue(KEY, old); if (done) done(null); return; }
        entry = { t: Date.now(), patched: false, code: text };
      }
      GM_setValue(KEY, entry);
      log('stored ' + (entry.patched ? 'patched' : 'UNPATCHED') + ' copy');
      if (done) done(entry);
    });
  }
  function start() {
    var cached = GM_getValue(KEY, null);
    if (cached && cached.code) {
      run(cached.code);
      if (Date.now() - cached.t > TTL) refresh(false);
    } else {
      refresh(true, function (e) { if (e) run(e.code); });
    }
  }
`;

const vorHeader = `// ==UserScript==
// @name         Project VORAPIS (2009 player, self-patching)
// @namespace    local.vorapis.2009player
// @version      1.0.0
// @description  Downloads the newest Project VORAPIS, applies the 2009 player edits in your browser, and runs it. No server. Replaces the original VORAPIS script: disable or remove that one.
// @author       Yarinfox Reforged optional upgrade (Project VORAPIS is by eov3cv, https://vorapis.pages.dev)
// @match        https://www.youtube.com/*
// @match        https://www.googleapis.com/youtube/
// @match        https://youtube.clients6.google.com/
// @match        https://content-youtube.googleapis.com/
// @match        https://myactivity.google.com/
// @match        https://storage.googleapis.com/discovery/
// @icon         https://s.ytimg.com/yts/img/favicon_32-vflWoMFGx.png
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addElement
// @connect      vorapis.pages.dev
// @run-at       document-start
// ==/UserScript==
`;

const vorBody = `(function () {
  'use strict';
  var NAME = 'VORAPIS', KEY = 'vorapis_2009_cache_v1', UPSTREAM = 'https://vorapis.pages.dev/auto_redirect_js_revision';
  var PATCHES = ${JSON.stringify(vp)};
${engine}
  function build(text) { return ENGINE.vorBuild(text, PATCHES); }
  // Hides VORAPIS's red "version no longer supported / update" bar (it points to the plain download page).
  var HIDE = '(function(){var re=/no longer supported|please update/i;function sweep(){try{var n=document.querySelectorAll("#alerts > *,#alerts .yt-alert");for(var i=0;i<n.length;i++){if(re.test(n[i].textContent||"")&&n[i].textContent.length<600)n[i].style.setProperty("display","none","important");}}catch(e){}}new MutationObserver(sweep).observe(document,{childList:true,subtree:true});sweep();})();';
${common}
  function inject(code) {
    try { if (typeof GM_addElement === 'function') { GM_addElement('script', { textContent: code }); return; } } catch (e) { log('GM_addElement failed:', e.message); }
    try {
      var s = document.createElement('script'), tt = window.trustedTypes;
      if (tt && tt.createPolicy) { try { s.textContent = tt.createPolicy('vorapis2009loader', { createScript: function (x) { return x; } }).createScript(code); } catch (e) { s.textContent = code; } }
      else s.textContent = code;
      (document.head || document.documentElement).appendChild(s); s.remove();
    } catch (e) { log('could not start VORAPIS:', e.message); }
  }
  function ready(fn) { if (document.documentElement) fn(); else { var t = setInterval(function () { if (document.documentElement) { clearInterval(t); fn(); } }, 1); } }
  function run(code) { ready(function () { inject(code + '\\n;' + HIDE); }); }
  start();
})();
`;

const stHeader = `// ==UserScript==
// @name         StarTube (2009 player, self-patching)
// @namespace    local.startube.2009player
// @version      1.0.0
// @description  Downloads the newest StarTube, applies the 2009 embedded player edits in your browser, and runs it. No server. Replaces the original StarTube script: disable or remove that one.
// @author       Yarinfox Reforged optional upgrade (StarTube is by lightbeam24, MIT)
// @match        *://*.youtube.com/*
// @match        *://*.youtube-nocookie.com/embed/*
// @icon         https://www.youtube.com/s/desktop/71ca99b3/img/logos/favicon.ico
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_registerMenuCommand
// @connect      github.com
// @connect      raw.githubusercontent.com
// @run-at       document-idle
// ==/UserScript==
`;

const stBody = `(function () {
  'use strict';
  var NAME = 'StarTube', KEY = 'startube_2009_cache_v1', UPSTREAM = 'https://github.com/lightbeam24/StarTube/raw/refs/heads/main/StarTube.user.js';
  var PATCH = ${JSON.stringify(sp)};
${engine}
  function build(text) { return ENGINE.stBuild(text, PATCH); }
${common}
  // Preferred: run in the manager's own sandbox with the real GM_* functions. If the page's Trusted Types rules block that,
  // fall back to a page-world copy whose GM_* storage lives in localStorage (everything works except sharing the saved embed style across sites).
  var SHIM = 'var __s=function(k){return "ST_GM_"+k};var GM_getValue=function(k,d){try{var v=localStorage.getItem(__s(k));return v===null?d:JSON.parse(v)}catch(e){return d}};var GM_setValue=function(k,v){try{localStorage.setItem(__s(k),JSON.stringify(v))}catch(e){}};var GM_deleteValue=function(k){try{localStorage.removeItem(__s(k))}catch(e){}};var GM_registerMenuCommand=function(){};var unsafeWindow=window;';
  function injectPage(code) {
    try { if (typeof GM_addElement === 'function') { GM_addElement('script', { textContent: code }); return true; } } catch (e) {}
    try {
      var s = document.createElement('script'), tt = window.trustedTypes;
      s.textContent = (tt && tt.createPolicy) ? tt.createPolicy('startube2009loader', { createScript: function (x) { return x; } }).createScript(code) : code;
      (document.head || document.documentElement).appendChild(s); s.remove(); return true;
    } catch (e) { log('page injection failed:', e.message); return false; }
  }
  function run(code) {
    var i = code.indexOf('// ==/UserScript=='), body = code.slice(i + 18);
    try {
      var fn = new Function('GM_getValue', 'GM_setValue', 'GM_deleteValue', 'GM_registerMenuCommand', 'unsafeWindow', body);
      fn.call(window, GM_getValue, GM_setValue, GM_deleteValue, GM_registerMenuCommand, typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);
      return;
    } catch (e) { log('sandbox start failed (' + (e && e.message) + '); using the page-world fallback'); }
    injectPage('(function(){' + SHIM + body + '\\n})();');
  }
  start();
})();
`;

fs.writeFileSync(base + 'Vorapis-self-patching.user.js', vorHeader + vorBody);
fs.writeFileSync(base + 'StarTube-self-patching.user.js', stHeader + stBody);
console.log('ok');
