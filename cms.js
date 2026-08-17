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

    // WhatsApp template: keep whatever number is already in the href and
    // only replace the message body, so the number never appears in the DB
    var wa = document.querySelector('[data-wa-template]');
    if (wa && map['join.wa.template']) {
      wa.href = wa.href.split('?')[0] + '?text=' + encodeURIComponent(map['join.wa.template']);
    }

    if (map['reg.squad.count']) setSquadSize(parseInt(map['reg.squad.count'], 10));

    // re-run the stat counter so an edited number animates cleanly
    if (typeof window.OffsideCountUp === 'function') window.OffsideCountUp();

    document.dispatchEvent(new CustomEvent('cms:content', { detail: map }));
  }

  /* ---------- squad size on the team registration form ---------- */

  // Grows or shrinks the list of player boxes by cloning the first one, so
  // the markup only ever has to describe a single field.
  function setSquadSize(n) {
    var grid = document.getElementById('squadGrid');
    if (!grid || !n || isNaN(n)) return;
    n = Math.max(1, Math.min(20, n));

    var template = grid.querySelector('.field');
    if (!template) return;

    // drop any boxes beyond the wanted count
    var fields = grid.querySelectorAll('.field');
    for (var i = fields.length - 1; i >= n; i--) fields[i].remove();

    // add whatever is missing
    var have = grid.querySelectorAll('.field').length;
    for (var j = have; j < n; j++) {
      var num = j + 1;
      var pad = num < 10 ? '0' + num : String(num);
      var copy = template.cloneNode(true);
      var jersey = copy.querySelector('.jersey');
      var label = copy.querySelector('label');
      var input = copy.querySelector('input');
      if (jersey) jersey.textContent = pad;
      if (label) label.setAttribute('for', 'p' + num);
      if (input) {
        input.id = 'p' + num;
        input.name = 'player_' + num;
        input.value = '';
      }
      grid.appendChild(copy);
    }
  }

  /* ---------- gallery ---------- */

  function applyPhotos(rows) {
    var grid = document.getElementById('galleryGrid');
    if (!grid || !rows.length) return;
    var empty = document.getElementById('emptyState');

    grid.innerHTML = '';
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

  /* ---------- go ---------- */

  api('content?select=key,value')
    .then(applyContent)
    .catch(function () { /* keep the HTML that is already on the page */ });

  if (document.getElementById('galleryGrid')) {
    api('photos?select=path,caption,sort_order&order=sort_order.asc,created_at.desc')
      .then(applyPhotos)
      .catch(function () { /* keep the hardcoded photo list */ });
  }
})();
