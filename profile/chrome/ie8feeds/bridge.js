// Frame script injected into Feedbro's background page (extension process).
// It exposes a small request/response API to the parent process so IE8-style UI can read Feedbro's data.
// Every result is returned as a JSON string produced by the page's own JSON, so no objects cross compartments.
(function () {
  const W = content.wrappedJSObject;
  if (!W || W.__ie8fbBridge) return;
  W.__ie8fbBridge = true;

  const bg = () => W.feedbrobg;
  const J = v => JSON.stringify(v === undefined ? null : v);
  const waive = v => Cu.waiveXrays(v);
  const into = v => Cu.cloneInto(v, W);
  const cb = fn => Cu.exportFunction(fn, W, { allowCrossOriginArguments: true });

  const ops = {
    ping: () => J({ ok: !!bg() }),

    // The subscription tree (folders and feeds) with unread counts.
    tree: () => {
      const out = [];
      const root = waive(bg().getFeedTree()).getRoot();
      const walk = (node, folder) => {
        for (const ch of waive(node).children || []) {
          const d = waive(ch).data;
          if (!d || d.purge == 1) continue;
          const item = {
            id: d.id, type: d.type, name: d.name || d.realname || d.url || "", url: d.url || "",
            unread: d.unread | 0, folder: folder, lastupdate: d.lastupdate || 0, link: d.htmlUrl || "",
          };
          out.push(item);
          if (d.type == 2) walk(ch, d.id);
        }
      };
      walk(root, -1);
      return J(out);
    },

    // Articles for a feed, a folder or everything.  q = { feed } | { folder } | { all: true }, optional count.
    // Feedbro answers through its own message handler and keeps the result list; we copy it out.
    entries: q => new Promise(res => {
      q = q || {};
      const act = q.feed != null ? "loadsingledao" : (q.folder != null ? "loadgroupdao" : "loadall");
      const id = q.feed != null ? q.feed : (q.folder != null ? q.folder : -1);
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        const arr = [];
        for (const e of Array.from(waive(bg().getFeedEntries()) || [])) {
          arr.push({
            id: e.id, feedid: e.feedid, folderid: e.folderid, title: e.title || "", link: e.link || "",
            author: e.author || "", date: e.publishedDate ? +e.publishedDate : 0, timestamp: e.timestamp || 0,
            unread: e.unread | 0, starred: e.starred | 0, body: e.content || "",
            feedTitle: (e.feed && e.feed.title) || "", keys: q.keys ? Object.keys(e) : undefined,
          });
        }
        res(JSON.stringify(arr));
      };
      try {
        bg().handleMessageEvent(into({ action: act, id, count: q.count || 200 }), null, cb(finish));
      } catch (e) { finish(); }
      W.setTimeout(cb(finish), 6000);
    }),
    // Mark one article read (unread=0) or unread (unread=1).
    mark: (id, unread) => {
      const r = bg().markUnread(id | 0, unread | 0);
      try { bg().updateTotalUnread(); } catch (e) { /* ignore */ }
      return J(!!r);
    },

    // Mark every article of a feed or folder as read.
    markNodeRead: id => {
      bg().markAsRead(id | 0);
      try { bg().updateTotalUnread(); bg().saveData(true); } catch (e) { /* ignore */ }
      return J(true);
    },

    markAllRead: () => {
      bg().markAllAsRead();
      try { bg().saveData(true); } catch (e) { /* ignore */ }
      return J(true);
    },

    // Is this feed URL already subscribed?  Returns node info or null.
    find: url => {
      const nodes = Array.from(waive(bg().getNodesWithUrl(url)) || []);
      if (!nodes.length) return J(null);
      const d = waive(nodes[0]).data;
      return J({ id: d.id, name: d.name, unread: d.unread | 0 });
    },

    // Subscribe to a feed.  Returns the new id, or { dup: id } when already present.
    subscribe: (url, title, folderId) => {
      const nodes = Array.from(waive(bg().getNodesWithUrl(url)) || []);
      if (nodes.length) return J({ dup: waive(nodes[0]).data.id });
      const fid = folderId === undefined || folderId === null ? -1 : folderId;
      const id = bg().addFeed(url, title || url, title || url, fid);
      try { bg().notifyEngine("addfeed", id, fid); } catch (e) { /* ignore */ }
      bg().loadFeedItems(id);
      bg().saveData(true);
      return J({ id });
    },

    // Re-download a feed now.
    refresh: id => {
      bg().loadFeedItems(id | 0);
      return J(true);
    },

    // Rename a feed or folder.
    rename: (id, name) => {
      const node = waive(waive(bg().getFeedTree()).getNode(id | 0));
      if (!node || !node.data) return J(false);
      waive(node.data).name = String(name);
      try { bg().notifyEngine("updatenode", id | 0, -1); } catch (e) { /* ignore */ }
      bg().saveData(true);
      return J(true);
    },

    // Delete a feed or a folder (with everything in it).
    deleteNode: (id, isFolder) => {
      if (isFolder) bg().deleteFolder(id | 0); else bg().deleteFeed(id | 0);
      try { bg().notifyEngine("reloaddata", -1, -1); } catch (e) { /* ignore */ }
      try { bg().updateTotalUnread(); } catch (e) { /* ignore */ }
      bg().saveData(true);
      return J(true);
    },

    // Create a folder at the top level; returns its id.
    addFolder: name => {
      const id = bg().addFolder(String(name));
      try { bg().notifyEngine("reloaddata", -1, -1); } catch (e) { /* ignore */ }
      bg().saveData(true);
      return J({ id });
    },
    // Feed properties (name, schedule, maximum items) with the defaults they fall back to.
    props: id => {
      const node = waive(waive(bg().getFeedTree()).getNode(id | 0));
      if (!node || !node.data) return J(null);
      const d = waive(node.data);
      const s = waive(bg().getSettings());
      let defDelay = 60, defMax = 200;
      try { defDelay = s.getPollDelay(); } catch (e) { /* ignore */ }
      try { defMax = s.getFeedMaxEntries(); } catch (e) { /* ignore */ }
      return J({
        id: d.id, name: d.name || "", url: d.url || "", scandelay: d.scandelay | 0, maxitems: d.maxitems | 0,
        lastupdate: d.lastupdate || 0, defDelay, defMax,
      });
    },

    setProps: (id, p) => {
      const node = waive(waive(bg().getFeedTree()).getNode(id | 0));
      if (!node || !node.data) return J(false);
      const d = waive(node.data);
      if (p.name !== undefined) d.name = String(p.name);
      if (p.scandelay !== undefined) d.scandelay = p.scandelay | 0;
      if (p.maxitems !== undefined) d.maxitems = p.maxitems | 0;
      try { bg().notifyEngine("updatenode", id | 0, -1); } catch (e) { /* ignore */ }
      bg().saveData(true);
      return J(true);
    },
    // Move a feed into a folder (-1 = top level).
    moveNode: (id, folderId) => {
      bg().moveNode(id | 0, folderId | 0, "inside-last");
      try { bg().notifyEngine("reloaddata", -1, -1); } catch (e) { /* ignore */ }
      bg().saveData(true);
      return J(true);
    },
    // (folders list)
    folders: () => J(Array.from(waive(bg().getFolders())).map(f => ({ id: f.id, name: f.name }))),
  };

  addMessageListener("ie8fb:req", async msg => {
    const { id, op, args } = msg.data;
    let res = null, err = null;
    try {
      if (!ops[op]) throw new Error("unknown op " + op);
      res = await ops[op](...(args || []));
    } catch (e) {
      err = String(e) + (e && e.stack ? "\n" + e.stack : "");
    }
    sendAsyncMessage("ie8fb:res", { id, res, err });
  });
  sendAsyncMessage("ie8fb:ready", {});
})();


