// Content frame script: shows IE8's own error pages (markup, style sheet and strings from ieframe.dll, see pages.js) in place of
// Firefox's about:neterror / about:certerror / about:blocked pages. Firefox's page stays in the document, hidden, and keeps doing the
// real work: the buttons and links of IE8's page press the matching Firefox buttons.
(function () {
  "use strict";
  if (Services.appinfo.processType === Services.appinfo.PROCESS_TYPE_DEFAULT) return;
  const S = {};
  try { Services.scriptloader.loadSubScript("chrome://userchrome/content/ie8err/pages.js" + (typeof __IE8ERR_VER !== "undefined" && __IE8ERR_VER !== "0" ? "?v=" + __IE8ERR_VER : ""), S); } catch (e) { return; }
  const D = S.IE8ERR;
  if (!D) return;
  const BASE = "chrome://userchrome/content/ie8err/";

  // Firefox error code -> IE8 page. Errors that need Firefox's own controls (captive portal, policy, CSP ...) keep Firefox's page, styled by ie8fc.css.
  const NET = {
    dnsNotFound: "dnserror", connectionFailure: "dnserror", netTimeout: "dnserror", netReset: "dnserror", netInterrupt: "dnserror",
    proxyConnectFailure: "dnserror", proxyResolveFailure: "dnserror", generic: "dnserror", redirectLoop: "dnserror",
    contentEncodingError: "dnserror", corruptedContentErrorv2: "dnserror", deniedPortAccess: "dnserror", unknownSocketType: "dnserror",
    fileNotFound: "dnserror", nssFailure2: "dnserror", networkProtocolError: "dnserror", harfbuzzError: "dnserror",
    malformedURI: "syntax", unknownProtocolFound: "unknownprotocol", netOffline: "offcancl", notCached: "navcancl",
  };

  const CERT_EXPIRED = /EXPIRED|NOT_YET_VALID/i;
  const CERT_DOMAIN = /BAD_CERT_DOMAIN/i;
  const CERT_REVOKED = /REVOKED/i;

  function kindOf(doc) {
    const uri = doc.documentURI || "";
    let q = {};
    try { q = Object.fromEntries(new URL(uri).searchParams); } catch (e) { /* no query */ }
    if (uri.startsWith("about:certerror")) return { kind: "cert", page: "invalidcert", q };
    if (uri.startsWith("about:blocked")) return { kind: "blocked", page: "phishsite", q };
    if (uri.startsWith("about:neterror")) {
      const page = NET[q.e];
      return page ? { kind: "net", page, q } : null;
    }
    return null;
  }

  const $ = (doc, id) => doc.getElementById(id);
  const show = (el, on) => { if (el) el.style.display = on ? "" : "none"; };

  function expand(root, id, force) {
    const block = root.getElementById ? root.getElementById(id) : root.querySelector("#" + id);
    const img = root.querySelector("#" + id + "Image");
    if (!block) return;
    const open = force !== undefined ? force : block.style.display !== "block";
    block.style.display = open ? "block" : "none";
    if (img) { img.classList.remove(open ? "ieimg-down" : "ieimg-up"); img.classList.add(open ? "ieimg-up" : "ieimg-down"); }
  }

  function link(doc, text, attrs) {
    const a = doc.createElementNS("http://www.w3.org/1999/xhtml", "a");
    a.textContent = text;
    a.setAttribute("href", "#");
    for (const [k, v] of Object.entries(attrs || {})) a.setAttribute(k, v);
    return a;
  }

  function build(doc, info) {
    const host = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
    host.id = "ie8err";
    const root = host.attachShadow({ mode: "open" });
    const wrap = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
    // parsed as HTML (innerHTML would use the XML parser on the XHTML blocked-site page)
    const parsed = new doc.defaultView.DOMParser().parseFromString("<!DOCTYPE html><html><body>" + D.pages[info.page] + "</body></html>", "text/html");
    for (const n of Array.from(parsed.body.childNodes)) wrap.append(doc.importNode(n, true));
    wrap.className = info.kind === "blocked" ? "ie8-blocked" : "ie8-plain";
    root.append(wrap);
    return { host, root };
  }

  function wire(doc, root, info) {
    // the expanders and task links of IE8's page
    root.addEventListener("click", e => {
      const t = e.target.closest ? e.target.closest("[data-expand], [data-act]") : null;
      if (!t) return;
      e.preventDefault();
      if (t.hasAttribute("data-expand")) { expand(root, t.getAttribute("data-expand")); return; }
      act(doc, info, t.getAttribute("data-act"));
    });
  }

  function act(doc, info, name) {
    const click = id => { const b = $(doc, id); if (b) b.click(); return !!b; };
    switch (name) {
      case "diagnose": sendAsyncMessage("ie8err:diagnose"); break;
      case "close":
        if (!click("returnButton")) content.history.back();
        break;
      case "home":
        click("goBackButton");
        break;
      case "override":
        if (info.kind === "cert") { click("advancedButton"); click("exceptionDialogButton"); }
        else { click("seeDetailsButton"); click("ignore_warning_link"); }
        break;
      case "back": content.history.back(); break;
      case "makeLearnPhishingURL":
      case "makeLearnMalwareURL":
        sendAsyncMessage("ie8err:open", { url: "https://support.mozilla.org/kb/how-does-phishing-and-malware-protection-work" });
        break;
      case "makeReportURL":
        if (!click("report_detection")) sendAsyncMessage("ie8err:open", { url: "https://safebrowsing.google.com/safebrowsing/report_error/" });
        break;
    }
  }

  // the parts IE8's page scripts fill in
  function fill(doc, root, info) {
    const S_ = D.strings;
    const q = sel => root.querySelector(sel);
    const mi = q("#moreInfoContainer");
    if (mi && !mi.firstChild) mi.append(link(doc, S_.L_MOREINFO_TEXT, { "data-expand": "infoBlockID" }));
    const ou = q("#offlineUserContainer");
    if (ou && !ou.firstChild) ou.append(link(doc, S_.L_OFFLINE_USERS_TEXT, { "data-expand": "offlineUserID" }));
    const nc = q("#navCancelContainer");
    if (nc && !nc.firstChild) nc.append(doc.createTextNode(S_.L_RELOAD_TEXT));
    const gb = q("#goBackContainer");
    if (gb && !gb.firstChild) {
      if (content.history.length > 1) gb.append(link(doc, S_.L_GOBACK_TEXT, { "data-act": "back" }));
      else gb.append(doc.createTextNode(S_.L_GOBACK_TEXT));
    }
    const proto = q("#protocollink");
    if (proto && info.q.u) {
      let scheme = "";
      try { scheme = new URL(info.q.u).protocol.replace(":", ""); } catch (e) { /* none */ }
      proto.setAttribute("href", "https://www.google.com/search?q=" + encodeURIComponent(scheme + " protocol handler program"));
    }
    if (info.page === "unknownprotocol") expand(root, "infoBlockID", true);
    // IE8 opens the unsafe-site page with "More information" closed (its onload toggles the block shut)
    if (info.kind === "blocked" && !root.__init) { root.__init = true; expand(root, "infoBlockID", false); }
    if (info.kind === "cert") fillCert(doc, root);
    if (info.kind === "blocked") fillBlocked(doc, root, info);
  }

  function fillCert(doc, root) {
    const q = id => root.querySelector("#" + id);
    const code = (($(doc, "errorCode") || {}).textContent || "") + " " + ((($(doc, "badCertTechnicalInfo") || {}).textContent) || "");
    const set = (id, text, on) => { const e = q(id); if (!e) return; e.textContent = on ? text : ""; e.style.display = on ? "block" : "none"; };
    const revoked = CERT_REVOKED.test(code);
    const S_ = D.strings;
    set("CertRevoked", S_.L_CertRevoked_TEXT, revoked);
    set("CertExpired", S_.L_CertExpired_TEXT, !revoked && CERT_EXPIRED.test(code));
    set("CertCNMismatch", S_.L_CertCNMismatch_TEXT, !revoked && CERT_DOMAIN.test(code));
    const unknown = !revoked && !CERT_EXPIRED.test(code) && !CERT_DOMAIN.test(code) && code.trim() !== "";
    set("CertUnknownCA", S_.L_CertUnknownCA_TEXT, unknown);
    // "Continue to this website" only when Firefox allows an exception
    const adv = $(doc, "advancedButton");
    const can = !revoked && !!adv && !adv.hidden;
    const ov = q("overridelink");
    if (ov) {
      ov.setAttribute("data-act", "override"); ov.setAttribute("href", "#");
      const row = ov.closest("h4");
      if (row) row.style.display = can ? "" : "none";
    }
  }

  function fillBlocked(doc, root, info) {
    const q = id => root.querySelector("#" + id);
    const S_ = D.strings;
    const e = info.q.e || "";
    const phishing = /phish|deceptive/i.test(e);
    const set = (id, text, on) => { const x = q(id); if (!x) return; x.textContent = on ? text : ""; x.style.display = on ? "list-item" : "none"; };
    set("PhishingThreat", S_.L_PhishingThreat_TEXT, phishing);
    set("MalwareThreat", S_.L_MalwareThreat_TEXT, !phishing);
    show(q("PhishingLearn"), phishing); show(q("MalwareLearn"), !phishing);
    const ld = q("linkdiv");
    if (ld) { try { ld.textContent = new URL(info.q.u).host; } catch (x) { /* none */ } }
    const ov = q("overrideLink");
    if (ov) { ov.setAttribute("data-act", "override"); ov.setAttribute("href", "#"); show(q("DoOverride"), true); }
  }

  function transform(doc) {
    if (!doc || doc.getElementById("ie8err")) return;
    const info = kindOf(doc);
    if (!info || !doc.body) return;
    const { host, root } = build(doc, info);
    // Firefox's own page stays, hidden
    for (const sel of [".container", "#errorPageContainer", "#errorDescriptionContainer"]) {
      for (const el of doc.querySelectorAll(sel)) el.style.setProperty("display", "none", "important");
    }
    doc.body.classList.add("ie8err-on", info.kind === "blocked" ? "ie8-phish" : "ie8-plain");
    if (info.kind === "cert") doc.body.classList.add("securityError");
    doc.body.append(host);
    // IE8's own window title for the page
    try { if (D.titles[info.page]) doc.title = D.titles[info.page]; } catch (e) { /* none */ }
    wire(doc, root, info);
    fill(doc, root, info);
    // Firefox fills its page a moment later (error code, whether an exception is possible): fill ours again
    const redo = () => { try { fill(doc, root, info); if (D.titles[info.page]) doc.title = D.titles[info.page]; } catch (e) { /* page gone */ } };
    const win = doc.defaultView;
    for (const ms of [200, 600, 1500]) win.setTimeout(redo, ms);
  }

  addEventListener("DOMContentLoaded", ev => {
    const doc = ev.target;
    if (!doc || doc.nodeType !== 9 || doc !== content.document) return;
    try { transform(doc); } catch (e) { Cu.reportError(e); }
  }, true);

  addMessageListener("ie8err:retry", () => {
    const doc = content.document;
    const b = $(doc, "neterrorTryAgainButton") || $(doc, "certErrorTryAgainButton");
    if (b) b.click(); else content.location.reload();
  });
})();
