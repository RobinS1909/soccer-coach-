/*!
 * Social Wall – Facebook · Instagram · TikTok · YouTube
 * Reines ES2020, keine Abhängigkeiten, kein iFrame für die Wall selbst.
 *
 * Einbinden:
 *   <div id="social-wall" data-feed="api/fetch-feeds.php"></div>
 *   <script src="social-wall.js" defer></script>
 * Das Stylesheet wird automatisch nachgeladen (abschalten: data-css="false").
 * Relative Pfade gelten relativ zu dieser Skriptdatei, nicht zur Seite.
 */
(() => {
  'use strict';

  // Basis für relative Pfade: Ordner dieser Skriptdatei; inline eingebettet (ohne src) die Seite selbst
  const SCRIPT_BASE = document.currentScript && document.currentScript.src ? new URL('.', document.currentScript.src).href : location.href;

  const DEFAULTS = {
    feedUrl: 'api/fetch-feeds.php', // Live-Daten vom eigenen Server-Proxy
    fallbackUrl: 'feed.json',       // Mock-Daten, falls der Proxy fehlt. null = aus (empfohlen im Live-Betrieb)
    layout: 'masonry',              // masonry | grid | carousel
    pageSize: 8,
    theme: 'light',                 // light | dark | auto
    title: 'Social Wall',
    search: true,
    privacyUrl: null,               // Link zur eigenen Datenschutzerklärung im 2-Klick-Hinweis
    locale: 'de-DE',
    css: true,
  };

  /* Plattformen. hosts = einzige erlaubte Hosts für eingebettete Player (Schutz vor manipulierten Feeds). */
  const PLATFORMS = {
    instagram: { name: 'Instagram', provider: 'Meta Platforms Ireland Ltd.', privacy: 'https://privacycenter.instagram.com/policy', hosts: ['www.instagram.com', 'instagram.com'] },
    tiktok: { name: 'TikTok', provider: 'TikTok Technology Limited (Irland)', privacy: 'https://www.tiktok.com/legal/page/eea/privacy-policy/de', hosts: ['www.tiktok.com'] },
    facebook: { name: 'Facebook', provider: 'Meta Platforms Ireland Ltd.', privacy: 'https://www.facebook.com/privacy/policy/', hosts: ['www.facebook.com'] },
    youtube: { name: 'YouTube', provider: 'Google Ireland Limited', privacy: 'https://policies.google.com/privacy?hl=de', hosts: ['www.youtube-nocookie.com'] },
  };
  const LAYOUTS = { masonry: 'Masonry', grid: 'Grid', carousel: 'Karussell' };
  const RATIOS = { '9:16': '9 / 16', '16:9': '16 / 9', '1:1': '1 / 1', '4:5': '4 / 5' };
  const ROW = 4; // px, muss zu grid-auto-rows in social-wall.css passen
  const CONSENT_KEY = 'sw-consent';

  /* Icons: Marken-Icons von Simple Icons (CC0), UI-Icons nach Material Icons (Apache 2.0) */
  const ICONS = {
    instagram: 'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077',
    tiktok: 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z',
    facebook: 'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z',
    youtube: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z',
    play: 'M8 5v14l11-7z',
    close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    prev: 'M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z',
    next: 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
    heart: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
    search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
    pin: 'M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z',
    external: 'M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z',
    masonry: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
    grid: 'M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z',
    carousel: 'M7 19h10V4H7v15zm-5-2h4V6H2v11zM18 6v11h4V6h-4z',
    shield: 'M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z',
    gallery: 'M22 16V4c0-1.1-.9-2-2-2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2zm-11-4 2.03 2.71L16 11l4 5H8l3-4zM2 6v14c0 1.1.9 2 2 2h14v-2H4V6H2z',
  };

  /* ---------- kleine Helfer ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  function icon(name) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('focusable', 'false');
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', ICONS[name] || '');
    s.append(p);
    return s;
  }

  /** Baut DOM-Knoten. Texte werden immer als Textknoten eingefügt → kein XSS über Feed-Inhalte. */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
    return el;
  }

  function safeUrl(value, base) {
    if (!value || typeof value !== 'string') return null;
    try {
      const u = new URL(value, base);
      return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
    } catch { return null; }
  }

  /** Wie safeUrl, erlaubt für <img> zusätzlich eingebettete Rasterbilder/SVG (data:image/…), z. B. im Klick-Dummy. */
  const safeImg = (value, base) => (typeof value === 'string' && /^data:image\/(png|jpe?g|gif|webp|svg\+xml)[;,]/i.test(value) ? value : safeUrl(value, base));

  function embedUrl(value, platform) {
    const u = safeUrl(value);
    if (!u) return null;
    const { protocol, hostname } = new URL(u);
    return protocol === 'https:' && PLATFORMS[platform].hosts.includes(hostname) ? u : null;
  }

  const truncate = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
  const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  const consent = {
    all() { try { return JSON.parse(sessionStorage.getItem(CONSENT_KEY)) || {}; } catch { return {}; } },
    has(p) { return !!this.all()[p]; },
    remember(p) { try { sessionStorage.setItem(CONSENT_KEY, JSON.stringify({ ...this.all(), [p]: true })); } catch { /* privater Modus */ } },
    clear() { try { sessionStorage.removeItem(CONSENT_KEY); } catch { /* egal */ } },
  };

  let uid = 0;

  class SocialWall {
    /**
     * @param {HTMLElement|string} el   Container, z. B. '#social-wall'
     * @param {object} options          siehe DEFAULTS; data-Attribute des Containers haben Vorrang vor DEFAULTS
     */
    constructor(el, options = {}) {
      this.root = typeof el === 'string' ? document.querySelector(el) : el;
      if (!this.root) throw new Error('SocialWall: Container nicht gefunden');
      if (this.root.socialWall) return this.root.socialWall;
      this.root.socialWall = this;
      this.id = `sw${++uid}`;
      this.opts = { ...DEFAULTS, ...SocialWall.fromDataset(this.root.dataset), ...options };
      this.opts.pageSize = Math.max(1, Number(this.opts.pageSize) || DEFAULTS.pageSize);
      if (!LAYOUTS[this.opts.layout]) this.opts.layout = 'masonry';
      this.state = { filter: 'all', query: '', layout: this.opts.layout, shown: this.opts.pageSize };
      this.posts = [];
      this.visible = [];
      this.cards = new Map();
      this.rtf = new Intl.RelativeTimeFormat(this.opts.locale, { numeric: 'auto' });
      this.dtf = new Intl.DateTimeFormat(this.opts.locale, { dateStyle: 'long', timeStyle: 'short' });
      this.nf = new Intl.NumberFormat(this.opts.locale, { notation: 'compact', maximumFractionDigits: 1 });
      if (this.opts.css) SocialWall.ensureCss();
      this.build();
      this.load();
    }

    static fromDataset(d) {
      const o = {};
      if (d.feed) o.feedUrl = d.feed;
      if ('fallback' in d) o.fallbackUrl = d.fallback && d.fallback !== 'none' ? d.fallback : null;
      if (d.layout) o.layout = d.layout;
      if (d.pageSize) o.pageSize = d.pageSize;
      if (d.theme) o.theme = d.theme;
      if (d.title) o.title = d.title;
      if (d.search) o.search = d.search !== 'false';
      if (d.privacyUrl) o.privacyUrl = d.privacyUrl;
      if (d.css) o.css = d.css !== 'false';
      return o;
    }

    static ensureCss() {
      if (document.querySelector('link[href*="social-wall.css"]')) return;
      document.head.append(h('link', { rel: 'stylesheet', href: new URL('social-wall.css', SCRIPT_BASE).href }));
    }

    /** Alle Container mit id="social-wall" oder data-social-wall starten. */
    static init(selector = '#social-wall, [data-social-wall]', options = {}) {
      return [...document.querySelectorAll(selector)].map((el) => new SocialWall(el, options));
    }

    /* ---------- Grundgerüst ---------- */
    build() {
      const r = this.root;
      r.classList.add('sw-root');
      r.dataset.theme = this.opts.theme;
      r.replaceChildren();

      this.demoBadge = h('span', { class: 'sw-demo', hidden: true, text: 'Demodaten – erfundene Beispiele' });
      const head = h('div', { class: 'sw-head' }, h('h2', { class: 'sw-title', text: this.opts.title }), this.demoBadge);

      this.filterBox = h('div', { class: 'sw-filters', role: 'group', 'aria-label': 'Nach Netzwerk filtern' });
      this.filterBtns = {};
      for (const key of ['all', ...Object.keys(PLATFORMS)]) {
        const btn = h('button', { type: 'button', class: 'sw-btn', 'aria-pressed': String(key === 'all'), onclick: () => this.setFilter(key) },
          key === 'all' ? null : icon(key),
          h('span', { text: key === 'all' ? 'Alle' : PLATFORMS[key].name }),
          h('span', { class: 'sw-count', text: '0' }));
        this.filterBtns[key] = btn;
        this.filterBox.append(btn);
      }

      const searchId = `${this.id}-q`;
      this.searchInput = h('input', {
        id: searchId, type: 'search', placeholder: 'Suchen oder #hashtag', autocomplete: 'off', spellcheck: 'false',
        oninput: () => { clearTimeout(this.searchTimer); this.searchTimer = setTimeout(() => this.setQuery(this.searchInput.value), 200); },
      });
      const search = this.opts.search ? h('div', { class: 'sw-search', role: 'search' },
        h('label', { class: 'sw-sr', for: searchId, text: 'Beiträge durchsuchen' }), icon('search'), this.searchInput) : null;

      this.layoutBtns = {};
      const layouts = h('div', { class: 'sw-layouts', role: 'group', 'aria-label': 'Darstellung' });
      for (const [key, label] of Object.entries(LAYOUTS)) {
        const btn = h('button', { type: 'button', class: 'sw-btn', 'aria-pressed': String(key === this.state.layout), onclick: () => this.setLayout(key) },
          icon(key), h('span', { class: 'sw-btn__label', text: label }));
        this.layoutBtns[key] = btn;
        layouts.append(btn);
      }

      this.live = h('div', { class: 'sw-sr', role: 'status', 'aria-live': 'polite' });

      this.list = h('div', { class: 'sw-list', 'data-layout': this.state.layout });
      this.list.addEventListener('click', (e) => this.onListClick(e));
      const nav = h('div', { class: 'sw-nav' },
        h('button', { type: 'button', class: 'sw-btn sw-btn--icon', 'aria-label': 'Zurückblättern', onclick: () => this.scrollCarousel(-1) }, icon('prev')),
        h('button', { type: 'button', class: 'sw-btn sw-btn--icon', 'aria-label': 'Weiterblättern', onclick: () => this.scrollCarousel(1) }, icon('next')));
      this.carousel = h('div', { class: 'sw-carousel', 'data-layout': this.state.layout }, nav, this.list);
      this.status = h('div', { class: 'sw-status' });
      this.moreBtn = h('button', { type: 'button', class: 'sw-btn sw-btn--primary', onclick: () => this.loadMore() });
      this.moreBox = h('div', { class: 'sw-loadmore', hidden: true }, this.moreBtn);
      const stage = h('div', { class: 'sw-stage' }, this.carousel, this.status, this.moreBox);

      this.resetBtn = h('button', { type: 'button', hidden: !Object.keys(consent.all()).length, text: 'Gespeicherte Freigaben für externe Inhalte zurücksetzen',
        onclick: () => { consent.clear(); this.resetBtn.hidden = true; this.announce('Freigaben zurückgesetzt. Externe Inhalte werden wieder erst nach Klick geladen.'); } });
      const footer = h('div', { class: 'sw-footer' },
        h('span', { text: 'Videos von Instagram, TikTok, Facebook und YouTube werden erst nach Ihrem Klick geladen.' }), this.resetBtn);

      this.buildDialog();
      r.append(head, h('div', { class: 'sw-controls' }, this.filterBox, search, layouts), this.live, stage, footer, this.dialog);

      // Masonry: Kartenhöhe → Anzahl der 4px-Zeilen
      this.ro = new ResizeObserver((entries) => {
        const gap = parseFloat(getComputedStyle(this.list).columnGap) || 16;
        for (const e of entries) {
          const height = e.borderBoxSize?.[0]?.blockSize ?? e.target.offsetHeight;
          e.target.style.setProperty('--sw-span', Math.ceil((height + gap) / ROW));
        }
      });
      this.applyLayout();
    }

    /* ---------- Daten ---------- */
    async load() {
      this.setStatus(h('div', { class: 'sw-skeleton', 'aria-hidden': 'true' }), 'Beiträge werden geladen …');
      this.root.setAttribute('aria-busy', 'true');
      const sources = [this.opts.feedUrl, this.opts.fallbackUrl].filter(Boolean);
      let lastError;
      for (const src of sources) {
        try {
          const url = new URL(src, SCRIPT_BASE).href;
          const res = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'omit' });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          this.setPosts(await res.json(), res.url || url);
          this.root.removeAttribute('aria-busy');
          return;
        } catch (err) {
          lastError = err;
          console.warn(`SocialWall: ${src} konnte nicht geladen werden (${err.message}).`);
        }
      }
      this.root.removeAttribute('aria-busy');
      this.setStatus(h('div', null,
        h('p', { text: 'Die Beiträge können gerade nicht geladen werden.' }),
        h('p', null, h('button', { type: 'button', class: 'sw-btn', text: 'Erneut versuchen', onclick: () => this.load() }))));
      this.announce('Die Beiträge können gerade nicht geladen werden.');
      return lastError;
    }

    setPosts(raw, base) {
      const meta = (raw && raw.meta) || {};
      const list = Array.isArray(raw) ? raw : raw && raw.posts;
      if (!Array.isArray(list)) throw new Error('Ungültiges Feed-Format');
      const posts = list.map((p) => this.normalize(p, base)).filter(Boolean);
      if (meta.demo && posts.length) {
        // Demo: Zeitstempel so verschieben, dass der neueste Beitrag 2 Stunden alt ist
        const shift = Date.now() - 2 * 3600e3 - Math.max(...posts.map((p) => p.date));
        posts.forEach((p) => { p.date = new Date(+p.date + shift); });
      }
      posts.sort((a, b) => (b.pinned - a.pinned) || (b.date - a.date));
      this.posts = posts;
      this.cards.clear();
      this.demoBadge.hidden = !meta.demo;
      this.render();
    }

    normalize(p, base) {
      if (!p || !PLATFORMS[p.platform] || !p.id) return null;
      const date = new Date(p.publishedAt);
      if (Number.isNaN(+date)) return null;
      const mediaType = ['image', 'video', 'carousel', 'text'].includes(p.mediaType) ? p.mediaType : 'text';
      const thumb = safeImg(p.thumbnailUrl, base);
      const portraitDefault = p.platform === 'tiktok' || (p.platform === 'instagram' && mediaType === 'video');
      const ratio = RATIOS[p.aspectRatio] ? p.aspectRatio
        : mediaType === 'video' ? (portraitDefault ? '9:16' : '16:9') : '1:1';
      const caption = typeof p.caption === 'string' ? p.caption.trim() : '';
      return {
        id: String(p.id),
        platform: p.platform,
        author: String(p.authorName || PLATFORMS[p.platform].name),
        handle: p.authorHandle ? String(p.authorHandle) : '',
        avatar: safeImg(p.authorAvatar, base),
        date,
        mediaType: thumb ? mediaType : 'text',
        ratio,
        thumb,
        full: safeImg(p.mediaUrl, base) || thumb,
        slides: Array.isArray(p.slides) ? p.slides.map((s) => safeImg(s, base)).filter(Boolean) : [],
        embed: embedUrl(p.embedUrl, p.platform),
        alt: p.altText ? String(p.altText) : '',
        caption,
        likes: Number.isFinite(p.likes) ? p.likes : null,
        permalink: safeUrl(p.permalink, base),
        pinned: p.pinned === true,
        tags: Array.isArray(p.tags) ? p.tags.map((t) => String(t).replace(/^#/, '')).filter(Boolean) : [],
        haystack: [caption, p.authorName, p.authorHandle, ...(p.tags || []).map((t) => `#${t}`)].join(' ').toLocaleLowerCase(),
      };
    }

    /* ---------- Filtern, Suchen, Seiten ---------- */
    matchesQuery(p) {
      const q = this.state.query;
      if (!q) return true;
      if (q.startsWith('#')) return p.tags.some((t) => `#${t.toLocaleLowerCase()}`.startsWith(q)) || p.haystack.includes(q);
      return q.split(/\s+/).every((word) => p.haystack.includes(word));
    }

    filtered() {
      return this.posts.filter((p) => (this.state.filter === 'all' || p.platform === this.state.filter) && this.matchesQuery(p));
    }

    setFilter(key) {
      this.state.filter = key;
      this.state.shown = this.opts.pageSize;
      this.render();
      this.announce(this.summary());
    }

    setQuery(q) {
      this.state.query = q.trim().toLocaleLowerCase();
      this.state.shown = this.opts.pageSize;
      this.render();
      this.announce(this.summary());
    }

    setLayout(key) {
      this.state.layout = key;
      this.applyLayout();
      this.announce(`Darstellung: ${LAYOUTS[key]}`);
    }

    applyLayout() {
      const key = this.state.layout;
      this.list.dataset.layout = key;
      this.carousel.dataset.layout = key;
      for (const [k, btn] of Object.entries(this.layoutBtns)) btn.setAttribute('aria-pressed', String(k === key));
      if (key === 'carousel') {
        this.list.setAttribute('role', 'region');
        this.list.setAttribute('aria-label', 'Beiträge, horizontal scrollbar');
        this.list.tabIndex = 0;
      } else {
        this.list.removeAttribute('role');
        this.list.removeAttribute('aria-label');
        this.list.removeAttribute('tabindex');
      }
    }

    loadMore() {
      const before = this.visible.length;
      this.state.shown += this.opts.pageSize;
      this.render(true);
      const first = this.visible[before];
      const card = first && this.cards.get(first.id);
      if (card) card.querySelector('.sw-more').focus();
      this.announce(this.summary());
    }

    summary() {
      const total = this.filtered().length;
      const name = this.state.filter === 'all' ? 'alle Netzwerke' : PLATFORMS[this.state.filter].name;
      const q = this.state.query ? `, Suche „${this.state.query}“` : '';
      return total ? `${this.visible.length} von ${total} Beiträgen angezeigt (${name}${q}).` : `Keine Beiträge gefunden (${name}${q}).`;
    }

    announce(text) {
      // Leeren und neu setzen, damit Screenreader auch gleiche Texte erneut vorlesen
      this.live.textContent = '';
      setTimeout(() => { this.live.textContent = text; }, 50);
    }

    setStatus(content, srText) {
      this.status.hidden = !content;
      this.status.replaceChildren(...(content ? [content] : []));
      if (srText) this.status.append(h('span', { class: 'sw-sr', text: srText }));
    }

    /* ---------- Rendern ---------- */
    render(append = false) {
      // Zähler beziehen sich auf die aktuelle Suche
      const counts = { all: 0 };
      for (const p of this.posts) if (this.matchesQuery(p)) { counts.all++; counts[p.platform] = (counts[p.platform] || 0) + 1; }
      for (const [key, btn] of Object.entries(this.filterBtns)) {
        const n = counts[key] || 0;
        const active = key === this.state.filter;
        btn.setAttribute('aria-pressed', String(active));
        btn.disabled = !n && !active;
        btn.querySelector('.sw-count').textContent = n;
      }

      const list = this.filtered();
      const prevCount = append ? this.visible.length : 0;
      this.visible = list.slice(0, this.state.shown);
      const cards = this.visible.map((p) => this.card(p));
      if (append) {
        const fresh = cards.slice(prevCount);
        fresh.forEach((c) => c.classList.add('is-new'));
        this.list.append(...fresh);
      } else {
        cards.forEach((c) => c.classList.remove('is-new'));
        this.list.replaceChildren(...cards);
        if (this.state.layout === 'carousel') this.list.scrollLeft = 0;
      }

      if (!this.posts.length) this.setStatus(h('p', { text: 'Noch keine Beiträge vorhanden.' }));
      else if (!list.length) {
        this.setStatus(h('div', null, h('p', { text: 'Keine passenden Beiträge gefunden.' }),
          h('p', null, h('button', { type: 'button', class: 'sw-btn', text: 'Filter zurücksetzen', onclick: () => this.reset() }))));
      } else this.setStatus(null);

      const rest = list.length - this.visible.length;
      this.moreBox.hidden = rest <= 0;
      this.moreBtn.textContent = rest > this.opts.pageSize ? `${this.opts.pageSize} weitere laden (noch ${rest})` : `Weitere ${rest} laden`;
    }

    reset() {
      this.state.filter = 'all';
      if (this.searchInput) this.searchInput.value = '';
      this.setQuery('');
      this.filterBtns.all.focus();
    }

    scrollCarousel(dir) {
      this.list.scrollBy({ left: dir * this.list.clientWidth * 0.9, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }

    relTime(date) {
      const s = (date - Date.now()) / 1000;
      const units = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
      for (const [unit, sec] of units) if (Math.abs(s) >= sec) return this.rtf.format(Math.round(s / sec), unit);
      return 'gerade eben';
    }

    typeLabel(p) {
      if (p.mediaType === 'video') {
        if (p.ratio === '9:16') return { tiktok: 'TikTok-Video', instagram: 'Reel', youtube: 'Short', facebook: 'Reel' }[p.platform];
        return 'Video';
      }
      return { image: 'Bild', carousel: 'Bildergalerie', text: 'Beitrag' }[p.mediaType];
    }

    altText(p) {
      return p.alt || `Vorschaubild: ${this.typeLabel(p)} von ${p.author} auf ${PLATFORMS[p.platform].name}`;
    }

    authorBlock(p, titleId) {
      const P = PLATFORMS[p.platform];
      return h('div', { class: 'sw-author' },
        p.avatar ? h('img', { class: 'sw-avatar', src: p.avatar, alt: '', loading: 'lazy', decoding: 'async', width: 36, height: 36, onerror: (e) => e.target.removeAttribute('src') }) : null,
        h('div', { class: 'sw-author__text' },
          h('span', { class: 'sw-author__name', id: titleId }, p.author),
          h('span', { class: 'sw-meta' },
            p.handle ? `${p.handle} · ` : '',
            h('time', { datetime: p.date.toISOString(), title: this.dtf.format(p.date) }, this.relTime(p.date)))),
        h('span', { class: `sw-platform sw-platform--${p.platform}`, title: P.name }, icon(p.platform), h('span', { class: 'sw-sr', text: `auf ${P.name}` })));
    }

    card(p) {
      if (this.cards.has(p.id)) return this.cards.get(p.id);
      const P = PLATFORMS[p.platform];
      const label = `${this.typeLabel(p)} von ${p.author} auf ${P.name}`;
      const pin = p.pinned ? h('span', { class: 'sw-badge sw-badge--pin' }, icon('pin'), 'Angeheftet') : null;

      let media = null;
      if (p.mediaType !== 'text') {
        const badges = h('div', { class: 'sw-badges' }, pin);
        if (p.mediaType === 'video') badges.append(h('span', { class: 'sw-badge sw-badge--ratio', 'aria-hidden': 'true' }, p.ratio === '9:16' ? `${this.typeLabel(p) === 'TikTok-Video' ? 'TikTok' : this.typeLabel(p)} · 9:16` : p.ratio));
        if (p.mediaType === 'carousel') badges.append(h('span', { class: 'sw-badge sw-badge--ratio', 'aria-hidden': 'true' }, icon('gallery'), String(p.slides.length || '')));
        media = h('figure', { class: 'sw-media' },
          h('img', { src: p.thumb, alt: this.altText(p), loading: 'lazy', decoding: 'async', onerror: (e) => e.target.remove() }),
          badges,
          p.mediaType === 'video' ? h('span', { class: 'sw-play', 'aria-hidden': 'true' }, icon('play')) : null);
        media.style.setProperty('--sw-ar', RATIOS[p.ratio]); // CSSOM statt style-Attribut → CSP ohne 'unsafe-inline' möglich
      }

      const long = p.caption.length > 140 || (p.caption.match(/\n/g) || []).length >= 3;
      const moreText = long ? 'Mehr anzeigen' : p.mediaType === 'video' ? 'Video ansehen' : 'Ansehen';
      const body = h('div', { class: 'sw-body' },
        p.mediaType === 'text' && pin ? h('span', { class: 'sw-pinned-inline' }, pin) : null,
        p.caption ? h('p', { class: 'sw-caption' }, p.caption.replace(/\n{2,}/g, '\n')) : null,
        h('div', { class: 'sw-foot' },
          p.likes != null ? h('span', { class: 'sw-likes' }, icon('heart'), h('span', { class: 'sw-sr', text: 'Gefällt' }), this.nf.format(p.likes)) : h('span'),
          h('button', { type: 'button', class: 'sw-more', 'aria-haspopup': 'dialog', 'aria-label': `${moreText}: ${label}` }, moreText)));

      const el = h('article', { class: `sw-card sw-card--${p.platform} sw-card--${p.mediaType}`, 'data-id': p.id, 'aria-label': label },
        this.authorBlock(p), media, body);
      this.cards.set(p.id, el);
      this.ro.observe(el);
      return el;
    }

    onListClick(e) {
      const card = e.target.closest('.sw-card');
      if (!card) return;
      if (e.target.closest('a, button:not(.sw-more)')) return;
      const index = this.visible.findIndex((p) => p.id === card.dataset.id);
      if (index >= 0) this.open(index, card.querySelector('.sw-more'));
    }

    /* ---------- Lightbox ---------- */
    buildDialog() {
      const titleId = `${this.id}-title`;
      this.dlgTitle = h('h2', { class: 'sw-sr', id: titleId });
      this.dlgMedia = h('div', { class: 'sw-dialog__media' });
      this.dlgAuthor = h('div', { class: 'sw-dialog__author' });
      this.dlgClose = h('button', { type: 'button', class: 'sw-btn sw-btn--icon', 'aria-label': 'Schließen', onclick: () => this.dialog.close() }, icon('close'));
      this.dlgBody = h('div', { class: 'sw-dialog__body' });
      this.dlgPos = h('span', { class: 'sw-pos', 'aria-live': 'polite' });
      this.dlgPrev = h('button', { type: 'button', class: 'sw-btn sw-btn--icon', 'aria-label': 'Vorheriger Beitrag', onclick: () => this.step(-1) }, icon('prev'));
      this.dlgNext = h('button', { type: 'button', class: 'sw-btn sw-btn--icon', 'aria-label': 'Nächster Beitrag', onclick: () => this.step(1) }, icon('next'));

      this.dialog = h('dialog', { class: 'sw-dialog', 'aria-labelledby': titleId },
        this.dlgTitle,
        this.dlgMedia,
        h('div', { class: 'sw-dialog__side' },
          h('div', { class: 'sw-dialog__head' }, this.dlgAuthor, this.dlgClose),
          this.dlgBody,
          h('div', { class: 'sw-dialog__foot' }, this.dlgPos, this.dlgPrev, this.dlgNext)));

      this.dialog.addEventListener('click', (e) => { if (e.target === this.dialog) this.dialog.close(); });
      this.dialog.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') { // Focus-Trap: Tab kreist innerhalb der Lightbox
          const items = [...this.dialog.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), iframe')]
            .filter((el) => el.getClientRects().length);
          const first = items[0];
          const last = items[items.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
          return;
        }
        if (e.target.matches('input, textarea')) return;
        if (e.key === 'ArrowLeft') { e.preventDefault(); this.step(-1); }
        if (e.key === 'ArrowRight') { e.preventDefault(); this.step(1); }
      });
      this.dialog.addEventListener('close', () => {
        this.dlgMedia.replaceChildren(); // stoppt laufende Videos
        document.documentElement.style.overflow = this.prevOverflow || '';
        if (this.returnFocus && this.returnFocus.isConnected) this.returnFocus.focus();
      });
    }

    open(index, returnFocus) {
      this.returnFocus = returnFocus || document.activeElement;
      this.show(index);
      if (!this.dialog.open) {
        this.prevOverflow = document.documentElement.style.overflow;
        document.documentElement.style.overflow = 'hidden';
        this.dialog.showModal();
      }
      this.dlgClose.focus();
    }

    step(dir) {
      const i = this.index + dir;
      if (i < 0 || i >= this.visible.length) return;
      const btn = dir < 0 ? this.dlgPrev : this.dlgNext;
      const hadFocus = document.activeElement === btn;
      this.show(i);
      // Fokus nicht auf einem deaktivierten Knopf zurücklassen
      if (btn.disabled && (hadFocus || !this.dialog.contains(document.activeElement))) (dir < 0 ? this.dlgNext : this.dlgPrev).focus();
      const card = this.cards.get(this.visible[i].id);
      if (card) this.returnFocus = card.querySelector('.sw-more');
    }

    show(index) {
      this.index = index;
      const p = this.visible[index];
      const P = PLATFORMS[p.platform];
      this.dlgTitle.textContent = `${this.typeLabel(p)} von ${p.author} auf ${P.name}`;
      this.dlgAuthor.replaceChildren(this.authorBlock(p));

      const media = this.mediaFor(p);
      this.dialog.toggleAttribute('data-nomedia', !media);
      this.dlgMedia.replaceChildren(...(media ? [media] : []));

      const tags = p.tags.length ? h('ul', { class: 'sw-tags', 'aria-label': 'Hashtags' },
        p.tags.map((t) => h('li', null, h('button', { type: 'button', class: 'sw-tag', 'aria-label': `Nach #${t} suchen`, onclick: () => this.searchTag(t) }, `#${t}`)))) : null;
      this.dlgBody.replaceChildren(
        p.caption ? h('p', { class: 'sw-dialog__caption' }, p.caption) : null,
        tags,
        p.likes != null ? h('span', { class: 'sw-likes' }, icon('heart'), `${p.likes.toLocaleString(this.opts.locale)} Gefällt-mir-Angaben`) : null,
        p.permalink ? h('a', { class: 'sw-original', href: p.permalink, target: '_blank', rel: 'noopener noreferrer' },
          `Original auf ${P.name} ansehen`, icon('external'), h('span', { class: 'sw-sr', text: '(öffnet in neuem Tab)' })) : null);
      this.dlgBody.scrollTop = 0;

      this.dlgPrev.disabled = index === 0;
      this.dlgNext.disabled = index === this.visible.length - 1;
      this.dlgPos.textContent = `Beitrag ${index + 1} von ${this.visible.length}`;
    }

    searchTag(tag) {
      this.dialog.close();
      this.state.filter = 'all';
      if (this.searchInput) {
        this.searchInput.value = `#${tag}`;
        this.searchInput.focus();
      }
      this.setQuery(`#${tag}`);
    }

    mediaFor(p) {
      if (p.mediaType === 'video' && p.embed) return consent.has(p.platform) ? this.frame(p) : this.consentBox(p);
      if (p.mediaType === 'carousel' && p.slides.length > 1) return this.slides(p);
      if (p.mediaType !== 'text' && p.full) return h('img', { src: p.full, alt: this.altText(p), decoding: 'async' });
      return null;
    }

    frame(p) {
      const P = PLATFORMS[p.platform];
      let src = p.embed;
      if (p.platform === 'youtube') {
        const u = new URL(src);
        u.searchParams.set('autoplay', '1'); // Nutzer hat gerade aktiv auf „Laden“ geklickt
        u.searchParams.set('rel', '0');
        src = u.href;
      }
      const portrait = p.ratio === '9:16' || (p.platform !== 'youtube' && !(p.platform === 'facebook' && p.ratio === '16:9'));
      return h('iframe', {
        class: `sw-frame${portrait ? ' sw-frame--portrait' : ''}`,
        src,
        title: `${this.typeLabel(p)} von ${p.author} auf ${P.name}`,
        allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
        referrerpolicy: 'strict-origin-when-cross-origin',
        loading: 'eager',
      });
    }

    consentBox(p) {
      const P = PLATFORMS[p.platform];
      const hid = `${this.id}-consent-${p.id}`;
      const remember = h('input', { type: 'checkbox' });
      const load = () => {
        if (remember.checked) { consent.remember(p.platform); this.resetBtn.hidden = false; }
        const f = this.frame(p);
        this.dlgMedia.replaceChildren(f);
        f.focus();
        this.announce(`${P.name}-Inhalt wird geladen.`);
      };
      return h('div', { class: 'sw-consent' },
        p.thumb ? h('img', { src: p.thumb, alt: '' }) : null,
        h('div', { class: 'sw-consent__box', role: 'group', 'aria-labelledby': hid },
          h('h3', { id: hid }, icon('shield'), `Externer Inhalt von ${P.name}`),
          h('p', null,
            `Mit Klick auf „Inhalt laden“ wird eine Verbindung zu ${P.name} hergestellt. Dabei werden Daten wie Ihre IP-Adresse an ${P.provider} übermittelt; `,
            'eine Übermittlung in Drittländer wie die USA ist möglich, und es können Cookies gesetzt werden. ',
            h('a', { href: P.privacy, target: '_blank', rel: 'noopener noreferrer' }, `Datenschutzerklärung von ${P.name}`),
            this.opts.privacyUrl ? [' · ', h('a', { href: this.opts.privacyUrl }, 'Unsere Datenschutzerklärung')] : null),
          h('label', { class: 'sw-check' }, remember, `Für diese Sitzung merken (alle ${P.name}-Inhalte)`),
          h('div', { class: 'sw-consent__actions' },
            h('button', { type: 'button', class: 'sw-btn sw-btn--primary', onclick: load }, icon('play'), 'Inhalt laden'),
            p.permalink ? h('a', { class: 'sw-original', href: p.permalink, target: '_blank', rel: 'noopener noreferrer' },
              `Auf ${P.name} öffnen`, icon('external'), h('span', { class: 'sw-sr', text: '(neuer Tab)' })) : null)));
    }

    slides(p) {
      let i = 0;
      const img = h('img', { decoding: 'async' });
      const pos = h('span', { 'aria-live': 'polite' });
      const prev = h('button', { type: 'button', class: 'sw-btn sw-btn--icon', 'aria-label': 'Vorheriges Bild', onclick: () => go(-1) }, icon('prev'));
      const next = h('button', { type: 'button', class: 'sw-btn sw-btn--icon', 'aria-label': 'Nächstes Bild', onclick: () => go(1) }, icon('next'));
      const go = (d) => {
        i = Math.min(Math.max(i + d, 0), p.slides.length - 1);
        img.src = p.slides[i];
        img.alt = `Bild ${i + 1} von ${p.slides.length}: ${this.altText(p)}`;
        pos.textContent = `${i + 1} / ${p.slides.length}`;
        prev.disabled = i === 0;
        next.disabled = i === p.slides.length - 1;
      };
      go(0);
      return h('div', { class: 'sw-slides', role: 'group', 'aria-roledescription': 'Bildergalerie', 'aria-label': 'Bilder des Beitrags' },
        img, h('div', { class: 'sw-slides__nav' }, prev, pos, next));
    }
  }

  window.SocialWall = SocialWall;

  // Automatischer Start für <div id="social-wall"> bzw. [data-social-wall] (abschalten: data-auto="false")
  const auto = () => document.querySelectorAll('#social-wall, [data-social-wall]').forEach((el) => {
    if (el.dataset.auto !== 'false' && !el.socialWall) new SocialWall(el);
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
  else auto();
})();
