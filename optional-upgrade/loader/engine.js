// Shared patch engine (ported from vorapis_patch.py and startube_patch.py). Runs in Node (tests) and in the userscripts.
var ENGINE = (function () {
  var FLAG = "FLASH2009_PLAYER_STYLE";

  function norm(s) { return s.replace(/([;{},])/g, "$1\n"); }
  function unnorm(s) { return s.replace(/([;{},])\n/g, "$1"); }
  function splitHeader(s) {
    var m = "// ==/UserScript==", i = s.indexOf(m);
    if (i < 0) throw new Error("no userscript header");
    i += m.length;
    return [s.slice(0, i), s.slice(i)];
  }

  // ---- VORAPIS ----
  function vorApply(body, patches) {
    var lines = norm(body).split("\n");
    function find(pred, what) {
      var hits = [];
      for (var i = 0; i < lines.length; i++) if (pred(lines[i])) hits.push(i);
      if (hits.length !== 1) throw new Error("patch anchor '" + what + "': found " + hits.length + " place(s), expected 1");
      return hits;
    }
    var i = find(function (l) { return l === 'if(n&&tn("FLASH7_PLAYER_STYLE"))try{'; }, "quality attribute")[0];
    lines[i] = 'if(n&&(tn("FLASH7_PLAYER_STYLE")||tn("' + FLAG + '")))try{';
    i = find(function (l) { return l === 'if(tn("FLASH7_PLAYER_STYLE"))try{'; }, "flash7 condition")[0];
    lines[i] = 'if((tn("FLASH7_PLAYER_STYLE")||tn("' + FLAG + '")))try{';
    i = find(function (l) { return l === "FLASH7_PLAYER_STYLE:!1,"; }, "setting default")[0];
    lines.splice(i + 1, 0, FLAG + ":!1,");
    i = find(function (l) { return l === '"FLASH7_PLAYER_STYLE",'; }, "setting list")[0];
    lines.splice(i + 1, 0, '"' + FLAG + '",');
    i = find(function (l) { return l.indexOf('tn("FLASH7_PLAYER_STYLE")?\'<link class="www-flash7player v3"') === 0; }, "flash7 stylesheet")[0];
    if (lines[i + 1] !== '">\':""),') throw new Error("patch anchor 'flash7 stylesheet end' not where expected");
    Array.prototype.splice.apply(lines, [i + 2, 0].concat(patches.block_mid.split("\n")));
    return unnorm(lines.join("\n").replace(/\n+$/, "")) + "\n" + unnorm(patches.block_end);
  }
  function vorBuild(upstream, patches) {
    var h = splitHeader(upstream), out = h[0] + vorApply(h[1], patches);
    var cnt = out.split(FLAG).length - 1;
    if (cnt < 4) throw new Error("the 2009 player customisation is missing from the result");
    if (out.length < 0.8 * upstream.length) throw new Error("the result is much smaller than the upstream script");
    return out;
  }

  // ---- StarTube ----
  function stParse(patchText) {
    var hunks = [], cur = null, ls = patchText.replace(/\r\n/g, "\n").split("\n");
    for (var k = 0; k < ls.length; k++) {
      var line = ls[k], m = /^@@ -(\d+)(?:,\d+)? \+\d+(?:,\d+)? @@/.exec(line);
      if (m) { cur = { at: parseInt(m[1], 10) - 1, old: [], nw: [] }; hunks.push(cur); continue; }
      if (cur === null || line.charAt(0) === "\\") continue;
      var c = line.charAt(0), r = line.slice(1);
      if (c === " ") { cur.old.push(r); cur.nw.push(r); }
      else if (c === "-") cur.old.push(r);
      else if (c === "+") cur.nw.push(r);
    }
    return hunks;
  }
  function stFind(lines, block, near) {
    var n = block.length, hits = [];
    if (n === 0) return hits;
    for (var i = 0; i + n <= lines.length; i++) {
      if (lines[i] !== block[0]) continue;
      var ok = true;
      for (var j = 1; j < n; j++) if (lines[i + j] !== block[j]) { ok = false; break; }
      if (ok) hits.push(i);
    }
    hits.sort(function (a, b) { return Math.abs(a - near) - Math.abs(b - near); });
    return hits;
  }
  function stApply(body, hunks) {
    var lines = body.replace(/\r\n/g, "\n").split("\n"), shift = 0;
    for (var k = 0; k < hunks.length; k++) {
      var h = hunks[k], old = h.old, nw = h.nw, done = false;
      for (var trim = 0; trim < 4 && !done; trim++) {
        var lead = 0;
        while (lead < old.length && lead < nw.length && old[lead] === nw[lead] && lead < trim) lead++;
        var trail = 0;
        while (trail < old.length - lead && trail < nw.length - lead && old[old.length - 1 - trail] === nw[nw.length - 1 - trail] && trail < trim) trail++;
        var o = old.slice(lead, old.length - trail), n2 = nw.slice(lead, nw.length - trail);
        var near = h.at + shift + lead, hits = stFind(lines, o, near);
        if (hits.length && (hits.length === 1 || trim === 0 || Math.abs(hits[0] - near) < Math.abs(hits[1] - near))) {
          Array.prototype.splice.apply(lines, [hits[0], o.length].concat(n2));
          shift += n2.length - o.length;
          done = true;
        }
      }
      if (!done) throw new Error("hunk " + (k + 1) + " of " + hunks.length + " does not fit the new upstream script (starts near line " + (h.at + 1) + ")");
    }
    return lines.join("\n");
  }
  function stBuild(upstream, patchText) {
    var END = "// ==/UserScript==", t = upstream.replace(/\r\n/g, "\n"), i = t.indexOf(END);
    if (i < 0) throw new Error("no userscript header");
    var body = t.slice(i + END.length), nb = stApply(body, stParse(patchText));
    var out = t.slice(0, i) + END + nb;
    if (out.indexOf("st-embed-2009") < 0) throw new Error("the 2009 player customisation is missing from the result");
    if (out.length < t.length) throw new Error("the result is smaller than the upstream script");
    return out;
  }
  return { vorBuild: vorBuild, stBuild: stBuild, splitHeader: splitHeader };
})();
if (typeof module !== "undefined") module.exports = ENGINE;
