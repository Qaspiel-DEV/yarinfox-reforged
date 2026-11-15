// Content frame script: reports the feeds a page advertises (<link rel="alternate" type="application/rss+xml">),
// and whether the page itself is a feed document.  The browser window script turns this into IE8's Feeds button.
(function () {
  const FEED_TYPES = new Set([
    "application/rss+xml", "application/atom+xml", "application/rdf+xml", "application/feed+json",
    "application/rss", "application/atom", "text/rss+xml", "text/atom+xml",
  ]);
  const DOC_TYPES = new Set(["application/rss+xml", "application/atom+xml", "application/rdf+xml"]);
  const XML_TYPES = new Set(["application/xml", "text/xml"]);

  function scan(doc) {
    const links = [];
    const seen = new Set();
    const loc = doc.location ? doc.location.href : "";
    if (!/^(https?|file|ftp):/i.test(loc)) return { links, isFeed: false };
    let isFeed = false;
    const ct = (doc.contentType || "").toLowerCase();
    if (DOC_TYPES.has(ct)) isFeed = true;
    else if (XML_TYPES.has(ct) && doc.documentElement) {
      const n = doc.documentElement.localName;
      isFeed = n === "rss" || n === "feed" || n === "RDF";
    }
    if (isFeed) return { links, isFeed };
    for (const l of doc.querySelectorAll("link[rel][href]")) {
      const rel = (l.getAttribute("rel") || "").toLowerCase().split(/\s+/);
      if (!rel.includes("alternate")) continue;
      const type = (l.getAttribute("type") || "").toLowerCase().split(";")[0].trim();
      if (!FEED_TYPES.has(type)) continue;
      let href;
      try { href = new URL(l.getAttribute("href"), doc.baseURI).href; } catch (e) { continue; }
      if (seen.has(href)) continue;
      seen.add(href);
      links.push({ href, title: (l.getAttribute("title") || "").trim(), type });
    }
    return { links, isFeed };
  }

  function report() {
    try {
      const doc = content.document;
      if (!doc) return;
      const r = scan(doc);
      sendAsyncMessage("ie8feeds:page", { url: doc.location ? doc.location.href : "", title: doc.title || "", links: r.links, isFeed: r.isFeed });
    } catch (e) { /* ignore */ }
  }

  addEventListener("DOMContentLoaded", e => { if (e.target === content.document) report(); }, true);
  addEventListener("pageshow", e => { if (e.target === content.document && e.persisted) report(); }, true);
  // Pages that add their <link> late (single page apps).
  addEventListener("load", e => { if (e.target === content.document) report(); }, true);
})();
