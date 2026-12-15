/* The Offside Club: content loader.

   Reads text and images from Supabase and swaps them into the page.
   Everything here is an override, never a dependency: if Supabase is
   unconfigured, offline, paused or slow, each page keeps the text
   already written in its HTML. The site can never render empty
   because of this file. */
(function () {
  'use strict';

  var cfg = window.OFFSIDE_CMS || {};
  var configured = cfg.url && cfg.anonKey &&
                   cfg.url.indexOf('YOUR_') !== 0 &&
                   cfg.anonKey.indexOf('YOUR_') !== 0;

  window.OffsideCMS = { configured: configured, content: {} };
  if (!configured) return;

  var base = cfg.url.replace(/\/+$/, '');
  var headers = { apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey };

  function api(path) {
    return fetch(base + '/rest/v1/' + path, { headers: headers })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); });
  }

  var storageUrl = function (objectPath) {
    return base + '/storage/v1/object/public/media/' + objectPath;
  };

  /* Media is served from the site's own domain via the /media rewrite (see
     vercel.json and _redirects), so photo links read as the club's address
     instead of exposing the storage backend. Opened straight off disk there
     is no server to do the rewrite, so fall back to the direct URL. Every
     <img> also carries a one-shot onerror fallback, which means a host
     without the rewrite still shows the gallery. */
  var canRewrite = location.protocol === 'http:' || location.protocol === 'https:';

  function publicUrl(objectPath) {
    return canRewrite ? '/media/' + objectPath : storageUrl(objectPath);
  }

  // If the rewrite is missing, swap that one image to the direct URL and
  // carry on, rather than leaving a broken tile.
  function fallbackOnce(img, objectPath) {
    img.addEventListener('error', function handler() {
      img.removeEventListener('error', handler);
      img.src = storageUrl(objectPath);
    });
  }

  /* A cross-origin <a download> is ignored by every browser, so the filename
     has to come from the server instead. Supabase turns ?download=NAME into a
     Content-Disposition: attachment header, which is what actually saves the
     file rather than just opening it.

     It goes through /media/ so that copying the link, or landing on it in any
     way, shows this site's own address and never the storage backend. Both
     deploy targets carry that rewrite (vercel.json and _redirects); off a
     plain file:// preview publicUrl() returns the direct URL instead. */
  function downloadUrl(objectPath, caption, index) {
    var slug = String(caption || '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    var n = index + 1;
    var name = 'offside-club-' + (slug ? slug + '-' : '') + (n < 10 ? '0' + n : n) + '.jpg';
    return publicUrl(objectPath) + '?download=' + encodeURIComponent(name);
  }

  /* ---------- text + image overrides ---------- */

  function applyContent(rows) {
    var map = {};
    rows.forEach(function (r) { map[r.key] = r.value; });
    window.OffsideCMS.content = map;

    // The registration form is rebuilt first: its boxes carry no data-cms of
    // their own, but the sections around them do, so the passes below have to
    // run over the finished form rather than the one written in the HTML.
    applyRegForm(map['reg.form.spec']);

    // plain text nodes
    document.querySelectorAll('[data-cms]').forEach(function (el) {
      var v = map[el.getAttribute('data-cms')];
      if (typeof v === 'string' && v !== '') el.textContent = v;
    });

    // fields that are allowed to contain markup, e.g. headings with <br>
    document.querySelectorAll('[data-cms-html]').forEach(function (el) {
      var v = map[el.getAttribute('data-cms-html')];
      if (typeof v === 'string' && v !== '') el.innerHTML = v;
    });

    // <img> sources, stored as object paths in the media bucket
    document.querySelectorAll('[data-cms-src]').forEach(function (el) {
      var v = map[el.getAttribute('data-cms-src')];
      if (!v) return;
      var external = /^https?:/.test(v);
      var url = external ? v : publicUrl(v);
      if (!external) fallbackOnce(el, v);   // attach before src, so nothing is missed
      el.src = url;
      var zoom = el.closest('.media-zoom');
      if (zoom && zoom.tagName === 'A') zoom.href = url;
    });

    // Page header background, consumed by --hero-img in style.css. A CSS
    // background has no onerror to fall back on, and this one sits behind
    // every page, so it stays on the direct URL: nobody ever sees or shares
    // it as a link, and it cannot be broken by a missing rewrite.
    var hero = map['img.hero'];
    if (hero) {
      var heroUrl = /^https?:/.test(hero) ? hero : storageUrl(hero);
      document.documentElement.style.setProperty('--hero-img', 'url("' + heroUrl + '")');
    }

    // re-run the stat counter so an edited number animates cleanly
    if (typeof window.OffsideCountUp === 'function') window.OffsideCountUp();

    document.dispatchEvent(new CustomEvent('cms:content', { detail: map }));
  }

  /* ---------- the registration form, built from the admin panel ----------

     The whole form is described by one saved list, so the fields it asks for
     can change without this file changing. Each entry is one of:

       { kind: 'section', label, hint }
       { kind: 'field', label, name, type, placeholder, required, badge }
       { kind: 'squad',  label, count, badge }   one numbered box per player

     If nothing is saved, or it cannot be read, the boxes written into
     register-team.html are left exactly as they are. */

  function buildField(spec, badge) {
    var wrap = document.createElement('div');
    wrap.className = 'field';

    var id = 'rf_' + String(spec.name || badge).replace(/[^A-Za-z0-9_-]/g, '');
    var label = document.createElement('label');
    label.setAttribute('for', id);
    var jersey = document.createElement('span');
    jersey.className = 'jersey' + (spec.badge && !/^\d+$/.test(spec.badge) ? ' armband' : '');
    jersey.textContent = spec.badge || badge;
    label.appendChild(jersey);
    label.appendChild(document.createTextNode(' ' + (spec.label || '')));

    var input = document.createElement('input');
    input.type = spec.type === 'tel' ? 'tel' : (spec.type === 'email' ? 'email' : 'text');
    if (spec.type === 'tel') {
      input.inputMode = 'tel';
      input.autocomplete = 'tel';
    }
    input.id = id;
    input.name = spec.name || id;
    input.placeholder = spec.placeholder || '';
    if (spec.required) input.required = true;

    wrap.append(label, input);
    return wrap;
  }

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function applyRegForm(json) {
    var host = document.getElementById('regBody');
    if (!host || !json) return;

    var spec;
    try { spec = JSON.parse(json); } catch (e) { return; }   // keep the HTML
    if (!Array.isArray(spec) || !spec.length) return;

    var frag = document.createDocumentFragment();
    var section = null;
    var n = 0;

    function ensureSection() {
      if (section) return section;
      section = document.createElement('div');
      section.className = 'form-section';
      frag.appendChild(section);
      return section;
    }

    spec.forEach(function (item) {
      if (!item || !item.kind) return;

      if (item.kind === 'section') {
        section = document.createElement('div');
        section.className = 'form-section';
        if (item.label) {
          var eb = document.createElement('span');
          eb.className = 'eyebrow';
          eb.textContent = item.label;
          section.appendChild(eb);
        }
        if (item.hint) {
          var h = document.createElement('p');
          h.className = 'hint';
          h.textContent = item.hint;
          section.appendChild(h);
        }
        frag.appendChild(section);

      } else if (item.kind === 'field') {
        n++;
        ensureSection().appendChild(buildField(item, pad(n)));

      } else if (item.kind === 'squad') {
        var count = Math.max(1, Math.min(30, parseInt(item.count, 10) || 7));
        var grid = document.createElement('div');
        grid.className = 'squad-grid';
        grid.id = 'squadGrid';
        for (var i = 1; i <= count; i++) {
          grid.appendChild(buildField({
            label: item.label || 'Player',
            name: 'player_' + i,
            type: 'text',
            placeholder: item.placeholder || 'Full name',
            required: item.required !== false,
            badge: pad(i)
          }, pad(i)));
        }
        ensureSection().appendChild(grid);
      }
    });

    if (!frag.childNodes.length) return;   // nothing usable, keep the HTML
    host.innerHTML = '';
    host.appendChild(frag);
  }

  /* ---------- gallery ---------- */

  function applyPhotos(rows) {
    var grid = document.getElementById('galleryGrid');
    if (!grid) return;
    var empty = document.getElementById('emptyState');

    // Empty or missing rows keep the local seed photos already painted by
    // gallery.html, so a blank database never wipes the page clean.
    if (!rows || !rows.length) {
      if (empty) empty.style.display = grid.children.length ? 'none' : 'block';
      return;
    }

    grid.innerHTML = '';
    delete grid.dataset.localSeed;
    rows.forEach(function (p, i) {
      var external = /^https?:/.test(p.path);
      var url = external ? p.path : publicUrl(p.path);
      var div = document.createElement('div');
      div.className = 'photo';
      var img = document.createElement('img');
      img.alt = p.caption || 'The Offside Club';
      img.loading = 'lazy';
      if (!external) fallbackOnce(img, p.path);   // attach before src, so nothing is missed
      img.src = url;
      var dl = document.createElement('a');
      dl.className = 'dl';
      // ?download makes the server send it as an attachment. The download
      // attribute alone does nothing here, because the file is not same-origin.
      dl.href = external ? url : downloadUrl(p.path, p.caption, i);
      dl.setAttribute('download', '');
      dl.title = 'Save this photo';
      dl.setAttribute('aria-label', 'Save this photo');
      dl.textContent = '⬇';
      div.append(img, dl);
      grid.appendChild(div);
    });

    if (empty) empty.style.display = 'none';
    document.dispatchEvent(new CustomEvent('cms:photos'));
  }

  /* ---------- pages: which pages exist, and the nav ---------- */

  /* Which page are we on? Built-in pages are .html files, so the filename is
     the slug. Custom pages live at /p/<slug> and are all rendered by page.html. */
  function currentPage() {
    var path = location.pathname;
    var m = path.match(/\/p\/([^\/?#]+)/);
    if (m) return { custom: true, slug: decodeURIComponent(m[1]) };
    var file = path.split('/').pop() || '';
    var slug = file.replace(/\.html?$/i, '');
    return { custom: false, slug: slug === '' ? 'index' : slug };
  }

  /* Root-absolute once there is a server, because these same links get
     painted onto /p/<slug> pages, where a bare "about.html" would resolve
     to /p/about.html and hit the custom-page rewrite instead. Off a file://
     preview there is no root to be absolute against, so stay relative. */
  function pageHref(pg) {
    if (!pg.builtin) return '/p/' + encodeURIComponent(pg.slug);
    if (!canRewrite) return pg.slug === 'index' ? 'index.html' : pg.slug + '.html';
    return pg.slug === 'index' ? '/' : '/' + pg.slug + '.html';
  }

  /* Rebuilds the nav from the database. The nav written into each HTML file
     stays the fallback: if this never runs, every page is still reachable. */
  function applyNav(rows) {
    var here = currentPage();
    var shown = rows.filter(function (p) { return p.visible && p.in_nav; });

    document.querySelectorAll('.navlinks').forEach(function (ul) {
      var frag = document.createDocumentFragment();
      shown.forEach(function (pg) {
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.href = pageHref(pg);
        a.textContent = pg.label;          // textContent, never innerHTML
        if (pg.slug === here.slug && pg.builtin !== here.custom) a.className = 'active';
        li.appendChild(a);
        frag.appendChild(li);
      });
      ul.innerHTML = '';
      ul.appendChild(frag);
    });
  }

  /* A page the admin has switched off should not stay reachable by its old
     link. The .html file still exists on disk, so this is a content decision
     rather than a security boundary, and it is deliberately not applied to
     the home page: hiding that would strand the whole site. */
  function enforceVisibility(rows) {
    var here = currentPage();
    if (here.slug === 'index' && !here.custom) return false;

    var row = null;
    rows.forEach(function (p) {
      if (p.slug === here.slug && p.builtin === !here.custom) row = p;
    });

    // unknown custom slug, or a page switched off
    if (here.custom && !row) { location.replace('/'); return true; }
    if (row && !row.visible) { location.replace('/'); return true; }
    return false;
  }

  /* ---------- custom pages built in the admin panel ---------- */

  // Blocks are authored by the signed-in admin, but they are still put on the
  // page as text nodes rather than markup, so a stray < cannot become an element.
  function renderBlocks(host, blocks) {
    if (!Array.isArray(blocks)) return;
    blocks.forEach(function (b) {
      if (!b || !b.type) return;

      if (b.type === 'heading' && b.text) {
        var sec = document.createElement('h2');
        sec.className = 'display';
        sec.style.fontSize = 'clamp(28px,5vw,46px)';
        sec.textContent = b.text;
        host.appendChild(sec);
        var rule = document.createElement('div');
        rule.className = 'rule';
        rule.innerHTML = '<div class="bar"></div><span class="slash">///</span>';
        host.appendChild(rule);

      } else if (b.type === 'text' && b.text) {
        // one <p> per typed line, so paragraph breaks survive
        String(b.text).split(/\n{2,}/).forEach(function (para) {
          if (!para.trim()) return;
          var p = document.createElement('p');
          p.textContent = para.trim();
          host.appendChild(p);
        });

      } else if (b.type === 'image' && b.path) {
        var wrap = document.createElement('a');
        wrap.className = 'media-zoom';
        wrap.target = '_blank';
        wrap.rel = 'noopener';
        var img = document.createElement('img');
        img.alt = b.alt || '';
        img.loading = 'lazy';
        img.style.width = '100%';
        img.style.borderRadius = '8px';
        if (/^https?:/.test(b.path)) {
          wrap.href = b.path; img.src = b.path;
        } else {
          wrap.href = publicUrl(b.path);
          fallbackOnce(img, b.path);
          img.src = publicUrl(b.path);
        }
        wrap.appendChild(img);
        host.appendChild(wrap);

      } else if (b.type === 'button' && b.text) {
        var row = document.createElement('div');
        row.className = 'btn-row';
        var a = document.createElement('a');
        a.className = 'btn solid';
        a.textContent = b.text;
        a.href = safeHref(b.href);
        if (/^https?:/i.test(a.getAttribute('href') || '')) {
          a.target = '_blank';
          a.rel = 'noopener';
        }
        row.appendChild(a);
        host.appendChild(row);
      }
    });
  }

  // Only ordinary links. Blocks javascript: and data: URLs outright.
  function safeHref(href) {
    var h = String(href || '').trim();
    if (!h) return '#';
    if (/^(https?:|mailto:|tel:|\/|#)/i.test(h)) return h;
    // a bare "join.html" typed into the admin panel has to be rooted too, or
    // it resolves under /p/ on the very pages these buttons live on
    if (/^[\w.-]+\.html?(\?|#|$)/i.test(h)) return canRewrite ? '/' + h : h;
    return '#';
  }

  function applyCustomPage(rows) {
    var host = document.getElementById('customPage');
    if (!host) return;                       // not page.html, nothing to do
    var here = currentPage();
    if (!here.custom) return;

    var pg = null;
    rows.forEach(function (p) { if (!p.builtin && p.slug === here.slug) pg = p; });
    if (!pg || !pg.visible) return;          // enforceVisibility already redirected

    document.title = (pg.title || pg.label) + ' | The Offside Club';
    var h1 = document.getElementById('customH1');
    var lede = document.getElementById('customLede');
    var tag = document.getElementById('customTag');
    if (h1) h1.textContent = pg.title || pg.label;
    if (lede) {
      if (pg.lede) lede.textContent = pg.lede; else lede.remove();
    }
    if (tag) {
      if (pg.tag) tag.textContent = pg.tag; else tag.remove();
    }

    host.innerHTML = '';
    renderBlocks(host, pg.blocks);
    document.dispatchEvent(new CustomEvent('cms:page', { detail: pg }));
  }

  /* ---------- link buttons: WhatsApp, Instagram, anything else ---------- */

  /* The buttons written into the HTML stay the fallback. If this never runs,
     the footer still shows the WhatsApp and Instagram links it always had. */
  function applyLinks(rows) {
    var visible = rows.filter(function (l) { return l.visible; });

    // the row of buttons at the bottom of every page
    document.querySelectorAll('[data-links]').forEach(function (host) {
      var slot = host.getAttribute('data-links');
      var mine = visible.filter(function (l) { return l.slot === slot; });
      if (!mine.length) return;          // nothing configured, keep the HTML

      var frag = document.createDocumentFragment();
      mine.forEach(function (l) {
        var a = document.createElement('a');
        a.className = 'btn btn-icon';
        // The mark is ours, so it is safe as markup. The label is not, and
        // goes in as a text node beside it.
        if (window.OffsideIcons) {
          var ic = document.createElement('span');
          ic.className = 'bi';
          ic.innerHTML = window.OffsideIcons.forLink(l);
          a.appendChild(ic);
        }
        a.appendChild(document.createTextNode(l.label));
        a.href = safeHref(l.url);
        if (/^https?:/i.test(a.getAttribute('href') || '')) {
          a.target = '_blank';
          a.rel = 'noopener';
        }
        frag.appendChild(a);
      });
      host.innerHTML = '';
      host.appendChild(frag);
    });

    /* Single buttons that live inside a page, addressed by slot. These look
       at every row rather than just the visible ones, because switching one
       off has to take the button off the page: unlike the footer there is no
       list to leave out of. */
    document.querySelectorAll('[data-link-slot]').forEach(function (el) {
      var slot = el.getAttribute('data-link-slot');
      var row = null;
      rows.forEach(function (l) { if (l.slot === slot && !row) row = l; });
      if (!row) return;
      if (!row.visible) {
        // drop the row that holds it, so no empty gap is left behind
        var holder = el.closest('.btn-row');
        (holder || el).remove();
        return;
      }
      el.href = safeHref(row.url);
      if (/^https?:/i.test(el.getAttribute('href') || '')) {
        el.target = '_blank';
        el.rel = 'noopener';
      }
      // the wording stays under data-cms so it is edited with the rest of the
      // page copy; only the address comes from here
    });
  }

  /* ---------- go ---------- */

  /* Pages first: this decides the nav, and whether this page is still
     switched on at all. A failure here leaves the nav written into the HTML
     exactly as it is, so every page stays reachable. */
  api('pages?select=slug,label,builtin,visible,in_nav,nav_order,title,lede,tag,blocks&order=nav_order.asc,created_at.asc')
    .then(function (rows) {
      if (enforceVisibility(rows)) return;   // redirecting, no point painting
      applyNav(rows);
      applyCustomPage(rows);
    })
    .catch(function () {
      /* A custom page has nothing but the database to render from, so if that
         is unreachable send the visitor home rather than leave them on a blank
         hero. Built-in pages keep the nav written into their own HTML. */
      if (document.getElementById('customPage')) location.replace('/');
    });

  api('links?select=slot,label,url,platform,visible,sort_order&order=sort_order.asc,created_at.asc')
    .then(applyLinks)
    .catch(function () { /* keep the buttons already written into the footer */ });

  api('content?select=key,value')
    .then(applyContent)
    .catch(function () { /* keep the HTML that is already on the page */ });

  if (document.getElementById('galleryGrid')) {
    api('photos?select=path,caption,sort_order&order=sort_order.asc,created_at.desc')
      .then(applyPhotos)
      .catch(function () {
        // Database unreachable: leave the local seed photos from gallery.html.
        var grid = document.getElementById('galleryGrid');
        var empty = document.getElementById('emptyState');
        if (empty) empty.style.display = (grid && grid.children.length) ? 'none' : 'block';
      });
  }
})();
