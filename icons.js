/* The Offside Club: platform icons.

   Shared by the website and the admin panel so the mark next to a button is
   the same in both. Everything is inline SVG: no icon font, no CDN, nothing
   to load, and it inherits the text colour it sits in.

   Adding a platform means adding one entry here and nothing else. */
(function () {
  'use strict';

  var S = '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false">';

  var ICONS = {
    whatsapp: S +
      '<path fill="currentColor" d="M12.04 2a9.9 9.9 0 0 0-8.5 15L2 22l5.2-1.5A9.9 9.9 0 1 0 12.04 2Zm0 1.8a8.1 8.1 0 1 1-4.2 15l-.3-.2-3 .9.9-3-.2-.3a8.1 8.1 0 0 1 6.8-12.4Zm-3.1 4c-.2 0-.5 0-.7.3-.2.3-.9.9-.9 2.1s.9 2.4 1 2.6c.1.2 1.7 2.7 4.2 3.7 2.1.8 2.5.7 3 .6.5 0 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.6-.3-1.7-.8c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.4-3c-.1-.2 0-.4.1-.5l.4-.5.3-.5v-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4Z"/></svg>',

    instagram: S +
      '<rect x="2.5" y="2.5" width="19" height="19" rx="5.4" fill="none" stroke="currentColor" stroke-width="1.9"/>' +
      '<circle cx="12" cy="12" r="4.3" fill="none" stroke="currentColor" stroke-width="1.9"/>' +
      '<circle cx="17.4" cy="6.6" r="1.25" fill="currentColor"/></svg>',

    youtube: S +
      '<rect x="1.8" y="5.2" width="20.4" height="13.6" rx="4.2" fill="none" stroke="currentColor" stroke-width="1.9"/>' +
      '<path fill="currentColor" d="M10.2 8.9v6.2l5.4-3.1z"/></svg>',

    facebook: S +
      '<path fill="currentColor" d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.45 2.89h-2.33v6.99A10 10 0 0 0 22 12Z"/></svg>',

    x: S +
      '<path fill="currentColor" d="M18.9 2H22l-7.1 8.1L23.2 22h-6.5l-5.1-6.7L5.8 22H2.7l7.6-8.7L2 2h6.7l4.6 6.1L18.9 2Zm-1.1 18h1.7L7.3 3.8H5.5L17.8 20Z"/></svg>',

    telegram: S +
      '<path fill="currentColor" d="M21.9 4.3 2.9 11.6c-1.1.4-1 1.1-.2 1.4l4.9 1.5 1.9 5.7c.2.6.1.9.8.9.5 0 .7-.2 1-.5l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.1-14.6c.3-1.2-.5-1.8-1.3-1.2Zm-13 10.3 10.4-6.6c.5-.3 1-.1.6.2l-8.9 8-.3 3.6-1.8-5.2Z"/></svg>',

    email: S +
      '<rect x="2.4" y="4.6" width="19.2" height="14.8" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.9"/>' +
      '<path d="m3.4 7.4 8.6 5.8 8.6-5.8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',

    phone: S +
      '<path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.2.4 2.4.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.4 0 .7-.2 1l-2.3 2.2Z"/></svg>',

    map: S +
      '<path fill="none" stroke="currentColor" stroke-width="1.9" d="M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11Z"/>' +
      '<circle cx="12" cy="10" r="2.6" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>',

    link: S +
      '<path d="M10.6 13.4a4 4 0 0 0 5.7 0l2.6-2.6a4 4 0 0 0-5.7-5.7l-1.3 1.3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>' +
      '<path d="M13.4 10.6a4 4 0 0 0-5.7 0l-2.6 2.6a4 4 0 0 0 5.7 5.7l1.3-1.3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>'
  };

  /* Order matters: the first pattern that matches an address wins, so the
     catch-all sits last. */
  var LIST = [
    { id: 'whatsapp',  name: 'WhatsApp',  match: /(^|\.)(wa\.me|whatsapp\.com)/i },
    { id: 'instagram', name: 'Instagram', match: /instagram\.com/i },
    { id: 'youtube',   name: 'YouTube',   match: /(youtube\.com|youtu\.be)/i },
    { id: 'facebook',  name: 'Facebook',  match: /(facebook\.com|fb\.me|fb\.com)/i },
    { id: 'x',         name: 'X',         match: /(twitter\.com|(^|\/\/)x\.com)/i },
    { id: 'telegram',  name: 'Telegram',  match: /(t\.me|telegram\.)/i },
    { id: 'email',     name: 'Email',     match: /^mailto:/i },
    { id: 'phone',     name: 'Phone',     match: /^tel:/i },
    { id: 'map',       name: 'Map',       match: /(maps\.app\.goo\.gl|google\.[a-z.]+\/maps|maps\.google)/i },
    { id: 'link',      name: 'Website',   match: /./ }
  ];

  function detect(url) {
    var u = String(url || '');
    for (var i = 0; i < LIST.length; i++) if (LIST[i].match.test(u)) return LIST[i].id;
    return 'link';
  }

  function svg(id) {
    return ICONS[id] || ICONS.link;
  }

  window.OffsideIcons = {
    list: LIST,
    detect: detect,
    svg: svg,
    // the icon to use for a stored row: an explicit choice wins, otherwise
    // work it out from the address so existing buttons get one for free
    forLink: function (row) {
      var id = row && row.platform;
      if (!id || id === 'auto') id = detect(row && row.url);
      return svg(id);
    }
  };
})();
