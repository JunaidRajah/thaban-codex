/**
 * app.js — Interactive DM Codex Application for THABAN
 * Reads window.THABAN_CODEX (generated from Thaban.md) and renders
 * cross-linked, table-ready views, SVG city atlas, search, and session tools.
 */

(function () {
  'use strict';

  const CODEX = window.THABAN_CODEX;
  if (!CODEX) {
    document.getElementById('viewContainer').innerHTML =
      '<div class="callout crimson"><div class="callout-title">Codex Data Missing</div>Run <code>node build-codex-data.js</code> to generate <code>public/codex-data.js</code>.</div>';
    return;
  }

  // -------------------------------------------------------------------------
  // State & Persistence
  // -------------------------------------------------------------------------
  const state = {
    view: 'overview',
    selectedDistrictId: 'qalea',
    selectedFlagshipId: 'flagship-golden-tomb',
    selectedChapterId: CODEX.rawChapters[0] ? CODEX.rawChapters[0].id : null,
    mapSelectedId: 'qalea',
    mapMirrorKaluun: true,
    mapView: {
      scale: 1,
      tx: 0,
      ty: 0,
      focusZone: 'all',
      filterGroup: 'all',
      searchQuery: '',
      showRoads: true,
      alwaysShowLabels: false,
      clickOpensModal: true,
      fullscreen: false
    },
    showRefArt: false,
    revealAllTruths: false,
    revealedTruthIds: new Set(),
    timeIndex: 1, // Morning by default
    filters: {
      shopsDistrict: 'all',
      shopsCategory: 'all',
      shopsSubArea: 'all',
      shopsSearch: '',
      placesDistrict: 'all',
      placesType: 'all',
      placesSearch: '',
      npcsDistrict: 'all',
      npcsRole: 'all',
      npcsSearch: '',
      orgsCategory: 'all',
      ledgerKind: 'all',
      ledgerDistrict: 'all',
      ledgerSearch: '',
      hooksDistrict: 'all',
      toolkitTab: 'encounters'
    },
    pins: loadJSON('thaban_pins', ['flagship-golden-tomb', 'npc-kirva-milami', 'npc-fizola']),
    theme: localStorage.getItem('thaban_theme') || 'obsidian'
  };

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  // Build fast lookup maps
  const DISTRICT_MAP = new Map(CODEX.districts.map((d) => [d.id, d]));
  const FLAGSHIP_MAP = new Map(CODEX.flagships.map((f) => [f.id, f]));
  const SHOP_MAP = new Map(CODEX.shops.map((s) => [s.id, s]));
  const PLACE_MAP = new Map(CODEX.places.map((p) => [p.id, p]));
  const NPC_MAP = new Map(CODEX.npcs.map((n) => [n.id, n]));
  const ORG_MAP = new Map(CODEX.organisations.map((o) => [o.id, o]));
  const HOOK_MAP = new Map(CODEX.adventureHooks.map((h) => [h.id, h]));

  function lookupEntity(id) {
    if (!id) return null;
    if (DISTRICT_MAP.has(id)) return { kind: 'district', data: DISTRICT_MAP.get(id) };
    if (FLAGSHIP_MAP.has(id)) return { kind: 'flagship', data: FLAGSHIP_MAP.get(id) };
    if (SHOP_MAP.has(id)) return { kind: 'shop', data: SHOP_MAP.get(id) };
    if (PLACE_MAP.has(id)) return { kind: 'place', data: PLACE_MAP.get(id) };
    if (NPC_MAP.has(id)) return { kind: 'npc', data: NPC_MAP.get(id) };
    if (ORG_MAP.has(id)) return { kind: 'organisation', data: ORG_MAP.get(id) };
    if (HOOK_MAP.has(id)) return { kind: 'hook', data: HOOK_MAP.get(id) };
    return null;
  }

  // -------------------------------------------------------------------------
  // Utilities
  // -------------------------------------------------------------------------
  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function districtName(id) {
    const d = DISTRICT_MAP.get(id);
    return d ? d.name : id || 'City-Wide';
  }

  function entityChip(id, fallbackLabel) {
    const found = lookupEntity(id);
    if (!found) return fallbackLabel ? `<span class="badge">${esc(fallbackLabel)}</span>` : '';
    const label = fallbackLabel || found.data.name || found.data.title;
    return `<button type="button" class="link-chip" data-entity-id="${esc(id)}">${esc(label)}</button>`;
  }

  function isPinned(id) {
    return state.pins.includes(id);
  }

  function togglePin(id) {
    if (!id) return;
    if (isPinned(id)) {
      state.pins = state.pins.filter((p) => p !== id);
    } else {
      state.pins.unshift(id);
    }
    localStorage.setItem('thaban_pins', JSON.stringify(state.pins));
    renderPinnedList();
    updatePinBadge();
  }

  function updatePinBadge() {
    document.getElementById('pinCountBadge').textContent = String(state.pins.length);
  }

  // -------------------------------------------------------------------------
  // Initialization & Event Wiring
  // -------------------------------------------------------------------------
  function init() {
    applyTheme(state.theme);
    populateSidebarCounts();
    populateTrayDistricts();
    renderTimeOfDay();
    renderPinnedList();
    updatePinBadge();
    initScratchpad();
    bindGlobalEvents();
    renderCurrentView();
  }

  function populateSidebarCounts() {
    const c = CODEX.meta.counts;
    document.getElementById('count-districts').textContent = c.districts;
    document.getElementById('count-flagships').textContent = c.flagships;
    document.getElementById('count-shops').textContent = c.shops;
    document.getElementById('count-places').textContent = c.places;
    document.getElementById('count-npcs').textContent = c.npcs;
    document.getElementById('count-orgs').textContent = c.organisations;
    document.getElementById('count-items').textContent = c.pricedAndSignatureItems;
    document.getElementById('count-hooks').textContent = c.adventureHooks;
    document.getElementById('count-chapters').textContent = c.rawChapters;
    document.getElementById('sourceMeta').textContent = `${CODEX.meta.sourceLines.toLocaleString()} lines consolidated`;
  }

  function populateTrayDistricts() {
    const sel = document.getElementById('trayDistrictSelect');
    sel.innerHTML =
      '<option value="all">All Districts</option>' +
      CODEX.districts.map((d) => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('');
  }

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('thaban_theme', theme);
    const icon = document.getElementById('themeIcon');
    const label = document.getElementById('themeLabel');
    if (theme === 'obsidian') {
      icon.textContent = '☀';
      label.textContent = 'Parchment';
    } else {
      icon.textContent = '🌙';
      label.textContent = 'Obsidian';
    }
  }

  function renderTimeOfDay() {
    const phases = CODEX.livingInThaban.dailyRhythm;
    const current = phases[state.timeIndex % phases.length];
    document.getElementById('timeLabel').textContent = current.time;
    document.getElementById('rhythmDescription').textContent = current.summary;
  }

  function initScratchpad() {
    const pad = document.getElementById('dmScratchpad');
    const indicator = document.getElementById('notesSavedIndicator');
    pad.value = localStorage.getItem('thaban_scratchpad') || '';
    let saveTimer = null;
    pad.addEventListener('input', () => {
      indicator.textContent = 'Saving...';
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        localStorage.setItem('thaban_scratchpad', pad.value);
        indicator.textContent = 'Saved';
      }, 250);
    });
  }

  function bindGlobalEvents() {
    // Sidebar navigation
    document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigateTo(btn.dataset.view);
        document.getElementById('sidebar').classList.remove('open');
      });
    });

    // Mobile sidebar toggle
    document.getElementById('openSidebarBtn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
    });
    document.getElementById('closeSidebarBtn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.remove('open');
    });

    // Time of Day cycler
    document.getElementById('timeCycleBtn').addEventListener('click', () => {
      state.timeIndex = (state.timeIndex + 1) % CODEX.livingInThaban.dailyRhythm.length;
      renderTimeOfDay();
    });

    // Theme toggle
    document.getElementById('themeToggleBtn').addEventListener('click', () => {
      applyTheme(state.theme === 'obsidian' ? 'parchment' : 'obsidian');
    });

    // Reference Artwork toggle
    document.getElementById('toggleArtBtn').addEventListener('click', () => {
      state.showRefArt = !state.showRefArt;
      document.getElementById('artStateLabel').textContent = state.showRefArt ? 'On' : 'Off';
      renderCurrentView();
    });

    // DM Tray toggle
    const tray = document.getElementById('dmTray');
    document.getElementById('toggleTrayBtn').addEventListener('click', () => {
      tray.classList.toggle('hidden');
    });
    document.getElementById('closeTrayBtn').addEventListener('click', () => {
      tray.classList.add('hidden');
    });

    document.getElementById('clearPinsBtn').addEventListener('click', () => {
      state.pins = [];
      localStorage.setItem('thaban_pins', '[]');
      renderPinnedList();
      updatePinBadge();
    });

    // Tray quick encounter roll
    document.getElementById('trayRollEncounterBtn').addEventListener('click', () => {
      const distId = document.getElementById('trayDistrictSelect').value;
      const enc = pickRandomEncounter(distId);
      const box = document.getElementById('trayEncounterResult');
      box.classList.remove('hidden');
      box.innerHTML = renderEncounterBoxHtml(enc);
    });

    // Global Omni-Search
    const searchInput = document.getElementById('globalSearchInput');
    const clearBtn = document.getElementById('clearSearchBtn');
    const panel = document.getElementById('searchResultsPanel');

    searchInput.addEventListener('input', () => {
      const q = searchInput.value.trim();
      clearBtn.classList.toggle('hidden', q.length === 0);
      if (q.length < 2) {
        panel.classList.add('hidden');
        return;
      }
      renderOmniSearch(q);
    });

    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      clearBtn.classList.add('hidden');
      panel.classList.add('hidden');
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInput.focus();
        searchInput.select();
      } else if (e.key === 'Escape') {
        panel.classList.add('hidden');
        closeModal();
      }
    });

    // Close search dropdown on outside click
    document.addEventListener('click', (e) => {
      if (!panel.contains(e.target) && e.target !== searchInput && !e.target.closest('.search-box')) {
        panel.classList.add('hidden');
      }
    });

    // Universal delegated click handler for entity chips & cards
    document.body.addEventListener('click', (e) => {
      const entityTrigger = e.target.closest('[data-entity-id]');
      if (entityTrigger) {
        const id = entityTrigger.getAttribute('data-entity-id');
        if (id) {
          panel.classList.add('hidden');
          openEntityModal(id);
          return;
        }
      }
      const navTrigger = e.target.closest('[data-go-view]');
      if (navTrigger) {
        const view = navTrigger.getAttribute('data-go-view');
        const subId = navTrigger.getAttribute('data-sub-id');
        if (subId && view === 'districts') state.selectedDistrictId = subId;
        if (subId && view === 'flagships') state.selectedFlagshipId = subId;
        if (subId && view === 'shops') state.filters.shopsDistrict = subId;
        if (subId && view === 'places') state.filters.placesDistrict = subId;
        if (subId && view === 'npcs') state.filters.npcsDistrict = subId;
        if (subId && view === 'toolkit') state.filters.toolkitTab = subId;
        navigateTo(view);
      }
    });

    // Modal controls
    document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    document.getElementById('detailModalBackdrop').addEventListener('click', (e) => {
      if (e.target === document.getElementById('detailModalBackdrop')) {
        closeModal();
      }
    });
  }

  function navigateTo(view) {
    state.view = view;
    document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    renderCurrentView();
    document.getElementById('viewContainer').scrollTop = 0;
  }

  function renderCurrentView() {
    const container = document.getElementById('viewContainer');
    switch (state.view) {
      case 'overview':
        renderOverview(container);
        break;
      case 'map':
        renderMapView(container);
        break;
      case 'districts':
        renderDistrictsView(container);
        break;
      case 'flagships':
        renderFlagshipsView(container);
        break;
      case 'shops':
        renderShopsView(container);
        break;
      case 'places':
        renderPlacesView(container);
        break;
      case 'npcs':
        renderNpcsView(container);
        break;
      case 'organisations':
        renderOrganisationsView(container);
        break;
      case 'ledger':
        renderLedgerView(container);
        break;
      case 'toolkit':
        renderToolkitView(container);
        break;
      case 'gazetteer':
        renderGazetteerView(container);
        break;
      default:
        renderOverview(container);
    }
  }

  // -------------------------------------------------------------------------
  // Omni-Search Engine
  // -------------------------------------------------------------------------
  function renderOmniSearch(rawQuery) {
    const panel = document.getElementById('searchResultsPanel');
    const q = rawQuery.toLowerCase();

    const matchText = (obj) => JSON.stringify(obj).toLowerCase().includes(q);

    const groups = [
      {
        title: 'Districts',
        items: CODEX.districts.filter(matchText).map((d) => ({
          id: d.id,
          name: d.name,
          sub: `${d.ring} · ${d.epithet}`
        }))
      },
      {
        title: 'Flagship Hubs',
        items: CODEX.flagships.filter(matchText).map((f) => ({
          id: f.id,
          name: f.name,
          sub: f.subtitle
        }))
      },
      {
        title: 'Key Figures (NPCs)',
        items: CODEX.npcs.filter(matchText).slice(0, 12).map((n) => ({
          id: n.id,
          name: n.name,
          sub: `${n.title} · ${districtName(n.districtId)}`
        }))
      },
      {
        title: 'Shops & Establishments',
        items: CODEX.shops.filter(matchText).slice(0, 14).map((s) => ({
          id: s.id,
          name: s.name,
          sub: `${districtName(s.districtId)} · ${s.subArea} · ${s.category}`
        }))
      },
      {
        title: 'Places, Landmarks & Services',
        items: CODEX.places.filter(matchText).slice(0, 12).map((p) => ({
          id: p.id,
          name: p.name,
          sub: `${districtName(p.districtId)} · ${p.type}`
        }))
      },
      {
        title: 'Organisations & Factions',
        items: CODEX.organisations.filter(matchText).slice(0, 10).map((o) => ({
          id: o.id,
          name: o.name,
          sub: `${o.category} · ${o.alignment}`
        }))
      },
      {
        title: 'Items & Prices',
        items: CODEX.itemLedger.filter(matchText).slice(0, 10).map((i) => ({
          id: i.shopId,
          name: `${i.item} (${i.price})`,
          sub: `${i.shopName} · ${i.effect}`
        }))
      },
      {
        title: 'Adventure Hooks & Rumours',
        items: [
          ...CODEX.adventureHooks.filter(matchText).slice(0, 8).map((h) => ({
            id: h.id,
            name: h.title,
            sub: `${h.source} — ${h.summary.slice(0, 90)}...`
          })),
          ...CODEX.rumours.filter(matchText).slice(0, 4).map((r) => ({
            id: r.districtId,
            name: `Rumour: "${r.text}"`,
            sub: `Circulates in ${r.where}`
          }))
        ]
      }
    ].filter((g) => g.items.length > 0);

    if (groups.length === 0) {
      panel.innerHTML = `<p class="muted">No codex entries matched "<strong>${esc(rawQuery)}</strong>".</p>`;
      panel.classList.remove('hidden');
      return;
    }

    panel.innerHTML = `
      <div class="section-header" style="margin-bottom:10px;">
        <strong>Search results for "${esc(rawQuery)}"</strong>
        <span class="muted small">Click any entry to open full dossier</span>
      </div>
      <div class="grid-2">
        ${groups
          .map(
            (g) => `
          <div class="card" style="padding:12px;">
            <div class="card-sub">${esc(g.title)} (${g.items.length})</div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${g.items
                .map(
                  (item) => `
                <button type="button" class="pinned-item" data-entity-id="${esc(item.id)}" style="text-align:left;width:100%;">
                  <div>
                    <div class="pinned-item-title">${esc(item.name)}</div>
                    <div class="pinned-item-sub">${esc(item.sub)}</div>
                  </div>
                </button>`
                )
                .join('')}
            </div>
          </div>`
          )
          .join('')}
      </div>
    `;
    panel.classList.remove('hidden');
  }

  // -------------------------------------------------------------------------
  // View 1: City Overview & Three Layers
  // -------------------------------------------------------------------------
  function renderOverview(container) {
    const ov = CODEX.overview;
    const c = CODEX.meta.counts;

    container.innerHTML = `
      <div class="hero-banner">
        <div class="hero-eyebrow">Consolidated D&amp;D 5e Campaign Codex</div>
        <h1 class="hero-title">${esc(ov.title)} — The City of the Eternal Horizon</h1>
        <p class="hero-subtitle">${esc(ov.subtitle)}</p>
        <div class="badge-row" style="margin-top:12px;">
          <button type="button" class="link-chip" data-go-view="map">◐ Open Interactive Semicircular Map</button>
          <button type="button" class="link-chip" data-entity-id="flagship-golden-tomb">▲ Golden Tomb (Consolidated)</button>
          <button type="button" class="link-chip" data-entity-id="flagship-first-oasis">✦ The First Oasis (Fizola)</button>
          <button type="button" class="link-chip" data-go-view="ledger">🪙 Level 11 Magic &amp; Price Ledger</button>
          <button type="button" class="link-chip" data-go-view="toolkit">🎲 Roll Session Encounter</button>
        </div>
      </div>

      <div class="stat-grid">
        <div class="stat-tile" data-go-view="districts"><div class="stat-val">${c.districts}</div><div class="stat-lbl">Districts &amp; Realms</div></div>
        <div class="stat-tile" data-go-view="flagships"><div class="stat-val">${c.flagships}</div><div class="stat-lbl">Flagship Mega-Locations</div></div>
        <div class="stat-tile" data-go-view="shops"><div class="stat-val">${c.shops}</div><div class="stat-lbl">Shops, Inns &amp; Farms</div></div>
        <div class="stat-tile" data-go-view="places"><div class="stat-val">${c.places}</div><div class="stat-lbl">Places, Services &amp; Canals</div></div>
        <div class="stat-tile" data-go-view="npcs"><div class="stat-val">${c.npcs}</div><div class="stat-lbl">Named Key Figures</div></div>
        <div class="stat-tile" data-go-view="organisations"><div class="stat-val">${c.organisations}</div><div class="stat-lbl">Guilds, Medjaret &amp; Syndicates</div></div>
        <div class="stat-tile" data-go-view="toolkit"><div class="stat-val">${c.adventureHooks}</div><div class="stat-lbl">District Campaign Hooks</div></div>
      </div>

      <div class="grid-2" style="margin-bottom:20px;">
        <div class="card">
          <div class="card-top">
            <div>
              <div class="card-sub">World Mystery &amp; Geography</div>
              <h2 class="card-title">${esc(ov.geography.kaluun.name)} &amp; ${esc(ov.geography.mansara.name)}</h2>
            </div>
            <button type="button" class="link-chip" data-entity-id="flagship-mansara">Open Dossier</button>
          </div>
          <p class="card-desc prose">${esc(ov.geography.kaluun.summary)}</p>
          <div class="callout lapis" style="margin:4px 0;">
            <div class="callout-title">Critical DM Rule for the Reflection</div>
            <div class="small">${esc(ov.geography.kaluun.dmRule)}</div>
          </div>
          <p class="card-desc">${esc(ov.geography.mansara.summary)} ${esc(ov.geography.mansara.kaluunSplit)}</p>
          <ul class="detail-list small">
            ${ov.geography.mansara.mysteries.map((m) => `<li>${esc(m)}</li>`).join('')}
          </ul>
        </div>

        <div class="card">
          <div class="card-top">
            <div>
              <div class="card-sub">DM Campaign Design</div>
              <h2 class="card-title">Three Layers of Play &amp; City Rules</h2>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div class="callout" style="margin:0;">
              <div class="callout-title">1. The Everyday City — Mirabi, Lusali, Irowa &amp; Rihtan</div>
              <div class="small">Where players build trusted allies, buy mundane gear, hear street rumours, and experience Thaban culture.</div>
            </div>
            <div class="callout" style="margin:0;">
              <div class="callout-title">2. The Influential City — Junta Bazaar &amp; Daloh</div>
              <div class="small">Where fortunes, reputations, magical commissions, merchant dynasties, guilds, and syndicates intersect.</div>
            </div>
            <div class="callout crimson" style="margin:0;">
              <div class="callout-title">3. The Powerful City — Qalea, The Medjaret &amp; The Golden Tomb</div>
              <div class="small">Where statecraft, military power, espionage, Kirva Milami, and the Mansara/Kaluun mysteries converge.</div>
            </div>
          </div>
        </div>
      </div>

      <div class="section-header">
        <h2 class="section-title">The Three Concentric Rings &amp; Beyond</h2>
        <span class="muted small">Click any district pill to inspect its full dossier</span>
      </div>
      <div class="grid-4" style="margin-bottom:22px;">
        ${ov.rings
          .map(
            (r) => `
          <div class="card">
            <div class="card-sub">${esc(r.layer)}</div>
            <h3 class="card-title">${esc(r.name)}</h3>
            <p class="card-desc">${esc(r.role)}</p>
            <div class="badge-row">
              ${r.districts.map((label) => `<span class="badge badge-gold">${esc(label)}</span>`).join('')}
            </div>
          </div>`
          )
          .join('')}
      </div>

      <div class="section-header">
        <h2 class="section-title">Naming &amp; Worldbuilding Conventions</h2>
      </div>
      <div class="card">
        <ul class="detail-list">
          ${ov.conventions.map((item) => `<li>${esc(item)}</li>`).join('')}
        </ul>
      </div>
    `;
  }

  // -------------------------------------------------------------------------
  // View 2: Interactive Semicircular SVG Map of Thaban
  // View 2: Interactive City Atlas of Thaban (All 246 Pins, Roads, Pan & Zoom)
  // -------------------------------------------------------------------------
  const MAP_W = 2400;
  const MAP_H = 1650;
  const MAP_CX = 1200;
  const MAP_CY = 300;

  function polar(r, deg) {
    const rad = (deg * Math.PI) / 180;
    return {
      x: Math.round((MAP_CX + r * Math.cos(rad)) * 10) / 10,
      y: Math.round((MAP_CY + r * Math.sin(rad)) * 10) / 10
    };
  }

  function arcPath(r, degStart, degEnd) {
    const p1 = polar(r, degStart);
    const p2 = polar(r, degEnd);
    const largeArc = Math.abs(degEnd - degStart) > 180 ? 1 : 0;
    const sweep = degEnd > degStart ? 1 : 0;
    return `M ${p1.x},${p1.y} A ${r},${r} 0 ${largeArc},${sweep} ${p2.x},${p2.y}`;
  }

  function sectorPath(rOuter, rInner, degStart, degEnd) {
    const p1 = polar(rOuter, degStart);
    const p2 = polar(rOuter, degEnd);
    const p3 = polar(rInner, degEnd);
    const p4 = polar(rInner, degStart);
    const largeArc = Math.abs(degEnd - degStart) > 180 ? 1 : 0;
    const sweepOuter = degEnd > degStart ? 1 : 0;
    const sweepInner = degEnd > degStart ? 0 : 1;
    return `M ${p1.x},${p1.y} A ${rOuter},${rOuter} 0 ${largeArc},${sweepOuter} ${p2.x},${p2.y} L ${p3.x},${p3.y} A ${rInner},${rInner} 0 ${largeArc},${sweepInner} ${p4.x},${p4.y} Z`;
  }

  const ICON_META = {
    flagship: { glyph: '★', color: '#fbbf24', stroke: '#fffbeb', radius: 13, label: 'Flagship Hubs', group: 'flagships' },
    magic:    { glyph: '✦', color: '#c084fc', stroke: '#f3e8ff', radius: 9.5, label: 'Magic & Alchemy', group: 'magic' },
    dining:   { glyph: '☕', color: '#fb923c', stroke: '#ffedd5', radius: 8.5, label: 'Dining, Tea & Inns', group: 'dining' },
    craft:    { glyph: '⚒', color: '#f87171', stroke: '#fee2e2', radius: 8.5, label: 'Smiths & Artisans', group: 'craft' },
    luxury:   { glyph: '❖', color: '#f472b6', stroke: '#fce7f3', radius: 8.5, label: 'Luxury & Baths', group: 'luxury' },
    market:   { glyph: '⚖', color: '#facc15', stroke: '#fef9c3', radius: 8.5, label: 'Trade, Banks & Inns', group: 'market' },
    estate:   { glyph: '🏛', color: '#60a5fa', stroke: '#dbeafe', radius: 9,   label: 'Estates, Guilds & Gov', group: 'estate' },
    watch:    { glyph: '🛡', color: '#ef4444', stroke: '#fee2e2', radius: 9,   label: 'Watch & Courts', group: 'watch' },
    temple:   { glyph: '☀', color: '#fde047', stroke: '#fefce8', radius: 9,   label: 'Temples, Parks & Schools', group: 'temple' },
    nature:   { glyph: '🌿', color: '#34d399', stroke: '#d1fae5', radius: 9,   label: 'Farms & Waterways', group: 'nature' }
  };

  const CITY_ROADS = [
    // Concentric Ring Boulevards
    {
      id: 'road-tariq-al-kaluun',
      name: 'Tariq Al-Kaluun (The Mirror Walk)',
      tier: 'primary',
      width: 7,
      d: 'M 155,314 L 2245,314',
      labelPt: { x: 760, y: 310 },
      desc: 'Continuous northern stone promenade running parallel to the reflective Kaluun barrier from Mirabi through Qalea to Lusali.'
    },
    {
      id: 'road-crown-circuit',
      name: 'Shari\' Al-Taj (The Crown Circuit)',
      tier: 'primary',
      width: 7,
      d: arcPath(215, 6, 174),
      labelPt: polar(215, 108),
      desc: 'Qalea\'s pale-marble ceremonial ring boulevard encircling the Mansara, linking Alatal, Harba, Sulta, Obelisk Square, and The Golden Tomb.'
    },
    {
      id: 'road-lotus-ring',
      name: 'Tariq Al-Ward (The Lotus Ring)',
      tier: 'primary',
      width: 6.5,
      d: arcPath(395, 6, 174),
      labelPt: polar(395, 126),
      desc: 'Shaded garden avenue curving past Daloh\'s walled estates—Al-Milami, House of Qadiri, Vey Estate, and Khor Residence—lined with artificial water channels.'
    },
    {
      id: 'road-golden-walk',
      name: 'The Golden Walk (Shari\' Al-Dhahab)',
      tier: 'primary',
      width: 7,
      d: arcPath(528, 60, 120),
      labelPt: polar(528, 76),
      desc: 'Junta Bazaar\'s prestigious luxury retail avenue of pale sandstone, shaded arcades, and ornamental fountains.'
    },
    {
      id: 'road-grand-souk-arcade',
      name: 'Tariq Al-Souk (The Grand Bazaar Arcade)',
      tier: 'primary',
      width: 7.5,
      d: arcPath(625, 6, 174),
      labelPt: polar(625, 148),
      desc: 'Main middle-ring thoroughfare crossing Rihtan\'s workshops, The First Oasis courtyard in Junta Bazaar, and Irowa\'s family markets.'
    },
    {
      id: 'road-riverwalk',
      name: 'The Riverwalk (Corniche Al-Hykan)',
      tier: 'secondary',
      width: 5.5,
      d: arcPath(685, 56, 98),
      labelPt: polar(685, 72),
      desc: 'Lantern-lit waterside promenade following Junta Bazaar\'s commercial canals, dining terraces, and bridges down to The Blue Quay.'
    },
    {
      id: 'road-sun-wall-way',
      name: 'Tariq Al-Shams (The Sun Wall Way)',
      tier: 'primary',
      width: 6.5,
      d: arcPath(775, 5, 175),
      labelPt: polar(775, 48),
      desc: 'Fortified inner-perimeter avenue hugging the Sun Wall, connecting watchhouses and The House of the Sun at the Sun Gate.'
    },
    {
      id: 'road-caravan-road',
      name: 'Darb Al-Qafila (The Caravan Road)',
      tier: 'primary',
      width: 7,
      d: arcPath(910, 5, 175),
      labelPt: polar(910, 124),
      desc: 'Wide outer-ring commercial road bearing western desert caravans through Mirabi and agricultural produce wagons through Lusali.'
    },
    {
      id: 'road-kibli-perimeter',
      name: 'Tariq Al-Kibli (Southern Perimeter Road)',
      tier: 'secondary',
      width: 6,
      d: arcPath(1045, 4, 176),
      labelPt: polar(1045, 68),
      desc: 'Outer city wall road overlooking Kibli\'s irrigated palm groves, orchards, and grain fields.'
    },
    // Radial Spokes & Grand Avenues
    {
      id: 'road-processional-ra',
      name: 'The Processional of Ra (Sun Spine)',
      tier: 'primary',
      width: 8.5,
      d: `M ${polar(108, 90).x},${polar(108, 90).y} L ${polar(1150, 90).x},${polar(1150, 90).y}`,
      labelPt: polar(462, 90),
      desc: 'Monumental north-south axis running directly from The Mansara through Obelisk Square, The First Oasis, The Caravan Exchange, and The Sun Gate into Kibli.'
    },
    {
      id: 'road-darb-al-milami',
      name: 'Darb Al-Milami (Tomb & Saffron Way)',
      tier: 'primary',
      width: 6,
      d: `M ${polar(115, 40).x},${polar(115, 40).y} L ${polar(1045, 40).x},${polar(1045, 40).y}`,
      labelPt: polar(580, 40),
      desc: 'Eastern ceremonial radial linking The Golden Tomb and the Al-Milami Estate through Irowa\'s gardens to Lusali\'s Eastern Market Square.'
    },
    {
      id: 'road-tariq-al-hadid',
      name: 'Tariq Al-Hadid (Anvil & Forge Road)',
      tier: 'primary',
      width: 6,
      d: `M ${polar(115, 140).x},${polar(115, 140).y} L ${polar(1045, 140).x},${polar(1045, 140).y}`,
      labelPt: polar(580, 140),
      desc: 'Western industrial avenue running from Qalea\'s military compounds past the Khor Residence, Artisan\'s Row, and Rihtan\'s Artisan\'s Hall out to Mirabi.'
    },
    {
      id: 'road-spice-orchard',
      name: 'Darb Al-Rumman (Spice & Orchard Way)',
      tier: 'secondary',
      width: 5,
      d: `M ${polar(305, 68).x},${polar(305, 68).y} L ${polar(1165, 68).x},${polar(1165, 68).y}`,
      labelPt: polar(845, 68),
      desc: 'East-central trade road linking Daloh\'s House of Pomegranates through the Spice Quarter and The Blue Quay out to Bustan Al-Rumman.'
    },
    {
      id: 'road-sandroad-highway',
      name: 'Tariq Al-Sahara (Sandroad Highway)',
      tier: 'secondary',
      width: 5,
      d: `M ${polar(305, 112).x},${polar(305, 112).y} L ${polar(1165, 112).x},${polar(1165, 112).y}`,
      labelPt: polar(845, 112),
      desc: 'West-central caravan artery connecting Alatal and Vey Estate through the Copper Streets and Caravan Yard into Mirabi\'s Old Caravan Square.'
    },
    {
      id: 'road-hykan-aqueduct',
      name: 'Darb Al-Maa (Hykan Aqueduct Road)',
      tier: 'secondary',
      width: 5,
      d: 'M 260,1545 Q 690,1455 1200,1450 T 2080,1510',
      labelPt: { x: 870, y: 1470 },
      desc: 'Rural causeway skirting the River Hykan irrigation channels between Nakhil, The Hykan Mill, The Golden Harvest Estate, and Al-Khadra.'
    }
  ];

  const MAP_FOCUS_ZONES = [
    { id: 'all', label: 'All Thaban', cx: 1200, cy: 825, scale: 1.0 },
    { id: 'qalea', label: 'Qalea', cx: 1200, cy: 430, scale: 2.8 },
    { id: 'flagship-first-oasis', label: 'First Oasis', cx: 1200, cy: 925, scale: 4.0 },
    { id: 'junta-bazaar', label: 'Junta Bazaar', cx: 1200, cy: 925, scale: 2.2 },
    { id: 'daloh', label: 'Daloh', cx: 1200, cy: 615, scale: 2.0 },
    { id: 'irowa', label: 'Irowa', cx: 1730, cy: 590, scale: 2.2 },
    { id: 'rihtan', label: 'Rihtan', cx: 670, cy: 590, scale: 2.2 },
    { id: 'mirabi', label: 'Mirabi', cx: 530, cy: 880, scale: 1.9 },
    { id: 'lusali', label: 'Lusali', cx: 1870, cy: 880, scale: 1.9 },
    { id: 'kibli', label: 'Kibli Fields', cx: 1200, cy: 1445, scale: 1.8 }
  ];

  function classifyNodeIcon(kind, item) {
    if (kind === 'flagship') return 'flagship';
    if (kind === 'shop') {
      const cat = (item.category || '').toLowerCase();
      const name = (item.name || '').toLowerCase();
      const tier = (item.tier || '').toLowerCase();
      if (
        tier.includes('magic') ||
        cat.includes('enchanter') ||
        cat.includes('alchemy') ||
        cat.includes('artificer') ||
        cat.includes('appraisal') ||
        cat.includes('magical') ||
        name.includes('gilded scarab') ||
        name.includes('sleeping fox') ||
        name.includes('azure flask')
      ) {
        return 'magic';
      }
      if (
        cat.includes('dining') ||
        cat.includes('restaurant') ||
        cat.includes('tea') ||
        cat.includes('coffee') ||
        cat.includes('bakery') ||
        cat.includes('tavern') ||
        cat.includes('grill') ||
        cat.includes('street food') ||
        cat.includes('confectionery') ||
        cat.includes('juice') ||
        cat.includes('eatery')
      ) {
        return 'dining';
      }
      if (
        cat.includes('smith') ||
        cat.includes('pottery') ||
        cat.includes('ceramics') ||
        cat.includes('leather') ||
        cat.includes('metalwork') ||
        cat.includes('carpentry') ||
        cat.includes('weaving') ||
        cat.includes('woven') ||
        cat.includes('clockwork') ||
        cat.includes('boatbuilder') ||
        cat.includes('footwear') ||
        cat.includes('palm fibre')
      ) {
        return 'craft';
      }
      if (
        cat.includes('goldsmith') ||
        cat.includes('jewell') ||
        cat.includes('fashion') ||
        cat.includes('tailor') ||
        cat.includes('clothing') ||
        cat.includes('perfum') ||
        cat.includes('barber') ||
        cat.includes('bathhouse') ||
        cat.includes('glassware') ||
        cat.includes('art') ||
        cat.includes('florist') ||
        cat.includes('nursery') ||
        cat.includes('furniture & design')
      ) {
        return 'luxury';
      }
      if (
        cat.includes('estate') ||
        cat.includes('plantation') ||
        cat.includes('mill') ||
        cat.includes('herb farm') ||
        cat.includes('horse breeding')
      ) {
        return 'nature';
      }
      return 'market';
    }

    // Places
    const type = (item.type || '').toLowerCase();
    const cat = (item.category || '').toLowerCase();
    if (
      type.includes('watch') ||
      cat.includes('watch') ||
      cat.includes('military justice') ||
      cat.includes('standards') ||
      cat.includes('gate')
    ) {
      return 'watch';
    }
    if (
      type.includes('waterway') ||
      type.includes('settlement') ||
      cat.includes('water') ||
      cat.includes('irrigation') ||
      cat.includes('hydrology')
    ) {
      return 'nature';
    }
    if (
      type.includes('religious') ||
      type.includes('point of interest') ||
      cat.includes('education') ||
      cat.includes('academy') ||
      cat.includes('college') ||
      cat.includes('archive') ||
      cat.includes('park') ||
      cat.includes('plaza') ||
      cat.includes('monument') ||
      cat.includes('observatory') ||
      cat.includes('culture')
    ) {
      return 'temple';
    }
    return 'estate';
  }

  let CACHED_ATLAS = null;

  function buildMapAtlasData() {
    if (CACHED_ATLAS) return CACHED_ATLAS;

    const nodes = [];
    const placedCoords = new Map();

    const addNode = (id, kind, item, x, y, labelTier, streetHint) => {
      const iconKey = classifyNodeIcon(kind, item);
      const node = {
        id,
        kind,
        item,
        name: item.name,
        districtId: item.districtId,
        subArea: item.subArea || item.type || districtName(item.districtId),
        categoryLabel: item.category || item.badge || item.type || kind,
        ownerLabel: item.ownerName || (item.ownerNpcId && NPC_MAP.get(item.ownerNpcId)?.name) || '',
        tierLabel: item.tier || item.badge || item.type || '',
        streetHint: streetHint || '',
        iconKey,
        meta: ICON_META[iconKey],
        labelTier, // 'primary' | 'mid' | 'detail'
        x,
        y
      };
      placedCoords.set(id, node);
      nodes.push(node);
    };

    // Helper to spread an array across multi-row polar arcs cleanly
    const placeInPolarRows = (items, kind, rows, labelTierFn, streetFn) => {
      let idx = 0;
      const total = items.length;
      if (total === 0) return;
      const counts = rows.map((_, rIdx) => Math.floor(total / rows.length) + (rIdx < total % rows.length ? 1 : 0));
      rows.forEach((row, rIdx) => {
        const cnt = counts[rIdx];
        for (let i = 0; i < cnt; i++) {
          const item = items[idx++];
          const frac = cnt === 1 ? 0.5 : i / (cnt - 1);
          const deg = row.degStart + frac * (row.degEnd - row.degStart);
          const pt = polar(row.r, deg);
          addNode(item.id, kind, item, pt.x, pt.y, labelTierFn(item), streetFn(item));
        }
      });
    };

    // 1. Flagships (6)
    const flagshipSpecs = {
      'flagship-mansara': { x: 1200, y: 356, street: 'The Mansara Apex · Kaluun Axis' },
      'flagship-alatal': { ...polar(195, 146), street: 'Shari\' Al-Taj (West Qalea)' },
      'flagship-harba': { ...polar(235, 120), street: 'Shari\' Al-Taj / Tariq Al-Hadid' },
      'flagship-sulta': { ...polar(235, 60), street: 'Shari\' Al-Taj (East Qalea)' },
      'flagship-golden-tomb': { ...polar(195, 30), street: 'Darb Al-Milami (Eastern Approach)' },
      'flagship-first-oasis': { x: 1200, y: 925, street: 'Tariq Al-Souk & Processional of Ra' }
    };
    CODEX.flagships.forEach((f) => {
      const spec = flagshipSpecs[f.id] || { x: 1200, y: 400, street: 'Qalea' };
      addNode(f.id, 'flagship', f, spec.x, spec.y, 'primary', spec.street);
    });

    // 2. First Oasis Shops (14) — Circular colonnade around (1200, 925)
    const oasisHub = SHOP_MAP.get('shop-first-oasis-hub');
    if (oasisHub) addNode(oasisHub.id, 'shop', oasisHub, 1200, 962, 'mid', 'The First Oasis Courtyard');

    const oasisMagicIds = ['shop-astral-loom', 'shop-dar-al-mizan', 'shop-gilded-scarab', 'shop-whispering-flask', 'shop-brass-horizon'];
    oasisMagicIds.forEach((id, i) => {
      const s = SHOP_MAP.get(id);
      if (!s) return;
      const angle = (-90 + i * 72) * (Math.PI / 180);
      addNode(s.id, 'shop', s, 1200 + 54 * Math.cos(angle), 925 + 54 * Math.sin(angle), 'mid', 'First Oasis Inner Arcade');
    });

    const oasisArcadeIds = ['shop-saffron-sand', 'shop-blue-thread', 'shop-golden-quill', 'shop-al-burhan', 'shop-silver-vessel', 'shop-travelling-compass', 'shop-garden-apothecary', 'shop-little-falcon'];
    oasisArcadeIds.forEach((id, i) => {
      const s = SHOP_MAP.get(id);
      if (!s) return;
      const angle = (-68 + i * 45) * (Math.PI / 180);
      addNode(s.id, 'shop', s, 1200 + 92 * Math.cos(angle), 925 + 92 * Math.sin(angle), 'detail', 'First Oasis Outer Arcade');
    });

    // 3. Junta Bazaar Other Shops (36)
    const goldenWalkShops = CODEX.shops.filter((s) => s.districtId === 'junta-bazaar' && s.subArea === 'The Golden Walk');
    [110, 99, 81, 70].forEach((deg, i) => {
      if (goldenWalkShops[i]) {
        const pt = polar(528, deg);
        addNode(goldenWalkShops[i].id, 'shop', goldenWalkShops[i], pt.x, pt.y, 'mid', 'The Golden Walk');
      }
    });

    const artisanShops = CODEX.shops.filter((s) => s.districtId === 'junta-bazaar' && s.subArea === 'The Artisan\'s Row');
    placeInPolarRows(
      artisanShops,
      'shop',
      [{ r: 582, degStart: 105, degEnd: 120 }, { r: 642, degStart: 106, degEnd: 120 }],
      () => 'detail',
      () => 'The Artisan\'s Row / Tariq Al-Hadid'
    );

    const spiceShops = CODEX.shops.filter((s) => s.districtId === 'junta-bazaar' && s.subArea === 'The Spice Quarter');
    placeInPolarRows(
      spiceShops,
      'shop',
      [{ r: 582, degStart: 60, degEnd: 75 }, { r: 642, degStart: 60, degEnd: 74 }],
      () => 'detail',
      () => 'The Spice Quarter / Darb Al-Rumman'
    );

    const riverwalkShops = CODEX.shops.filter((s) => s.districtId === 'junta-bazaar' && s.subArea === 'The Riverwalk');
    placeInPolarRows(
      riverwalkShops,
      'shop',
      [{ r: 685, degStart: 59, degEnd: 85 }],
      () => 'detail',
      () => 'The Riverwalk Promenade'
    );

    const caravanShops = CODEX.shops.filter((s) => s.districtId === 'junta-bazaar' && s.subArea === 'The Caravan Exchange');
    placeInPolarRows(
      caravanShops,
      'shop',
      [{ r: 738, degStart: 78, degEnd: 102 }],
      () => 'mid',
      () => 'The Caravan Exchange'
    );

    const everydayBazaarShops = CODEX.shops.filter((s) => s.districtId === 'junta-bazaar' && !placedCoords.has(s.id));
    placeInPolarRows(
      everydayBazaarShops,
      'shop',
      [
        { r: 685, degStart: 103, degEnd: 121 },
        { r: 742, degStart: 104, degEnd: 121 },
        { r: 742, degStart: 59, degEnd: 74 }
      ],
      () => 'detail',
      (s) => s.subArea
    );

    // 4. Qalea Shops (11) & Places (21)
    const qaleaShopTomb = SHOP_MAP.get('shop-golden-tomb');
    if (qaleaShopTomb) {
      const pt = polar(218, 25);
      addNode(qaleaShopTomb.id, 'shop', qaleaShopTomb, pt.x, pt.y, 'mid', 'Darb Al-Milami');
    }
    const qaleaShops = CODEX.shops.filter((s) => s.districtId === 'qalea' && !placedCoords.has(s.id));
    placeInPolarRows(
      qaleaShops,
      'shop',
      [
        { r: 162, degStart: 12, degEnd: 78 },
        { r: 162, degStart: 102, degEnd: 168 }
      ],
      () => 'detail',
      () => 'Qalea Inner Avenues'
    );

    const houseSun = PLACE_MAP.get('watch-house-of-the-sun');
    if (houseSun) {
      const pt = polar(756, 95);
      addNode(houseSun.id, 'place', houseSun, pt.x, pt.y, 'mid', 'Sun Gate Watch Plaza');
    }
    const qaleaPlaces = CODEX.places.filter((p) => p.districtId === 'qalea' && !placedCoords.has(p.id));
    placeInPolarRows(
      qaleaPlaces,
      'place',
      [
        { r: 266, degStart: 10, degEnd: 82 },
        { r: 266, degStart: 98, degEnd: 170 },
        { r: 222, degStart: 72, degEnd: 108 }
      ],
      (p) => (p.type === 'Point of Interest' || p.type === 'Religious Institution' ? 'mid' : 'detail'),
      () => 'Shari\' Al-Taj (Qalea)'
    );

    // 5. Daloh Great Estates (4), Major Shops (6), Everyday Shops (10)
    const estatePos = {
      'estate-al-milami': { ...polar(395, 42), street: 'Darb Al-Milami & Lotus Ring' },
      'estate-house-qadiri': { ...polar(395, 76), street: 'Tariq Al-Ward (The Lotus Ring)' },
      'estate-vey': { ...polar(395, 112), street: 'Tariq Al-Sahara & Lotus Ring' },
      'estate-khor': { ...polar(395, 138), street: 'Tariq Al-Hadid & Lotus Ring' }
    };
    CODEX.places.filter((p) => p.districtId === 'daloh').forEach((p) => {
      const pos = estatePos[p.id] || polar(395, 90);
      addNode(p.id, 'place', p, pos.x, pos.y, 'mid', pos.street || 'The Lotus Ring');
    });
    const dalohMajor = CODEX.shops.filter((s) => s.districtId === 'daloh' && !s.tier.startsWith('Luxury') && !s.tier.startsWith('Upscale') ? false : s.districtId === 'daloh').slice(0, 6);
    placeInPolarRows(
      dalohMajor,
      'shop',
      [{ r: 342, degStart: 14, degEnd: 82 }, { r: 342, degStart: 98, degEnd: 166 }],
      () => 'mid',
      () => 'Daloh Upper Lanes'
    );
    const dalohEveryday = CODEX.shops.filter((s) => s.districtId === 'daloh' && !placedCoords.has(s.id));
    placeInPolarRows(
      dalohEveryday,
      'shop',
      [{ r: 446, degStart: 12, degEnd: 83 }, { r: 446, degStart: 97, degEnd: 168 }],
      () => 'detail',
      () => 'Daloh Garden Lanes'
    );

    // 6. Junta Bazaar Places (Guild HQs, Sun Gate, Facilities, Services)
    const specialBazaarPlaces = {
      'landmark-sun-gate': { ...polar(775, 90), tier: 'primary', street: 'The Sun Wall & Processional of Ra' },
      'fac-blue-quay': { ...polar(706, 65), tier: 'mid', street: 'The Riverwalk & Merchant\'s Reach' },
      'hq-hall-of-binding': { ...polar(552, 90), tier: 'mid', street: 'Processional of Ra (North of First Oasis)' },
      'hq-forgehall': { ...polar(612, 118), tier: 'mid', street: 'The Artisan\'s Row' },
      'hq-hall-of-scales': { ...polar(712, 86), tier: 'mid', street: 'The Caravan Exchange' },
      'hq-house-of-routes': { ...polar(712, 95), tier: 'mid', street: 'The Caravan Exchange' }
    };
    Object.entries(specialBazaarPlaces).forEach(([id, sp]) => {
      const p = PLACE_MAP.get(id);
      if (p) addNode(p.id, 'place', p, sp.x, sp.y, sp.tier, sp.street);
    });
    const remBazaarPlaces = CODEX.places.filter((p) => p.districtId === 'junta-bazaar' && !placedCoords.has(p.id));
    placeInPolarRows(
      remBazaarPlaces,
      'place',
      [
        { r: 500, degStart: 62, degEnd: 85 },
        { r: 500, degStart: 95, degEnd: 118 },
        { r: 758, degStart: 60, degEnd: 76 },
        { r: 758, degStart: 103, degEnd: 119 }
      ],
      () => 'detail',
      () => 'Junta Bazaar Civic Blocks'
    );

    // 7. Irowa (10 shops + 14 places)
    placeInPolarRows(
      CODEX.shops.filter((s) => s.districtId === 'irowa'),
      'shop',
      [{ r: 530, degStart: 8, degEnd: 52 }, { r: 600, degStart: 9, degEnd: 51 }],
      () => 'detail',
      () => 'Irowa Market Lanes'
    );
    placeInPolarRows(
      CODEX.places.filter((p) => p.districtId === 'irowa'),
      'place',
      [{ r: 668, degStart: 8, degEnd: 52 }, { r: 736, degStart: 9, degEnd: 51 }],
      (p) => (p.type === 'Point of Interest' ? 'mid' : 'detail'),
      () => 'Irowa Neighbourhoods'
    );

    // 8. Rihtan (10 shops + 13 places)
    placeInPolarRows(
      CODEX.shops.filter((s) => s.districtId === 'rihtan'),
      'shop',
      [{ r: 530, degStart: 128, degEnd: 172 }, { r: 600, degStart: 129, degEnd: 171 }],
      () => 'detail',
      () => 'Rihtan Artisan Lanes'
    );
    placeInPolarRows(
      CODEX.places.filter((p) => p.districtId === 'rihtan'),
      'place',
      [{ r: 668, degStart: 128, degEnd: 172 }, { r: 736, degStart: 129, degEnd: 171 }],
      (p) => (p.id === 'svc-artisans-hall' || p.type === 'Point of Interest' ? 'mid' : 'detail'),
      () => 'Rihtan Civic & Guild Blocks'
    );

    // 9. Mirabi (10 shops + 15 places)
    placeInPolarRows(
      CODEX.shops.filter((s) => s.districtId === 'mirabi'),
      'shop',
      [{ r: 832, degStart: 96, degEnd: 171 }],
      () => 'detail',
      () => 'Darb Al-Qafila (Mirabi)'
    );
    placeInPolarRows(
      CODEX.places.filter((p) => p.districtId === 'mirabi'),
      'place',
      [{ r: 912, degStart: 95, degEnd: 172 }, { r: 992, degStart: 96, degEnd: 171 }],
      (p) => (p.id === 'svc-labour-exchange' || p.type === 'Point of Interest' ? 'mid' : 'detail'),
      () => 'Mirabi Outer Quarter'
    );

    // 10. Lusali (10 shops + 15 places)
    placeInPolarRows(
      CODEX.shops.filter((s) => s.districtId === 'lusali'),
      'shop',
      [{ r: 832, degStart: 9, degEnd: 84 }],
      () => 'detail',
      () => 'Darb Al-Qafila (Lusali)'
    );
    placeInPolarRows(
      CODEX.places.filter((p) => p.districtId === 'lusali'),
      'place',
      [{ r: 912, degStart: 8, degEnd: 85 }, { r: 992, degStart: 9, degEnd: 84 }],
      (p) => (p.id === 'svc-agricultural-exchange' || p.type === 'Point of Interest' ? 'mid' : 'detail'),
      () => 'Lusali Outer Quarter'
    );

    // 11. Kibli Farms (5) & Places (14: 4 Settlements, 5 Gov Facilities, 5 Waterways)
    const kibliCoords = {
      'farm-dar-al-tamar':      { x: 520, y: 1410, tier: 'mid', street: 'Western Palm Groves' },
      'set-nakhil':             { x: 400, y: 1465, tier: 'mid', street: 'Western Palm Groves' },
      'farm-hykan-mill':        { x: 740, y: 1480, tier: 'mid', street: 'River Hykan SW Fork' },
      'set-qamh-fields':        { x: 640, y: 1555, tier: 'mid', street: 'Hykan Grain Fields' },
      'gov-river-survey-station':{ x: 875, y: 1430, tier: 'detail', street: 'River Hykan Main Trunk' },
      'gov-kibli-water-authority':{ x: 1020, y: 1415, tier: 'mid', street: 'The King\'s Channel' },
      'gov-southern-watch-post':{ x: 1135, y: 1390, tier: 'detail', street: 'Processional Southern Approach' },
      'gov-southern-granary':   { x: 1270, y: 1390, tier: 'detail', street: 'Processional Southern Approach' },
      'gov-agricultural-registry':{ x: 1385, y: 1415, tier: 'detail', street: 'Darb Al-Maa' },
      'farm-golden-harvest':    { x: 1190, y: 1515, tier: 'mid', street: 'Hykan Central Fields' },
      'farm-white-mare':        { x: 1000, y: 1565, tier: 'mid', street: 'Outer Pastures' },
      'set-bustan-al-rumman':   { x: 1560, y: 1455, tier: 'mid', street: 'Southern Orchards' },
      'set-al-khadra':          { x: 1790, y: 1445, tier: 'mid', street: 'The Green Lands' },
      'farm-reed-and-root':     { x: 1930, y: 1505, tier: 'mid', street: 'Al-Khadra / Reed Gardens' },
      'water-nahr-al-zayt':     { x: 560, y: 1365, tier: 'mid', street: 'Western Irrigation Canal' },
      'water-nahr-al-ward':     { x: 930, y: 1350, tier: 'mid', street: 'Orchard & Garden Canal' },
      'water-kings-channel':    { x: 1200, y: 1465, tier: 'mid', street: 'Principal Southern Watercourse' },
      'water-nahr-al-safa':     { x: 1680, y: 1375, tier: 'mid', street: 'Eastern Agricultural Canal' },
      'water-merchants-reach':  { x: 1470, y: 1345, tier: 'mid', street: 'Commercial Barge Channel' }
    };
    [...CODEX.shops.filter((s) => s.districtId === 'kibli'), ...CODEX.places.filter((p) => p.districtId === 'kibli')].forEach((entry) => {
      const kind = SHOP_MAP.has(entry.id) ? 'shop' : 'place';
      const c = kibliCoords[entry.id] || { x: 1200, y: 1500, tier: 'detail', street: 'Kibli Fields' };
      addNode(entry.id, kind, entry, c.x, c.y, c.tier, c.street);
    });

    // 12. Anti-collision relaxation pass (keeps every single icon cleanly clickable)
    const minDist = 27;
    for (let iter = 0; iter < 18; iter++) {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist < minDist) {
            const angle = dist > 0.01 ? Math.atan2(dy, dx) : (i * 0.7);
            const push = (minDist - dist) * 0.52;
            const moveA = a.kind === 'flagship' ? 0.1 : 1;
            const moveB = b.kind === 'flagship' ? 0.1 : 1;
            a.x -= Math.cos(angle) * push * moveA;
            a.y -= Math.sin(angle) * push * moveA;
            b.x += Math.cos(angle) * push * moveB;
            b.y += Math.sin(angle) * push * moveB;
            a.y = Math.max(318, Math.min(1605, a.y));
            b.y = Math.max(318, Math.min(1605, b.y));
          }
        }
      }
    }

    CACHED_ATLAS = { nodes, nodeById: placedCoords };
    return CACHED_ATLAS;
  }

  function renderMapView(container) {
    const selectedDist = DISTRICT_MAP.get(state.mapSelectedId) || FLAGSHIP_MAP.get(state.mapSelectedId);
    const mirrorOpacity = state.mapMirrorKaluun ? '0.32' : '0.06';
    const mv = state.mapView;
    const atlas = buildMapAtlasData();
    const selectedEntity = lookupEntity(state.mapSelectedId);
    const selectedData = selectedEntity ? selectedEntity.data : DISTRICT_MAP.get('qalea');
    const mirrorOpacity = state.mapMirrorKaluun ? '0.34' : '0.05';

    const query = mv.searchQuery.trim().toLowerCase();
    const visibleNodes = atlas.nodes.filter((n) => {
      if (mv.filterGroup === 'all') return true;
      if (mv.filterGroup === 'shops_all') return n.kind === 'shop';
      if (mv.filterGroup === 'places_all') return n.kind === 'place';
      return n.meta.group === mv.filterGroup;
    });

    const zoomClass = mv.scale >= 2.6 ? 'zoom-high' : mv.scale >= 1.55 ? 'zoom-mid' : 'zoom-low';
    const labelForceClass = mv.alwaysShowLabels ? 'force-all-labels' : '';

    container.innerHTML = `
      <div class="section-header">
      <div class="section-header" style="margin-bottom:10px;">
        <div>
          <h1 class="section-title">Interactive Atlas of Thaban</h1>
          <div class="muted small">180° southern semicircle below the Kaluun · Click any ring, district, or landmark pin</div>
          <h1 class="section-title">Interactive City Atlas of Thaban</h1>
          <div class="muted small">All ${atlas.nodes.length} mapped locations (${CODEX.flagships.length} flagships · ${CODEX.shops.length} shops · ${CODEX.places.length} places) &amp; ${CITY_ROADS.length} named avenues · Scroll to zoom, drag to pan, hover for details, click to open</div>
        </div>
        <div class="badge-row">
          <button type="button" class="action-pill" id="toggleKaluunMirrorBtn">
            ◈ Kaluun Reflection: <strong>${state.mapMirrorKaluun ? 'Visible' : 'Dimmed'}</strong>
            ◈ Kaluun Mirror: <strong>${state.mapMirrorKaluun ? 'On' : 'Dim'}</strong>
          </button>
          <button type="button" class="action-pill" id="toggleMapFullscreenBtn">
            ${mv.fullscreen ? '◧ Show Side Inspector' : '⛶ Full-Width Atlas'}
          </button>
        </div>
      </div>

      <div class="map-layout">
      <div class="map-layout ${mv.fullscreen ? 'map-fullscreen' : ''}" id="mapLayout">
        <div class="map-frame">
          <div class="map-controls">
            <div class="badge-row">
              <span class="badge badge-lapis">North Horizon: The Kaluun</span>
              <span class="badge badge-gold">Concentric Rings: Qalea → Daloh → Bazaar/Irowa/Rihtan → Mirabi/Lusali</span>
              <span class="badge badge-turquoise">SW Entry: River Hykan</span>
          <div class="map-toolbar">
            <div class="map-toolbar-row">
              <div class="map-quick-jump">
                ${MAP_FOCUS_ZONES.map(
                  (z) => `
                  <button type="button" class="map-jump-btn ${mv.focusZone === z.id ? 'active' : ''}" data-focus-zone="${esc(z.id)}">
                    ${esc(z.label)}
                  </button>`
                ).join('')}
              </div>
            </div>

            <div class="map-filter-strip">
              <select id="mapFilterGroupSel" aria-label="Filter map pins">
                <option value="all" ${mv.filterGroup === 'all' ? 'selected' : ''}>All Locations (${atlas.nodes.length})</option>
                <option value="flagships" ${mv.filterGroup === 'flagships' ? 'selected' : ''}>★ Flagships (6)</option>
                <option value="shops_all" ${mv.filterGroup === 'shops_all' ? 'selected' : ''}>All Shops &amp; Farms (${CODEX.shops.length})</option>
                <option value="places_all" ${mv.filterGroup === 'places_all' ? 'selected' : ''}>All Places &amp; Services (${CODEX.places.length})</option>
                <option value="magic" ${mv.filterGroup === 'magic' ? 'selected' : ''}>✦ Magic &amp; Alchemy</option>
                <option value="dining" ${mv.filterGroup === 'dining' ? 'selected' : ''}>☕ Dining, Tea &amp; Bakeries</option>
                <option value="craft" ${mv.filterGroup === 'craft' ? 'selected' : ''}>⚒ Smiths &amp; Artisans</option>
                <option value="luxury" ${mv.filterGroup === 'luxury' ? 'selected' : ''}>❖ Luxury, Fashion &amp; Baths</option>
                <option value="market" ${mv.filterGroup === 'market' ? 'selected' : ''}>⚖ Markets, Banks &amp; Inns</option>
                <option value="estate" ${mv.filterGroup === 'estate' ? 'selected' : ''}>🏛 Estates, Guilds &amp; Gov</option>
                <option value="watch" ${mv.filterGroup === 'watch' ? 'selected' : ''}>🛡 Watchhouses &amp; Courts</option>
                <option value="temple" ${mv.filterGroup === 'temple' ? 'selected' : ''}>☀ Temples, Parks &amp; Schools</option>
                <option value="nature" ${mv.filterGroup === 'nature' ? 'selected' : ''}>🌿 Farms &amp; Waterways</option>
              </select>

              <input type="search" id="mapHighlightInput" value="${esc(mv.searchQuery)}" placeholder="Highlight on map (shop, NPC, item)..." style="flex:1;min-width:175px;" />

              <label class="map-check"><input type="checkbox" id="chkShowRoads" ${mv.showRoads ? 'checked' : ''} /> Roads</label>
              <label class="map-check"><input type="checkbox" id="chkAllLabels" ${mv.alwaysShowLabels ? 'checked' : ''} /> All Labels</label>
              <label class="map-check"><input type="checkbox" id="chkClickModal" ${mv.clickOpensModal ? 'checked' : ''} /> Click Opens Dossier</label>
            </div>
          </div>

          <svg viewBox="0 0 900 580" class="thaban-svg" role="img" aria-label="Interactive Map of Thaban">
            <defs>
              <radialGradient id="desertBg" cx="50%" cy="22%" r="75%">
                <stop offset="0%" stop-color="#221c15"/>
                <stop offset="65%" stop-color="#171410"/>
                <stop offset="100%" stop-color="#0e0d0b"/>
              </radialGradient>
              <linearGradient id="kaluunGlow" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#38b2ac" stop-opacity="0.1"/>
                <stop offset="50%" stop-color="#7dd3fc" stop-opacity="0.95"/>
                <stop offset="100%" stop-color="#38b2ac" stop-opacity="0.1"/>
              </linearGradient>
              <linearGradient id="kaluunSky" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="#090d14"/>
                <stop offset="100%" stop-color="#112233"/>
              </linearGradient>
            </defs>
          <div class="map-viewport ${zoomClass} ${labelForceClass}" id="mapViewport">
            <div class="map-zoom-controls">
              <button type="button" class="map-zoom-btn" id="mapZoomInBtn" title="Zoom In">+</button>
              <span class="map-zoom-readout" id="mapZoomReadout">${mv.scale.toFixed(1)}x</span>
              <button type="button" class="map-zoom-btn" id="mapZoomOutBtn" title="Zoom Out">−</button>
              <button type="button" class="map-zoom-btn" id="mapZoomResetBtn" title="Reset Map View">Reset</button>
            </div>

            <!-- Background -->
            <rect width="900" height="580" fill="url(#desertBg)"/>
            <rect x="0" y="0" width="900" height="125" fill="url(#kaluunSky)"/>
            <div class="map-hover-tooltip hidden" id="mapHoverTooltip"></div>

            <!-- Mirrored Kaluun Reflection above Horizon (y=125) -->
            <g opacity="${mirrorOpacity}" pointer-events="none">
              <path d="M 110,125 A 340,340 0 0,1 790,125 Z" fill="none" stroke="#60a5fa" stroke-width="1.5" stroke-dasharray="4 4"/>
              <path d="M 190,125 A 260,260 0 0,1 710,125 Z" fill="none" stroke="#60a5fa" stroke-width="1.2" stroke-dasharray="3 4"/>
              <path d="M 290,125 A 160,160 0 0,1 610,125 Z" fill="none" stroke="#60a5fa" stroke-width="1.2"/>
              <polygon points="450,55 505,125 395,125" fill="#93c5fd" opacity="0.28"/>
              <text x="450" y="34" text-anchor="middle" fill="#7dd3fc" font-family="Cinzel, serif" font-size="13" letter-spacing="3">ALTERED MIRRORED THABAN (BEYOND THE KALUUN)</text>
            </g>
            <svg viewBox="0 0 ${MAP_W} ${MAP_H}" class="thaban-svg" id="thabanMapSvg" role="img" aria-label="Interactive City Atlas of Thaban">
              <defs>
                <radialGradient id="desertGround" cx="50%" cy="22%" r="80%">
                  <stop offset="0%" stop-color="#231c14"/>
                  <stop offset="60%" stop-color="#15120e"/>
                  <stop offset="100%" stop-color="#0b0a09"/>
                </radialGradient>
                <linearGradient id="kaluunSkyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stop-color="#06090f"/>
                  <stop offset="100%" stop-color="#10253a"/>
                </linearGradient>
                <linearGradient id="kaluunLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="#2dd4bf" stop-opacity="0.15"/>
                  <stop offset="50%" stop-color="#7dd3fc" stop-opacity="0.98"/>
                  <stop offset="100%" stop-color="#2dd4bf" stop-opacity="0.15"/>
                </linearGradient>
                <pattern id="cityBlocksPattern" width="38" height="38" patternUnits="userSpaceOnUse">
                  <rect x="2" y="2" width="15" height="14" rx="2" fill="rgba(255,235,195,0.045)" stroke="rgba(212,162,67,0.06)" stroke-width="0.8"/>
                  <rect x="20" y="3" width="15" height="12" rx="2" fill="rgba(255,235,195,0.035)" stroke="rgba(212,162,67,0.05)" stroke-width="0.8"/>
                  <rect x="3" y="20" width="18" height="15" rx="2" fill="rgba(255,235,195,0.04)" stroke="rgba(212,162,67,0.06)" stroke-width="0.8"/>
                  <rect x="24" y="19" width="12" height="16" rx="2" fill="rgba(255,235,195,0.035)" stroke="rgba(212,162,67,0.05)" stroke-width="0.8"/>
                </pattern>
              </defs>

            <!-- Kibli Agricultural Belt (Southern Perimeter) -->
            <g class="map-zone" data-map-pick="kibli">
              <path d="M 60,125 L 840,125 L 885,565 L 15,565 Z" fill="#182a1e" opacity="0.52"/>
              <text x="450" y="544" text-anchor="middle" fill="#6ee7b7" font-family="Cinzel, serif" font-size="15" font-weight="700" letter-spacing="2">KIBLI — FERTILE AGRICULTURAL FIELDS</text>
              <text x="200" y="516" text-anchor="middle" fill="#86efac" font-size="11">Qamh Fields · Nakhil (Palms)</text>
              <text x="700" y="516" text-anchor="middle" fill="#86efac" font-size="11">Bustan Al-Rumman · Al-Khadra</text>
            </g>
              <g id="mapCameraGroup" transform="translate(${mv.tx}, ${mv.ty}) scale(${mv.scale})">
                <!-- Base Desert & Kaluun Sky -->
                <rect x="-400" y="-400" width="${MAP_W + 800}" height="${MAP_H + 800}" fill="url(#desertGround)"/>
                <rect x="-400" y="-400" width="${MAP_W + 800}" height="700" fill="url(#kaluunSkyGrad)"/>

            <!-- River Hykan & Channels entering from SW -->
            <path d="M 35,555 Q 150,490 250,460 T 450,400 T 680,455 T 845,515" fill="none" stroke="#2563eb" stroke-width="9" opacity="0.72"/>
            <path d="M 190,480 Q 260,360 360,260 T 450,180" fill="none" stroke="#38bdf8" stroke-width="4" opacity="0.58"/>
            <path d="M 450,400 L 450,240" fill="none" stroke="#38bdf8" stroke-width="3.5" opacity="0.55"/>
            <path d="M 520,405 Q 580,340 620,250" fill="none" stroke="#38bdf8" stroke-width="3" opacity="0.5"/>
            <text x="95" y="535" fill="#60a5fa" font-size="11" font-weight="700">River Hykan ↗</text>
                <!-- Mirrored Kaluun Reflection (North of y=300) -->
                <g opacity="${mirrorOpacity}" pointer-events="none">
                  <path d="${sectorPath(1045, 780, 180, 360)}" fill="none" stroke="#60a5fa" stroke-width="2" stroke-dasharray="10 8"/>
                  <path d="${sectorPath(775, 480, 180, 360)}" fill="none" stroke="#60a5fa" stroke-width="1.8" stroke-dasharray="8 8"/>
                  <path d="${sectorPath(475, 305, 180, 360)}" fill="none" stroke="#60a5fa" stroke-width="1.5"/>
                  <path d="${sectorPath(305, 0, 180, 360)}" fill="rgba(56,189,248,0.08)" stroke="#7dd3fc" stroke-width="1.5"/>
                  <polygon points="1200,190 1300,300 1100,300" fill="#93c5fd" opacity="0.28"/>
                  <line x1="1200" y1="300" x2="1200" y2="25" stroke="#60a5fa" stroke-width="2.5" stroke-dasharray="6 6"/>
                  <text x="1200" y="95" text-anchor="middle" fill="#93c5fd" font-family="Cinzel, serif" font-size="28" letter-spacing="7">INWARDLY MIRRORED THABAN (THE KALUUN REFLECTION)</text>
                </g>

            <!-- OUTER RING (R = 340, center 450,125): Mirabi (West 90°) & Lusali (East 90°) -->
            <!-- Mirabi: left 90 degrees (from angle 180° left to 90° bottom -> x:110..450) -->
            <path class="map-zone" data-map-pick="mirabi"
              d="M 110,125 A 340,340 0 0,0 450,465 L 450,385 A 260,260 0 0,1 190,125 Z"
              fill="#6b4423" fill-opacity="0.78" stroke="#d4a243" stroke-width="1.5"/>
            <text x="235" y="335" text-anchor="middle" fill="#fde68a" font-family="Cinzel, serif" font-size="15" font-weight="700" pointer-events="none">MIRABI</text>
            <text x="235" y="352" text-anchor="middle" fill="#e5d3b3" font-size="10.5" pointer-events="none">Western Outer City</text>
                <!-- Kibli Agricultural Belt -->
                <g class="map-zone" data-map-pick="kibli">
                  <path d="M 100,300 L 2300,300 L 2360,1625 L 40,1625 Z" fill="#132318" opacity="0.72"/>
                  <rect x="260" y="1325" width="420" height="190" rx="28" fill="#1b3a26" opacity="0.45" stroke="#34d399" stroke-opacity="0.25"/>
                  <rect x="740" y="1370" width="760" height="215" rx="28" fill="#1d3d28" opacity="0.45" stroke="#34d399" stroke-opacity="0.25"/>
                  <rect x="1520" y="1335" width="560" height="225" rx="28" fill="#193927" opacity="0.45" stroke="#34d399" stroke-opacity="0.25"/>
                </g>

            <!-- Lusali: right 90 degrees -->
            <path class="map-zone" data-map-pick="lusali"
              d="M 450,465 A 340,340 0 0,0 790,125 L 710,125 A 260,260 0 0,1 450,385 Z"
              fill="#5c4d21" fill-opacity="0.78" stroke="#d4a243" stroke-width="1.5"/>
            <text x="665" y="335" text-anchor="middle" fill="#fde68a" font-family="Cinzel, serif" font-size="15" font-weight="700" pointer-events="none">LUSALI</text>
            <text x="665" y="352" text-anchor="middle" fill="#e5d3b3" font-size="10.5" pointer-events="none">Eastern Outer City</text>
                <!-- OUTER RING: Mirabi (West 91..178) & Lusali (East 2..89) -->
                <g class="map-zone" data-map-pick="mirabi">
                  <path d="${sectorPath(1045, 775, 90.2, 178)}" fill="#57371d" fill-opacity="0.78" stroke="#d4a243" stroke-width="2.5"/>
                  <path d="${sectorPath(1045, 775, 90.2, 178)}" fill="url(#cityBlocksPattern)" opacity="0.85"/>
                </g>
                <g class="map-zone" data-map-pick="lusali">
                  <path d="${sectorPath(1045, 775, 2, 89.8)}" fill="#4d401c" fill-opacity="0.78" stroke="#d4a243" stroke-width="2.5"/>
                  <path d="${sectorPath(1045, 775, 2, 89.8)}" fill="url(#cityBlocksPattern)" opacity="0.85"/>
                </g>

            <!-- MIDDLE RING (R = 260 down to 165): Rihtan (West), Junta Bazaar (Center), Irowa (East) -->
            <!-- Rihtan: 180° to 120° (x:190..320) -->
            <path class="map-zone" data-map-pick="rihtan"
              d="M 190,125 A 260,260 0 0,0 320,350 L 367,268 A 165,165 0 0,1 285,125 Z"
              fill="#7c3a2d" fill-opacity="0.82" stroke="#d4a243" stroke-width="1.5"/>
            <text x="275" y="232" text-anchor="middle" fill="#fed7aa" font-family="Cinzel, serif" font-size="13.5" font-weight="700" pointer-events="none">RIHTAN</text>
            <text x="275" y="247" text-anchor="middle" fill="#f5d0b5" font-size="10" pointer-events="none">Artisan West</text>
                <!-- MIDDLE RING: Rihtan (124..178), Junta Bazaar (56..124), Irowa (2..56) -->
                <g class="map-zone" data-map-pick="rihtan">
                  <path d="${sectorPath(775, 475, 124, 178)}" fill="#662e23" fill-opacity="0.82" stroke="#d4a243" stroke-width="2.5"/>
                  <path d="${sectorPath(775, 475, 124, 178)}" fill="url(#cityBlocksPattern)" opacity="0.9"/>
                </g>
                <g class="map-zone" data-map-pick="junta-bazaar">
                  <path d="${sectorPath(775, 475, 56, 124)}" fill="#7f5518" fill-opacity="0.85" stroke="#f2cb72" stroke-width="3"/>
                  <path d="${sectorPath(775, 475, 56, 124)}" fill="url(#cityBlocksPattern)" opacity="0.9"/>
                </g>
                <g class="map-zone" data-map-pick="irowa">
                  <path d="${sectorPath(775, 475, 2, 56)}" fill="#23493e" fill-opacity="0.82" stroke="#d4a243" stroke-width="2.5"/>
                  <path d="${sectorPath(775, 475, 2, 56)}" fill="url(#cityBlocksPattern)" opacity="0.9"/>
                </g>

            <!-- Junta Bazaar: 120° to 60° (central commercial wedge) -->
            <path class="map-zone" data-map-pick="junta-bazaar"
              d="M 320,350 A 260,260 0 0,0 580,350 L 533,268 A 165,165 0 0,1 367,268 Z"
              fill="#9a6b1f" fill-opacity="0.86" stroke="#f2cb72" stroke-width="2"/>
            <text x="450" y="323" text-anchor="middle" fill="#fffbeb" font-family="Cinzel, serif" font-size="14" font-weight="800" pointer-events="none">JUNTA BAZAAR</text>
            <text x="450" y="338" text-anchor="middle" fill="#fef3c7" font-size="10" pointer-events="none">Commercial Heart</text>
                <!-- INNER MIDDLE RING: Daloh (2..178) -->
                <g class="map-zone" data-map-pick="daloh">
                  <path d="${sectorPath(475, 305, 2, 178)}" fill="#1f3b4a" fill-opacity="0.88" stroke="#d4a243" stroke-width="2.5"/>
                  <path d="${sectorPath(475, 305, 2, 178)}" fill="url(#cityBlocksPattern)" opacity="0.6"/>
                </g>

            <!-- Irowa: 60° to 0° -->
            <path class="map-zone" data-map-pick="irowa"
              d="M 580,350 A 260,260 0 0,0 710,125 L 615,125 A 165,165 0 0,1 533,268 Z"
              fill="#2e5c4f" fill-opacity="0.82" stroke="#d4a243" stroke-width="1.5"/>
            <text x="625" y="232" text-anchor="middle" fill="#ccfbf1" font-family="Cinzel, serif" font-size="13.5" font-weight="700" pointer-events="none">IROWA</text>
            <text x="625" y="247" text-anchor="middle" fill="#a7f3d0" font-size="10" pointer-events="none">Eastern Gardens</text>
                <!-- INNER RING: Qalea (2..178) -->
                <g class="map-zone" data-map-pick="qalea">
                  <path d="${sectorPath(305, 0, 2, 178)}" fill="#352814" fill-opacity="0.94" stroke="#f2cb72" stroke-width="3"/>
                </g>

            <!-- INNER MIDDLE RING (R = 165 down to 105): Daloh -->
            <path class="map-zone" data-map-pick="daloh"
              d="M 285,125 A 165,165 0 0,0 615,125 L 555,125 A 105,105 0 0,1 345,125 Z"
              fill="#2b4c5e" fill-opacity="0.88" stroke="#d4a243" stroke-width="1.5"/>
            <text x="450" y="266" text-anchor="middle" fill="#bae6fd" font-family="Cinzel, serif" font-size="12.5" font-weight="700" pointer-events="none">DALOH — Gardens of the Wealthy</text>
                <!-- The First Oasis Architectural Ring in Junta Bazaar Center -->
                <g pointer-events="none">
                  <circle cx="1200" cy="925" r="108" fill="#134e4a" fill-opacity="0.55" stroke="#5eead4" stroke-width="2.5"/>
                  <circle cx="1200" cy="925" r="70" fill="#0f766e" fill-opacity="0.45" stroke="#fde68a" stroke-width="1.5" stroke-dasharray="6 4"/>
                  <circle cx="1200" cy="925" r="26" fill="#2dd4bf" fill-opacity="0.32" stroke="#99f6e4" stroke-width="1.5"/>
                </g>

            <!-- INNER RING (R = 105): Qalea -->
            <path class="map-zone" data-map-pick="qalea"
              d="M 345,125 A 105,105 0 0,0 555,125 Z"
              fill="#3d2f18" fill-opacity="0.94" stroke="#f2cb72" stroke-width="2"/>
            <text x="450" y="206" text-anchor="middle" fill="#fde68a" font-family="Cinzel, serif" font-size="13" font-weight="800" pointer-events="none">QALEA</text>
                <!-- River Hykan & Principal Channels -->
                <g pointer-events="none">
                  <!-- Main SW River Hykan Trunk -->
                  <path d="M 90,1590 Q 420,1490 760,1455 T 1200,1445 T 1740,1450 T 2260,1510" fill="none" stroke="#1d4ed8" stroke-width="22" opacity="0.72" stroke-linecap="round"/>
                  <path d="M 90,1590 Q 420,1490 760,1455 T 1200,1445 T 1740,1450 T 2260,1510" fill="none" stroke="#60a5fa" stroke-width="8" opacity="0.55" stroke-linecap="round"/>
                  <!-- Nahr Al-Zayt (Western) -->
                  <path d="M 460,1485 Q 520,1360 660,1275" fill="none" stroke="#38bdf8" stroke-width="7" opacity="0.62"/>
                  <!-- Nahr Al-Ward (Garden Canal) -->
                  <path d="M 860,1445 Q 920,1280 990,1150 Q 1080,960 1120,760" fill="none" stroke="#38bdf8" stroke-width="6" opacity="0.55"/>
                  <!-- The King's Channel (Southern Main) -->
                  <path d="M 1200,1445 L 1200,1075" fill="none" stroke="#38bdf8" stroke-width="8" opacity="0.65"/>
                  <!-- The Merchant's Reach -> Riverwalk & Blue Quay -->
                  <path d="M 1340,1445 Q 1440,1260 1485,1030 Q 1500,975 1370,965" fill="none" stroke="#38bdf8" stroke-width="9" opacity="0.7"/>
                  <!-- Nahr Al-Safa (Eastern) -->
                  <path d="M 1640,1445 Q 1700,1320 1830,1235" fill="none" stroke="#38bdf8" stroke-width="7" opacity="0.62"/>
                </g>

            <!-- The Mansara Pyramid (split along Kaluun axis y=125) -->
            <g class="map-zone" data-map-pick="flagship-mansara">
              <polygon points="450,185 505,125 395,125" fill="#d4a243" stroke="#fffbeb" stroke-width="1.5"/>
              <text x="450" y="148" text-anchor="middle" fill="#111" font-family="Cinzel, serif" font-size="10.5" font-weight="800" pointer-events="none">MANSARA</text>
            </g>
                <!-- City Road Network Layer -->
                ${
                  mv.showRoads
                    ? `
                  <g id="mapRoadsLayer">
                    ${CITY_ROADS.map(
                      (r) => `
                      <path class="map-road" data-road-id="${esc(r.id)}" d="${r.d}"
                        fill="none" stroke="#1b150e" stroke-width="${r.width + 6}" stroke-linecap="round" opacity="0.88"/>
                      <path class="map-road" data-road-id="${esc(r.id)}" d="${r.d}"
                        fill="none" stroke="${r.tier === 'primary' ? '#d4a243' : '#a8844c'}"
                        stroke-width="${r.width}" stroke-opacity="${r.tier === 'primary' ? '0.68' : '0.46'}"
                        stroke-linecap="round" ${r.tier === 'secondary' ? 'stroke-dasharray="14 8"' : ''}/>
                      <text class="map-road-label ${r.tier === 'secondary' ? 'road-secondary' : ''}"
                        x="${r.labelPt.x}" y="${r.labelPt.y - 8}" text-anchor="middle" font-size="${r.tier === 'primary' ? 13 : 11}">
                        ${esc(r.name)}
                      </text>`
                    ).join('')}
                  </g>`
                    : ''
                }

            <!-- The Kaluun Horizon Line -->
            <line x1="20" y1="125" x2="880" y2="125" stroke="url(#kaluunGlow)" stroke-width="4"/>
            <text x="150" y="116" fill="#7dd3fc" font-family="Cinzel, serif" font-size="11.5" font-weight="700" letter-spacing="1.5">THE KALUUN (IMPASSABLE REFLECTIVE HORIZON)</text>
                <!-- The Mansara Pyramid (Exact Center Split by Kaluun) -->
                <g class="map-zone" data-map-pick="flagship-mansara">
                  <polygon points="1200,408 1305,300 1095,300" fill="#d4a243" stroke="#fffbeb" stroke-width="3"/>
                  <polygon points="1200,382 1265,300 1135,300" fill="#f2cb72" opacity="0.45"/>
                  <text x="1200" y="330" text-anchor="middle" fill="#111" font-family="Cinzel, serif" font-size="16" font-weight="800" pointer-events="none">THE MANSARA</text>
                </g>

            <!-- Interactive Landmark Pins -->
            <!-- First Oasis -->
            <g class="map-pin" data-map-pick="flagship-first-oasis">
              <circle cx="450" cy="303" r="10" fill="#14b8a6" stroke="#fde68a" stroke-width="1.8"/>
              <text x="450" y="307" text-anchor="middle" fill="#fff" font-size="10" font-weight="700">✦</text>
              <title>The First Oasis (Fizola)</title>
            </g>
            <!-- Sun Gate -->
            <g class="map-pin" data-map-pick="landmark-sun-gate">
              <rect x="441" y="376" width="18" height="14" rx="3" fill="#d4a243" stroke="#111" stroke-width="1.5"/>
              <text x="450" y="405" text-anchor="middle" fill="#fef3c7" font-size="10" font-weight="700">Sun Gate</text>
              <title>The Sun Gate &amp; House of the Sun</title>
            </g>
            <!-- Golden Tomb (Eastern Approach to Mansara) -->
            <g class="map-pin" data-map-pick="flagship-golden-tomb">
              <circle cx="520" cy="160" r="9" fill="#eab308" stroke="#111" stroke-width="1.5"/>
              <text x="520" y="163.5" text-anchor="middle" fill="#111" font-size="10" font-weight="800">★</text>
              <text x="534" y="164" fill="#fef08a" font-size="9.5" font-weight="700">Golden Tomb</text>
              <title>The Golden Tomb of Kirva Milami</title>
            </g>
            <!-- Alatal (Ta-Ain) -->
            <g class="map-pin" data-map-pick="flagship-alatal">
              <circle cx="382" cy="152" r="8" fill="#6366f1" stroke="#e0e7ff" stroke-width="1.5"/>
              <text x="369" y="155" text-anchor="end" fill="#c7d2fe" font-size="9.5" font-weight="700">Alatal</text>
            </g>
            <!-- Harba (Ta-Yadii) -->
            <g class="map-pin" data-map-pick="flagship-harba">
              <circle cx="406" cy="186" r="8" fill="#10b981" stroke="#d1fae5" stroke-width="1.5"/>
              <text x="394" y="191" text-anchor="end" fill="#a7f3d0" font-size="9.5" font-weight="700">Harba</text>
            </g>
            <!-- Sulta (Ta-Sahar) -->
            <g class="map-pin" data-map-pick="flagship-sulta">
              <circle cx="496" cy="192" r="8" fill="#ef4444" stroke="#fee2e2" stroke-width="1.5"/>
              <text x="508" y="196" fill="#fecaca" font-size="9.5" font-weight="700">Sulta</text>
            </g>
          </svg>
                <!-- The Kaluun Horizon Line -->
                <line x1="-200" y1="300" x2="${MAP_W + 200}" y2="300" stroke="url(#kaluunLineGrad)" stroke-width="6" pointer-events="none"/>
                <text x="410" y="286" fill="#7dd3fc" font-family="Cinzel, serif" font-size="18" font-weight="700" letter-spacing="3" pointer-events="none">THE KALUUN — IMPASSABLE REFLECTIVE HORIZON</text>

                <!-- District Watermark Labels -->
                <g pointer-events="none" opacity="0.88">
                  <text x="1200" y="458" text-anchor="middle" fill="#fde68a" font-family="Cinzel, serif" font-size="22" font-weight="800" letter-spacing="4">QALEA</text>
                  <text x="1200" y="655" text-anchor="middle" fill="#bae6fd" font-family="Cinzel, serif" font-size="22" font-weight="800" letter-spacing="4">DALOH</text>
                  <text x="1200" y="846" text-anchor="middle" fill="#fef3c7" font-family="Cinzel, serif" font-size="24" font-weight="800" letter-spacing="3">JUNTA BAZAAR</text>
                  <text x="1690" y="610" text-anchor="middle" fill="#a7f3d0" font-family="Cinzel, serif" font-size="24" font-weight="800" letter-spacing="4">IROWA</text>
                  <text x="710" y="610" text-anchor="middle" fill="#fed7aa" font-family="Cinzel, serif" font-size="24" font-weight="800" letter-spacing="4">RIHTAN</text>
                  <text x="580" y="925" text-anchor="middle" fill="#fde68a" font-family="Cinzel, serif" font-size="28" font-weight="800" letter-spacing="5">MIRABI</text>
                  <text x="1820" y="925" text-anchor="middle" fill="#fde68a" font-family="Cinzel, serif" font-size="28" font-weight="800" letter-spacing="5">LUSALI</text>
                  <text x="1200" y="1605" text-anchor="middle" fill="#6ee7b7" font-family="Cinzel, serif" font-size="24" font-weight="800" letter-spacing="5">KIBLI &amp; THE RIVER HYKAN</text>
                </g>

                <!-- All 246 Interactive Location Pins -->
                <g id="mapPinsLayer">
                  ${visibleNodes
                    .map((n) => {
                      const isMatch = query
                        ? `${n.name} ${n.categoryLabel} ${n.ownerLabel} ${n.subArea} ${n.item.description || ''} ${(n.item.inventory || []).join(' ')} ${(n.item.pricedItems || []).map((p) => p.item).join(' ')}`
                            .toLowerCase()
                            .includes(query)
                        : false;
                      const dimmedClass = query && !isMatch ? 'is-dimmed' : '';
                      const hlClass = isMatch ? 'is-highlighted' : '';
                      const r = n.meta.radius;
                      const shortName = n.name.length > 26 ? n.name.split('—')[0].trim().slice(0, 24) : n.name;
                      return `
                      <g class="map-node ${dimmedClass} ${hlClass}" data-map-entity-id="${esc(n.id)}" transform="translate(${n.x}, ${n.y})">
                        <circle class="node-pulse" cx="0" cy="0" r="${r + 4}"></circle>
                        <circle class="node-ring" cx="0" cy="0" r="${r}" fill="${n.meta.color}" stroke="${n.meta.stroke}" stroke-width="${n.kind === 'flagship' ? 2.5 : 1.5}"></circle>
                        <text x="0" y="${n.kind === 'flagship' ? 4.5 : 3.5}" text-anchor="middle" fill="#111827" font-size="${n.kind === 'flagship' ? 14 : 10}" font-weight="800" pointer-events="none">${n.meta.glyph}</text>
                        <text class="map-node-label tier-${n.labelTier}" x="${r + 5}" y="3.5" font-size="${n.kind === 'flagship' ? 14 : 10.5}">${esc(shortName)}</text>
                      </g>`;
                    })
                    .join('')}
                </g>
              </g>
            </svg>
          </div>

          <!-- Key Icon Legend -->
          <div class="map-legend">
            ${Object.values(ICON_META)
              .map(
                (m) => `
              <span class="legend-item">
                <span class="legend-dot" style="background:${m.color};">${m.glyph}</span>
                <span>${esc(m.label)}</span>
              </span>`
              )
              .join('')}
          </div>
        </div>

        <!-- Map Inspector Sidebar -->
        <div class="card" id="mapInspectorCard">
          ${renderMapInspectorHtml(selectedDist)}
        </div>
        ${
          mv.fullscreen
            ? ''
            : `<div class="card" id="mapInspectorCard">${renderMapInspectorHtml(selectedData)}</div>`
        }
      </div>
    `;

    wireMapInteractions(container, atlas);
  }

  function wireMapInteractions(container, atlas) {
    const mv = state.mapView;
    const viewport = document.getElementById('mapViewport');
    const svg = document.getElementById('thabanMapSvg');
    const camera = document.getElementById('mapCameraGroup');
    const zoomReadout = document.getElementById('mapZoomReadout');
    const tooltip = document.getElementById('mapHoverTooltip');
    const roadById = new Map(CITY_ROADS.map((r) => [r.id, r]));

    function applyCameraTransform() {
      // Clamp pan lightly so city remains findable
      mv.tx = Math.max(-MAP_W * mv.scale + 250, Math.min(MAP_W - 250, mv.tx));
      mv.ty = Math.max(-MAP_H * mv.scale + 200, Math.min(MAP_H - 200, mv.ty));
      camera.setAttribute('transform', `translate(${mv.tx.toFixed(1)}, ${mv.ty.toFixed(1)}) scale(${mv.scale.toFixed(3)})`);
      zoomReadout.textContent = `${mv.scale.toFixed(1)}x`;
      viewport.classList.remove('zoom-low', 'zoom-mid', 'zoom-high');
      viewport.classList.add(mv.scale >= 2.6 ? 'zoom-high' : mv.scale >= 1.55 ? 'zoom-mid' : 'zoom-low');
    }

    function clientToSvgPoint(clientX, clientY) {
      const rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return { x: MAP_W / 2, y: MAP_H / 2 };
      const aspectSvg = MAP_W / MAP_H;
      const aspectRect = rect.width / rect.height;
      let renderW = rect.width;
      let renderH = rect.height;
      let offsetX = 0;
      let offsetY = 0;
      if (aspectRect > aspectSvg) {
        renderW = rect.height * aspectSvg;
        offsetX = (rect.width - renderW) / 2;
      } else {
        renderH = rect.width / aspectSvg;
        offsetY = (rect.height - renderH) / 2;
      }
      return {
        x: ((clientX - rect.left - offsetX) / renderW) * MAP_W,
        y: ((clientY - rect.top - offsetY) / renderH) * MAP_H
      };
    }

    function zoomAt(targetScale, svgX, svgY) {
      const clamped = Math.max(0.85, Math.min(6.5, targetScale));
      const worldX = (svgX - mv.tx) / mv.scale;
      const worldY = (svgY - mv.ty) / mv.scale;
      mv.scale = clamped;
      mv.tx = svgX - worldX * clamped;
      mv.ty = svgY - worldY * clamped;
      mv.focusZone = '';
      applyCameraTransform();
    }

    // Zoom Buttons
    document.getElementById('mapZoomInBtn').addEventListener('click', () => zoomAt(mv.scale * 1.35, MAP_W / 2, MAP_H / 2));
    document.getElementById('mapZoomOutBtn').addEventListener('click', () => zoomAt(mv.scale / 1.35, MAP_W / 2, MAP_H / 2));
    document.getElementById('mapZoomResetBtn').addEventListener('click', () => {
      mv.scale = 1;
      mv.tx = 0;
      mv.ty = 0;
      mv.focusZone = 'all';
      renderMapView(container);
    });

    // District Quick-Jump Focus
    container.querySelectorAll('[data-focus-zone]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const z = MAP_FOCUS_ZONES.find((item) => item.id === btn.getAttribute('data-focus-zone'));
        if (!z) return;
        mv.focusZone = z.id;
        mv.scale = z.scale;
        mv.tx = MAP_W / 2 - z.cx * z.scale;
        mv.ty = MAP_H / 2 - z.cy * z.scale;
        if (DISTRICT_MAP.has(z.id) || FLAGSHIP_MAP.has(z.id)) {
          state.mapSelectedId = z.id;
        }
        renderMapView(container);
      });
    });

    // Toolbar toggles & filters
    document.getElementById('toggleKaluunMirrorBtn').addEventListener('click', () => {
      state.mapMirrorKaluun = !state.mapMirrorKaluun;
      renderMapView(container);
    });
    document.getElementById('toggleMapFullscreenBtn').addEventListener('click', () => {
      mv.fullscreen = !mv.fullscreen;
      renderMapView(container);
    });
    document.getElementById('mapFilterGroupSel').addEventListener('change', (e) => {
      mv.filterGroup = e.target.value;
      renderMapView(container);
    });
    document.getElementById('mapHighlightInput').addEventListener('input', (e) => {
      mv.searchQuery = e.target.value;
      renderMapView(container);
      const inp = document.getElementById('mapHighlightInput');
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    });
    document.getElementById('chkShowRoads').addEventListener('change', (e) => {
      mv.showRoads = e.target.checked;
      renderMapView(container);
    });
    document.getElementById('chkAllLabels').addEventListener('change', (e) => {
      mv.alwaysShowLabels = e.target.checked;
      viewport.classList.toggle('force-all-labels', mv.alwaysShowLabels);
    });
    document.getElementById('chkClickModal').addEventListener('change', (e) => {
      mv.clickOpensModal = e.target.checked;
    });

    container.querySelectorAll('[data-map-pick]').forEach((el) => {
      el.addEventListener('click', (e) => {
    // Wheel Zoom
    viewport.addEventListener('wheel', (e) => {
      e.preventDefault();
      const pt = clientToSvgPoint(e.clientX, e.clientY);
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      zoomAt(mv.scale * factor, pt.x, pt.y);
    }, { passive: false });

    // Drag Pan
    let isDragging = false;
    let dragMoved = false;
    let startClientX = 0;
    let startClientY = 0;
    let startTx = 0;
    let startTy = 0;

    viewport.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.map-zoom-controls')) return;
      isDragging = true;
      dragMoved = false;
      startClientX = e.clientX;
      startClientY = e.clientY;
      startTx = mv.tx;
      startTy = mv.ty;
      viewport.classList.add('dragging');
    });

    window.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - startClientX;
      const dy = e.clientY - startClientY;
      if (Math.hypot(dx, dy) > 4) dragMoved = true;
      const rect = svg.getBoundingClientRect();
      const scaleRatio = rect.width ? MAP_W / rect.width : 1;
      mv.tx = startTx + dx * scaleRatio;
      mv.ty = startTy + dy * scaleRatio;
      applyCameraTransform();
    });

    window.addEventListener('pointerup', () => {
      if (!isDragging) return;
      isDragging = false;
      viewport.classList.remove('dragging');
    });

    // Hover Tooltips (Pins & Roads)
    function positionTooltip(clientX, clientY) {
      const vpRect = viewport.getBoundingClientRect();
      const tipW = 300;
      const tipH = 185;
      let left = clientX - vpRect.left + 16;
      let top = clientY - vpRect.top + 16;
      if (left + tipW > vpRect.width - 10) left = Math.max(8, clientX - vpRect.left - tipW - 14);
      if (top + tipH > vpRect.height - 10) top = Math.max(8, clientY - vpRect.top - tipH - 14);
      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${top}px`;
    }

    function showNodeTooltip(node, e) {
      const d = node.item;
      const desc = (d.description || d.overview || d.summary || '').slice(0, 155);
      let extra = '';
      if (d.specialties && d.specialties.length) extra = `Specialty: ${d.specialties[0]}`;
      else if (d.pricedItems && d.pricedItems.length) extra = `${d.pricedItems.length} Priced Items (e.g. ${d.pricedItems[0].item} · ${d.pricedItems[0].price})`;
      else if (d.services && d.services.length) extra = `Services: ${d.services.slice(0, 3).join(', ')}`;

      tooltip.innerHTML = `
        <div class="map-tooltip-head">
          <div class="map-tooltip-title">${node.meta.glyph} ${esc(node.name)}</div>
          <span class="badge badge-gold">${esc(node.tierLabel)}</span>
        </div>
        <div class="map-tooltip-meta">${esc(districtName(node.districtId))} · ${esc(node.subArea)}${node.streetHint ? ` (${esc(node.streetHint)})` : ''}</div>
        ${node.ownerLabel ? `<div class="small" style="color:#fde68a;margin-bottom:4px;">Owner/Lead: <strong>${esc(node.ownerLabel)}</strong></div>` : ''}
        <p class="map-tooltip-desc">${esc(desc)}${desc.length >= 155 ? '…' : ''}</p>
        ${extra ? `<div class="map-tooltip-extra">${esc(extra)}</div>` : ''}
        <div class="map-tooltip-foot">Click to open full dossier · Shift+Click to Pin to DM Tray</div>
      `;
      tooltip.classList.remove('hidden');
      positionTooltip(e.clientX, e.clientY);
    }

    svg.addEventListener('pointermove', (e) => {
      if (isDragging) {
        tooltip.classList.add('hidden');
        return;
      }
      const pinEl = e.target.closest('[data-map-entity-id]');
      if (pinEl) {
        const node = atlas.nodeById.get(pinEl.getAttribute('data-map-entity-id'));
        if (node) {
          showNodeTooltip(node, e);
          return;
        }
      }
      const roadEl = e.target.closest('[data-road-id]');
      if (roadEl) {
        const road = roadById.get(roadEl.getAttribute('data-road-id'));
        if (road) {
          tooltip.innerHTML = `
            <div class="map-tooltip-title">🛣 ${esc(road.name)}</div>
            <div class="map-tooltip-meta">Thaban Avenue · ${road.tier === 'primary' ? 'Major Thoroughfare' : 'Secondary Artery'}</div>
            <p class="map-tooltip-desc">${esc(road.desc)}</p>
          `;
          tooltip.classList.remove('hidden');
          positionTooltip(e.clientX, e.clientY);
          return;
        }
      }
      tooltip.classList.add('hidden');
    });

    svg.addEventListener('pointerleave', () => {
      tooltip.classList.add('hidden');
    });

    // Click Pins or District Zones (ignore if user dragged)
    svg.addEventListener('click', (e) => {
      if (dragMoved) return;
      const pinEl = e.target.closest('[data-map-entity-id]');
      if (pinEl) {
        e.stopPropagation();
        state.mapSelectedId = el.getAttribute('data-map-pick');
        const picked = lookupEntity(state.mapSelectedId);
        document.getElementById('mapInspectorCard').innerHTML = renderMapInspectorHtml(picked ? picked.data : null);
      });
        const id = pinEl.getAttribute('data-map-entity-id');
        if (e.shiftKey) {
          togglePin(id);
          return;
        }
        state.mapSelectedId = id;
        const inspector = document.getElementById('mapInspectorCard');
        const found = lookupEntity(id);
        if (inspector && found) inspector.innerHTML = renderMapInspectorHtml(found.data);
        if (mv.clickOpensModal) openEntityModal(id);
        return;
      }

      const zoneEl = e.target.closest('[data-map-pick]');
      if (zoneEl) {
        e.stopPropagation();
        const id = zoneEl.getAttribute('data-map-pick');
        state.mapSelectedId = id;
        const inspector = document.getElementById('mapInspectorCard');
        const found = lookupEntity(id);
        if (inspector && found) inspector.innerHTML = renderMapInspectorHtml(found.data);
      }
    });
  }

  function renderMapInspectorHtml(item) {
    if (!item) return '<p class="muted">Select a zone or pin on the map.</p>';
    if (!item) return '<p class="muted">Hover over any icon for quick stats, or click a district/pin to inspect.</p>';
    const isDistrict = DISTRICT_MAP.has(item.id);
    const shops = isDistrict ? CODEX.shops.filter((s) => s.districtId === item.id) : [];
    const places = isDistrict ? CODEX.places.filter((p) => p.districtId === item.id) : [];
    const npcs = isDistrict ? CODEX.npcs.filter((n) => n.districtId === item.id) : [];
    const hooks = isDistrict ? CODEX.adventureHooks.filter((h) => h.districtId === item.id) : [];

    return `
      <div class="card-sub">${esc(item.ring || item.badge || item.type || 'Map Landmark')}</div>
      <h2 class="card-title" style="font-size:1.3rem;">${esc(item.name)}</h2>
      <div class="card-sub">${esc(item.ring || item.badge || item.type || item.category || 'Map Location')}</div>
      <h2 class="card-title" style="font-size:1.25rem;">${esc(item.name)}</h2>
      ${item.epithet ? `<div class="muted small">${esc(item.epithet)}</div>` : ''}
      ${item.subtitle ? `<div class="muted small">${esc(item.subtitle)}</div>` : ''}
      ${item.ownerName ? `<div class="small" style="color:var(--gold-bright);">Owner: <strong>${esc(item.ownerName)}</strong></div>` : ''}
      <p class="card-desc prose">${esc(item.summary || item.overview || item.description)}</p>
      ${
        isDistrict
          ? `
        <div class="badge-row">
          <span class="badge badge-gold">${shops.length} Shops</span>
          <span class="badge badge-turquoise">${places.length} Places</span>
          <span class="badge badge-lapis">${npcs.length} Key Figures</span>
          <span class="badge badge-crimson">${hooks.length} Hooks</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;margin-top:6px;">
          <button type="button" class="btn-gold" data-go-view="districts" data-sub-id="${esc(item.id)}">Open Full ${esc(item.name)} Dossier</button>
          <button type="button" class="action-pill" data-go-view="shops" data-sub-id="${esc(item.id)}">Browse ${esc(item.name)} Shops (${shops.length})</button>
          <button type="button" class="action-pill" data-go-view="npcs" data-sub-id="${esc(item.id)}">Browse ${esc(item.name)} NPCs (${npcs.length})</button>
        </div>`
          : `
        <button type="button" class="btn-gold" data-entity-id="${esc(item.id)}">Open Full Dossier Modal</button>`
      }
    `;
  }

  // -------------------------------------------------------------------------
  // View 3: Districts (Deep-Dive Tabs per District)
  // -------------------------------------------------------------------------
  function renderDistrictsView(container) {
    const d = DISTRICT_MAP.get(state.selectedDistrictId) || CODEX.districts[0];
    const shops = CODEX.shops.filter((s) => s.districtId === d.id);
    const places = CODEX.places.filter((p) => p.districtId === d.id);
    const npcs = CODEX.npcs.filter((n) => n.districtId === d.id);
    const hooks = CODEX.adventureHooks.filter((h) => h.districtId === d.id);
    const flagshipsInDist = CODEX.flagships.filter((f) => f.districtId === d.id);

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="section-title">Districts of Thaban</h1>
          <div class="muted small">Atmosphere, sensory cues, demographics, shops, places &amp; adventure hooks</div>
        </div>
      </div>

      <div class="pill-tabs">
        ${CODEX.districts
          .map(
            (dist) => `
          <button type="button" class="pill-tab ${dist.id === d.id ? 'active' : ''}" data-pick-district="${esc(dist.id)}">
            ${esc(dist.name)}
          </button>`
          )
          .join('')}
      </div>

      <div class="hero-banner">
        <div class="hero-eyebrow">${esc(d.ring)} · ${esc(d.layer)} (${esc(d.phases.join(' + '))})</div>
        <h2 class="hero-title">${esc(d.name)} — ${esc(d.epithet)}</h2>
        <p class="hero-subtitle">${esc(d.summary)}</p>
        <div class="badge-row" style="margin-top:10px;">
          ${d.character.map((c) => `<span class="badge badge-gold">${esc(c)}</span>`).join('')}
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:18px;">
        <div class="card">
          <h3 class="card-title">Architecture &amp; Sensory Details</h3>
          <p class="card-desc"><strong>Location:</strong> ${esc(d.location)}</p>
          <p class="card-desc"><strong>Architecture:</strong> ${esc(d.architecture)}</p>
          <p class="card-desc"><strong>Sights, Sounds &amp; Scents:</strong> ${esc(d.sensory)}</p>
        </div>
        <div class="card">
          <h3 class="card-title">Residents &amp; DM Table Guidance</h3>
          <p class="card-desc"><strong>Who Lives &amp; Works Here:</strong> ${esc(d.demographics)}</p>
          <div class="callout" style="margin:4px 0 0;">
            <div class="callout-title">At the Table</div>
            <div class="small">${esc(d.dmTips)}</div>
          </div>
        </div>
      </div>

      ${
        d.securityJurisdiction
          ? `
        <div class="card" style="margin-bottom:18px;">
          <h3 class="card-title">Security &amp; Jurisdiction in Qalea</h3>
          <div class="grid-3">
            ${d.securityJurisdiction
              .map(
                (j) => `
              <div class="callout" style="margin:0;">
                <div class="callout-title">${esc(j.authority)}</div>
                <div class="small">${esc(j.scope)}</div>
              </div>`
              )
              .join('')}
          </div>
        </div>`
          : ''
      }

      ${
        d.neighbourhoods
          ? `
        <div class="card" style="margin-bottom:18px;">
          <h3 class="card-title">Eight Informal Commercial Neighbourhoods</h3>
          <div class="grid-4">
            ${d.neighbourhoods
              .map(
                (n) => `
              <div class="callout" style="margin:0;">
                <div class="callout-title">${esc(n.name)}</div>
                <div class="small">${esc(n.character)}</div>
              </div>`
              )
              .join('')}
          </div>
          ${
            d.tablePlayZones
              ? `
            <h4 class="font-display" style="margin-top:8px;">Running Junta Bazaar at the Table</h4>
            <div class="grid-3">
              ${d.tablePlayZones
                .map(
                  (z) => `
                <div class="callout lapis" style="margin:0;">
                  <div class="callout-title">${esc(z.zone)} — ${esc(z.tone)}</div>
                  <div class="small">${esc(z.notes)}</div>
                </div>`
                )
                .join('')}
            </div>`
              : ''
          }
        </div>`
          : ''
      }

      ${
        d.settlements
          ? `
        <div class="grid-2" style="margin-bottom:18px;">
          <div class="card">
            <h3 class="card-title">Agricultural Areas &amp; Settlements</h3>
            <ul class="detail-list small">
              ${d.subAreas.map((a) => `<li>${esc(a)}</li>`).join('')}
            </ul>
            <h4 class="font-display" style="margin-top:6px;">Named Settlements</h4>
            ${d.settlements.map((s) => `<p class="card-desc"><strong>${esc(s.name)}:</strong> ${esc(s.desc)}</p>`).join('')}
          </div>
          <div class="card">
            <h3 class="card-title">The River Hykan's Five Principal Channels</h3>
            <div class="data-table-wrap">
              <table class="data-table">
                <thead><tr><th>Channel</th><th>Function</th></tr></thead>
                <tbody>
                  ${d.riverChannels.map((ch) => `<tr><td><strong>${esc(ch.name)}</strong></td><td>${esc(ch.function)}</td></tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>`
          : ''
      }

      ${
        flagshipsInDist.length
          ? `
        <div class="section-header"><h3 class="section-title">Flagship Mega-Locations in ${esc(d.name)}</h3></div>
        <div class="grid-3" style="margin-bottom:18px;">
          ${flagshipsInDist
            .map(
              (f) => `
            <div class="card clickable" data-entity-id="${esc(f.id)}">
              <div class="card-sub">${esc(f.badge)}</div>
              <div class="card-title">${esc(f.name)}</div>
              <p class="card-desc">${esc(f.subtitle)}</p>
            </div>`
            )
            .join('')}
        </div>`
          : ''
      }

      <div class="grid-2" style="margin-bottom:18px;">
        <div class="card">
          <div class="card-top">
            <h3 class="card-title">Shops &amp; Establishments (${shops.length})</h3>
            <button type="button" class="link-chip" data-go-view="shops" data-sub-id="${esc(d.id)}">Filter in Shops View</button>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${shops.map((s) => entityChip(s.id, s.name)).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-top">
            <h3 class="card-title">Places, Estates &amp; Services (${places.length})</h3>
            <button type="button" class="link-chip" data-go-view="places" data-sub-id="${esc(d.id)}">Filter in Places View</button>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${places.map((p) => entityChip(p.id, p.name)).join('')}
          </div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-top">
            <h3 class="card-title">Key Figures (${npcs.length})</h3>
            <button type="button" class="link-chip" data-go-view="npcs" data-sub-id="${esc(d.id)}">Filter in NPCs View</button>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${npcs.map((n) => entityChip(n.id, n.name)).join('')}
          </div>
        </div>

        <div class="card">
          <h3 class="card-title">Campaign &amp; Adventure Hooks (${hooks.length})</h3>
          <ul class="detail-list small">
            ${hooks.map((h) => `<li><strong>${esc(h.title)}:</strong> ${esc(h.summary)}</li>`).join('')}
          </ul>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-pick-district]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedDistrictId = btn.getAttribute('data-pick-district');
        renderDistrictsView(container);
      });
    });
  }

  // -------------------------------------------------------------------------
  // View 4: Flagship Mega-Locations (Golden Tomb, First Oasis, Medjaret, Mansara)
  // -------------------------------------------------------------------------
  function renderFlagshipsView(container) {
    const f = FLAGSHIP_MAP.get(state.selectedFlagshipId) || CODEX.flagships[0];

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="section-title">Flagship Mega-Locations</h1>
          <div class="muted small">Consolidated architectural breakdowns, games, inventories, wards &amp; security forces</div>
        </div>
      </div>

      <div class="pill-tabs">
        ${CODEX.flagships
          .map(
            (item) => `
          <button type="button" class="pill-tab ${item.id === f.id ? 'active' : ''}" data-pick-flagship="${esc(item.id)}">
            ${esc(item.name.split('—')[0].trim())}
          </button>`
          )
          .join('')}
      </div>

      <div class="hero-banner">
        <div class="hero-eyebrow">${esc(f.badge)} · ${esc(districtName(f.districtId))}</div>
        <h2 class="hero-title">${esc(f.name)}</h2>
        <p class="hero-subtitle">${esc(f.subtitle)}</p>
        ${f.motto ? `<div class="badge badge-gold" style="margin-top:8px;">Motto: "${esc(f.motto)}"</div>` : ''}
        <div class="badge-row" style="margin-top:10px;">
          ${f.ownerNpcId ? entityChip(f.ownerNpcId, 'Leader / Owner: ' + NPC_MAP.get(f.ownerNpcId).name) : ''}
          ${f.securityOrgId ? entityChip(f.securityOrgId, 'Organisation: ' + ORG_MAP.get(f.securityOrgId).name) : ''}
          <button type="button" class="action-pill" id="pinFlagshipBtn">${isPinned(f.id) ? '★ Pinned' : '📌 Pin to Session'}</button>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:18px;">
        <div class="card">
          <h3 class="card-title">Overview &amp; Purpose</h3>
          <p class="card-desc prose">${esc(f.overview)}</p>
        </div>
        <div class="card">
          <h3 class="card-title">Architecture &amp; Exterior</h3>
          <p class="card-desc prose">${esc(f.exterior)}</p>
        </div>
      </div>

      ${renderFlagshipSpecifics(f)}

      <div class="grid-2" style="margin-top:18px;">
        <div class="card">
          <h3 class="card-title">Key Figures &amp; Personnel</h3>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${(f.keyNpcIds || []).map((id) => entityChip(id)).join('')}
          </div>
        </div>
        <div class="card">
          <h3 class="card-title">Linked Campaign Hooks</h3>
          <ul class="detail-list small">
            ${(f.hookIds || [])
              .map((hid) => HOOK_MAP.get(hid))
              .filter(Boolean)
              .map((h) => `<li><strong>${esc(h.title)}:</strong> ${esc(h.summary)}</li>`)
              .join('')}
          </ul>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-pick-flagship]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedFlagshipId = btn.getAttribute('data-pick-flagship');
        renderFlagshipsView(container);
      });
    });

    document.getElementById('pinFlagshipBtn').addEventListener('click', () => {
      togglePin(f.id);
      renderFlagshipsView(container);
    });
  }

  function renderFlagshipSpecifics(f) {
    if (f.id === 'flagship-golden-tomb') {
      return `
        <div class="grid-2" style="margin-bottom:18px;">
          <div class="card">
            <h3 class="card-title">Casino Philosophy &amp; House Rules</h3>
            <div class="grid-3">
              ${f.philosophy.map((p) => `<div class="callout" style="margin:0;"><div class="callout-title">${esc(p.title)}</div><div class="small">${esc(p.desc)}</div></div>`).join('')}
            </div>
            <h4 class="font-display" style="margin-top:10px;">Code of Conduct</h4>
            <ul class="detail-list small">
              ${f.rules.map((r) => `<li><strong>${esc(r.rule)}:</strong> ${esc(r.detail)}</li>`).join('')}
            </ul>
          </div>

          <div class="card">
            <h3 class="card-title">${esc(f.currency.name)} Currency &amp; 5e Security</h3>
            <p class="card-desc">${esc(f.currency.description)}</p>
            <div class="data-table-wrap">
              <table class="data-table">
                <thead><tr><th>Token</th><th>Value</th><th>Access</th></tr></thead>
                <tbody>
                  ${f.currency.denominations.map((d) => `<tr><td><strong>${esc(d.name)}</strong></td><td class="price-cell">${esc(d.value)}</td><td>${esc(d.notes)}</td></tr>`).join('')}
                </tbody>
              </table>
            </div>
            <h4 class="font-display" style="margin-top:8px;">D&amp;D 5e Magical Security Wards</h4>
            <ul class="detail-list small">
              ${f.magicalSecurity.map((s) => `<li>${esc(s)}</li>`).join('')}
            </ul>
          </div>
        </div>

        <div class="card" style="margin-bottom:18px;">
          <h3 class="card-title">Consolidated Architectural Breakdown (Levels I–V &amp; Subterranean Vaults)</h3>
          <div class="grid-2">
            ${f.levels
              .map(
                (lvl) => `
              <div class="callout" style="margin:0;">
                <div class="callout-title">${esc(lvl.level)} — ${esc(lvl.name)}</div>
                <p class="small" style="margin:4px 0 6px;">${esc(lvl.summary)}</p>
                ${lvl.features ? `<ul class="detail-list small">${lvl.features.map((ft) => `<li>${esc(ft)}</li>`).join('')}</ul>` : ''}
              </div>`
              )
              .join('')}
          </div>
        </div>

        <div class="card">
          <h3 class="card-title">All 11 Casino Games (Phase I &amp; Phase IV Consolidated)</h3>
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>Game</th><th>Description</th></tr></thead>
              <tbody>
                ${f.games.map((g) => `<tr><td><strong>${esc(g.name)}</strong></td><td>${esc(g.desc)}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    if (f.id === 'flagship-first-oasis') {
      return `
        <div class="card" style="margin-bottom:18px;">
          <h3 class="card-title">Interior Arrangement (6 Zones)</h3>
          <div class="grid-3">
            ${f.zones.map((z) => `<div class="callout" style="margin:0;"><div class="callout-title">${esc(z.name)}</div><div class="small">${esc(z.desc)}</div></div>`).join('')}
          </div>
        </div>

        <div class="grid-2" style="margin-bottom:18px;">
          <div class="card">
            <h3 class="card-title">Five Premier Magical Shops</h3>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${f.majorShopIds
                .map((sid) => SHOP_MAP.get(sid))
                .filter(Boolean)
                .map(
                  (s) => `
                <div class="pinned-item" data-entity-id="${esc(s.id)}">
                  <div>
                    <div class="pinned-item-title">${esc(s.name)} — ${esc(s.ownerName)}</div>
                    <div class="pinned-item-sub">${esc(s.category)}</div>
                  </div>
                  <span class="badge badge-gold">Open</span>
                </div>`
                )
                .join('')}
            </div>
          </div>

          <div class="card">
            <h3 class="card-title">Eight Additional Arcade Businesses</h3>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${f.additionalShopIds.map((sid) => entityChip(sid)).join('')}
            </div>
            <div class="callout lapis" style="margin-top:8px;">
              <div class="callout-title">Commission Policy</div>
              <div class="small">${esc(f.commissionNote)}</div>
            </div>
          </div>
        </div>

        <div class="card">
          <h3 class="card-title">Fizola's Special Level 11 Homebrew Commissions</h3>
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>Magic Item</th><th>Suggested Price</th><th>Mechanical Effect (5e)</th></tr></thead>
              <tbody>
                ${f.level11Commissions.map((c) => `<tr><td><strong>${esc(c.item)}</strong></td><td class="price-cell">${esc(c.price)}</td><td>${esc(c.effect)}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    return `
      <div class="grid-2">
        <div class="card">
          <h3 class="card-title">Internal Areas &amp; Features</h3>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${(f.zones || []).map((z) => `<div class="callout" style="margin:0;"><div class="callout-title">${esc(z.name)}</div><div class="small">${esc(z.desc)}</div></div>`).join('')}
          </div>
        </div>
        <div class="card">
          <h3 class="card-title">What Adventurers Might Encounter</h3>
          <ul class="detail-list">
            ${(f.encounters || []).map((e) => `<li>${esc(e)}</li>`).join('')}
          </ul>
        </div>
      </div>
    `;
  }

  // -------------------------------------------------------------------------
  // View 5: Shops & Establishments (122 Entries)
  // -------------------------------------------------------------------------
  function renderShopsView(container) {
    const f = state.filters;
    const categories = [...new Set(CODEX.shops.map((s) => s.category))].sort();
    const subAreas = [...new Set(CODEX.shops.filter((s) => f.shopsDistrict === 'all' || s.districtId === f.shopsDistrict).map((s) => s.subArea))].sort();

    const filtered = CODEX.shops.filter((s) => {
      if (f.shopsDistrict !== 'all' && s.districtId !== f.shopsDistrict) return false;
      if (f.shopsCategory !== 'all' && s.category !== f.shopsCategory) return false;
      if (f.shopsSubArea !== 'all' && s.subArea !== f.shopsSubArea) return false;
      if (f.shopsSearch) {
        const hay = `${s.name} ${s.ownerName} ${s.category} ${s.subArea} ${s.description} ${(s.inventory || []).join(' ')} ${(s.specialties || []).join(' ')}`.toLowerCase();
        if (!hay.includes(f.shopsSearch.toLowerCase())) return false;
      }
      return true;
    });

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="section-title">Shops, Inns, Restaurants &amp; Farms (${filtered.length} / ${CODEX.shops.length})</h1>
          <div class="muted small">Every business, owner, inventory list, specialty, and farm across Thaban &amp; Kibli</div>
        </div>
      </div>

      <div class="filter-bar">
        <select id="shopsDistSel">
          <option value="all">All Districts</option>
          ${CODEX.districts.map((d) => `<option value="${esc(d.id)}" ${f.shopsDistrict === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}
        </select>
        <select id="shopsSubSel">
          <option value="all">All Sub-Areas</option>
          ${subAreas.map((sa) => `<option value="${esc(sa)}" ${f.shopsSubArea === sa ? 'selected' : ''}>${esc(sa)}</option>`).join('')}
        </select>
        <select id="shopsCatSel">
          <option value="all">All Categories</option>
          ${categories.map((cat) => `<option value="${esc(cat)}" ${f.shopsCategory === cat ? 'selected' : ''}>${esc(cat)}</option>`).join('')}
        </select>
        <input type="search" id="shopsSearchInput" value="${esc(f.shopsSearch)}" placeholder="Filter by item, owner, dish, potion..." style="flex:1;min-width:180px;" />
        <button type="button" class="text-btn" id="resetShopsFilter">Reset</button>
      </div>

      <div class="grid-3">
        ${filtered
          .map(
            (s) => `
          <div class="card clickable" data-entity-id="${esc(s.id)}">
            <div class="card-top">
              <div>
                <div class="card-sub">${esc(districtName(s.districtId))} · ${esc(s.subArea)}</div>
                <div class="card-title">${esc(s.name)}</div>
              </div>
              <span class="badge badge-gold">${esc(s.tier)}</span>
            </div>
            <div class="small muted">Owner: <strong>${esc(s.ownerName || 'Local Proprietor')}</strong> · ${esc(s.category)}</div>
            <p class="card-desc">${esc(s.description)}</p>
            ${
              s.pricedItems && s.pricedItems.length
                ? `<div class="badge-row"><span class="badge badge-turquoise">${s.pricedItems.length} Priced Items / Rates</span></div>`
                : ''
            }
          </div>`
          )
          .join('')}
      </div>
    `;

    document.getElementById('shopsDistSel').addEventListener('change', (e) => {
      f.shopsDistrict = e.target.value;
      f.shopsSubArea = 'all';
      renderShopsView(container);
    });
    document.getElementById('shopsSubSel').addEventListener('change', (e) => {
      f.shopsSubArea = e.target.value;
      renderShopsView(container);
    });
    document.getElementById('shopsCatSel').addEventListener('change', (e) => {
      f.shopsCategory = e.target.value;
      renderShopsView(container);
    });
    document.getElementById('shopsSearchInput').addEventListener('input', (e) => {
      f.shopsSearch = e.target.value;
      renderShopsView(container);
      const inp = document.getElementById('shopsSearchInput');
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    });
    document.getElementById('resetShopsFilter').addEventListener('click', () => {
      f.shopsDistrict = 'all';
      f.shopsSubArea = 'all';
      f.shopsCategory = 'all';
      f.shopsSearch = '';
      renderShopsView(container);
    });
  }

  // -------------------------------------------------------------------------
  // View 6: Places of Interest, Estates, Services & Waterways (118 Entries)
  // -------------------------------------------------------------------------
  function renderPlacesView(container) {
    const f = state.filters;
    const types = [...new Set(CODEX.places.map((p) => p.type))].sort();

    const filtered = CODEX.places.filter((p) => {
      if (f.placesDistrict !== 'all' && p.districtId !== f.placesDistrict) return false;
      if (f.placesType !== 'all' && p.type !== f.placesType) return false;
      if (f.placesSearch) {
        const hay = `${p.name} ${p.type} ${p.category} ${p.description}`.toLowerCase();
        if (!hay.includes(f.placesSearch.toLowerCase())) return false;
      }
      return true;
    });

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="section-title">Places of Interest, Estates &amp; Public Institutions (${filtered.length} / ${CODEX.places.length})</h1>
          <div class="muted small">Landmarks, Daloh noble estates, temples, schools, Khepran watchhouses, civic offices &amp; Hykan waterways</div>
        </div>
      </div>

      <div class="filter-bar">
        <select id="placesDistSel">
          <option value="all">All Districts</option>
          ${CODEX.districts.map((d) => `<option value="${esc(d.id)}" ${f.placesDistrict === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}
        </select>
        <select id="placesTypeSel">
          <option value="all">All Place Types</option>
          ${types.map((t) => `<option value="${esc(t)}" ${f.placesType === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
        </select>
        <input type="search" id="placesSearchInput" value="${esc(f.placesSearch)}" placeholder="Search places, estates, watchhouses, temples..." style="flex:1;min-width:180px;" />
        <button type="button" class="text-btn" id="resetPlacesFilter">Reset</button>
      </div>

      <div class="grid-3">
        ${filtered
          .map(
            (p) => `
          <div class="card clickable" data-entity-id="${esc(p.id)}">
            <div class="card-top">
              <div>
                <div class="card-sub">${esc(districtName(p.districtId))}</div>
                <div class="card-title">${esc(p.name)}</div>
              </div>
              <span class="badge badge-turquoise">${esc(p.type)}</span>
            </div>
            <div class="small muted">${esc(p.category)}</div>
            <p class="card-desc">${esc(p.description)}</p>
          </div>`
          )
          .join('')}
      </div>
    `;

    document.getElementById('placesDistSel').addEventListener('change', (e) => {
      f.placesDistrict = e.target.value;
      renderPlacesView(container);
    });
    document.getElementById('placesTypeSel').addEventListener('change', (e) => {
      f.placesType = e.target.value;
      renderPlacesView(container);
    });
    document.getElementById('placesSearchInput').addEventListener('input', (e) => {
      f.placesSearch = e.target.value;
      renderPlacesView(container);
      const inp = document.getElementById('placesSearchInput');
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    });
    document.getElementById('resetPlacesFilter').addEventListener('click', () => {
      f.placesDistrict = 'all';
      f.placesType = 'all';
      f.placesSearch = '';
      renderPlacesView(container);
    });
  }

  // -------------------------------------------------------------------------
  // View 7: Key Figures / NPCs (123 Named NPCs)
  // -------------------------------------------------------------------------
  function renderNpcsView(container) {
    const f = state.filters;
    const roles = [...new Set(CODEX.npcs.map((n) => n.roleCategory))].sort();

    const filtered = CODEX.npcs.filter((n) => {
      if (f.npcsDistrict !== 'all' && n.districtId !== f.npcsDistrict) return false;
      if (f.npcsRole !== 'all' && n.roleCategory !== f.npcsRole) return false;
      if (f.npcsSearch) {
        const hay = `${n.name} ${n.title} ${n.roleCategory} ${n.personality || ''} ${(n.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(f.npcsSearch.toLowerCase())) return false;
      }
      return true;
    });

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="section-title">Key Figures &amp; Residents (${filtered.length} / ${CODEX.npcs.length})</h1>
          <div class="muted small">Power brokers, Medjaret commanders, Sable Jackals, guildmasters, merchants &amp; neighbourhood owners</div>
        </div>
      </div>

      <div class="filter-bar">
        <select id="npcsDistSel">
          <option value="all">All Districts</option>
          ${CODEX.districts.map((d) => `<option value="${esc(d.id)}" ${f.npcsDistrict === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}
        </select>
        <select id="npcsRoleSel">
          <option value="all">All Roles</option>
          ${roles.map((r) => `<option value="${esc(r)}" ${f.npcsRole === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}
        </select>
        <input type="search" id="npcsSearchInput" value="${esc(f.npcsSearch)}" placeholder="Search NPC name, title, faction, CR..." style="flex:1;min-width:180px;" />
        <button type="button" class="text-btn" id="resetNpcsFilter">Reset</button>
      </div>

      <div class="grid-3">
        ${filtered
          .map(
            (n) => `
          <div class="card clickable" data-entity-id="${esc(n.id)}">
            <div class="card-top">
              <div>
                <div class="card-sub">${esc(districtName(n.districtId))}</div>
                <div class="card-title">${esc(n.name)}</div>
              </div>
              <span class="badge badge-lapis">${esc(n.roleCategory)}</span>
            </div>
            <div class="small" style="color:var(--gold);font-weight:600;">${esc(n.title)}</div>
            <p class="card-desc">${esc(n.personality || '')}</p>
            ${n.combatNotes ? `<span class="badge badge-crimson">${esc(n.combatNotes)}</span>` : ''}
          </div>`
          )
          .join('')}
      </div>
    `;

    document.getElementById('npcsDistSel').addEventListener('change', (e) => {
      f.npcsDistrict = e.target.value;
      renderNpcsView(container);
    });
    document.getElementById('npcsRoleSel').addEventListener('change', (e) => {
      f.npcsRole = e.target.value;
      renderNpcsView(container);
    });
    document.getElementById('npcsSearchInput').addEventListener('input', (e) => {
      f.npcsSearch = e.target.value;
      renderNpcsView(container);
      const inp = document.getElementById('npcsSearchInput');
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    });
    document.getElementById('resetNpcsFilter').addEventListener('click', () => {
      f.npcsDistrict = 'all';
      f.npcsRole = 'all';
      f.npcsSearch = '';
      renderNpcsView(container);
    });
  }

  // -------------------------------------------------------------------------
  // View 8: Organisations, Factions, Guilds, Syndicates & Dynasties (28)
  // -------------------------------------------------------------------------
  function renderOrganisationsView(container) {
    const f = state.filters;
    const categories = [...new Set(CODEX.organisations.map((o) => o.category))];
    const filtered = CODEX.organisations.filter((o) => f.orgsCategory === 'all' || o.category === f.orgsCategory);

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="section-title">Organisations, Guilds, Syndicates &amp; Dynasties (${filtered.length})</h1>
          <div class="muted small">The Medjaret Triad, Khepran Watch, Sable Jackals, 5 Legitimate Guilds, 4 Syndicates, 4 Noble Houses &amp; Civic Bodies</div>
        </div>
      </div>

      <div class="pill-tabs">
        <button type="button" class="pill-tab ${f.orgsCategory === 'all' ? 'active' : ''}" data-pick-org-cat="all">All (${CODEX.organisations.length})</button>
        ${categories
          .map(
            (cat) => `
          <button type="button" class="pill-tab ${f.orgsCategory === cat ? 'active' : ''}" data-pick-org-cat="${esc(cat)}">
            ${esc(cat)}
          </button>`
          )
          .join('')}
      </div>

      <div class="grid-2">
        ${filtered
          .map(
            (o) => `
          <div class="card clickable" data-entity-id="${esc(o.id)}">
            <div class="card-top">
              <div>
                <div class="card-sub">${esc(o.category)} · ${esc(o.alignment)}</div>
                <div class="card-title">${esc(o.name)}</div>
              </div>
              ${o.motto ? `<span class="badge badge-gold">"${esc(o.motto)}"</span>` : ''}
            </div>
            <p class="card-desc">${esc(o.summary)}</p>
            <div class="badge-row">
              ${o.leaderName ? `<span class="badge badge-lapis">Lead: ${esc(o.leaderName)}</span>` : ''}
              ${o.hqName ? `<span class="badge badge-turquoise">HQ: ${esc(o.hqName)}</span>` : ''}
            </div>
          </div>`
          )
          .join('')}
      </div>
    `;

    container.querySelectorAll('[data-pick-org-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        f.orgsCategory = btn.getAttribute('data-pick-org-cat');
        renderOrganisationsView(container);
      });
    });
  }

  // -------------------------------------------------------------------------
  // View 9: Market & Magic Price Ledger
  // -------------------------------------------------------------------------
  function renderLedgerView(container) {
    const f = state.filters;
    const kinds = [...new Set(CODEX.itemLedger.map((i) => i.kind))];
    const filtered = CODEX.itemLedger.filter((i) => {
      if (f.ledgerKind !== 'all' && i.kind !== f.ledgerKind) return false;
      if (f.ledgerDistrict !== 'all' && i.districtId !== f.ledgerDistrict) return false;
      if (f.ledgerSearch) {
        const hay = `${i.item} ${i.price} ${i.effect} ${i.shopName} ${i.ownerName}`.toLowerCase();
        if (!hay.includes(f.ledgerSearch.toLowerCase())) return false;
      }
      return true;
    });

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="section-title">Market, Equipment &amp; Magic Price Ledger (${filtered.length} / ${CODEX.itemLedger.length})</h1>
          <div class="muted small">Instant table lookup for magic items, Fizola's Level 11 commissions, potions, weapons, Sikke currency &amp; signature wares</div>
        </div>
      </div>

      <div class="filter-bar">
        <select id="ledgerKindSel">
          <option value="all">All Item Types</option>
          ${kinds.map((k) => `<option value="${esc(k)}" ${f.ledgerKind === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}
        </select>
        <select id="ledgerDistSel">
          <option value="all">All Districts</option>
          ${CODEX.districts.map((d) => `<option value="${esc(d.id)}" ${f.ledgerDistrict === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}
        </select>
        <input type="search" id="ledgerSearchInput" value="${esc(f.ledgerSearch)}" placeholder="Search item, effect, shop or price..." style="flex:1;min-width:180px;" />
      </div>

      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Item / Service</th>
              <th>Price</th>
              <th>Effect / Notes</th>
              <th>Vendor &amp; District</th>
            </tr>
          </thead>
          <tbody>
            ${filtered
              .map(
                (row) => `
              <tr>
                <td><strong>${esc(row.item)}</strong><div class="small muted">${esc(row.kind)}</div></td>
                <td class="price-cell">${esc(row.price)}</td>
                <td>${esc(row.effect)}</td>
                <td>
                  ${entityChip(row.shopId, row.shopName)}
                  <div class="small muted">${esc(districtName(row.districtId))} · ${esc(row.ownerName)}</div>
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;

    document.getElementById('ledgerKindSel').addEventListener('change', (e) => {
      f.ledgerKind = e.target.value;
      renderLedgerView(container);
    });
    document.getElementById('ledgerDistSel').addEventListener('change', (e) => {
      f.ledgerDistrict = e.target.value;
      renderLedgerView(container);
    });
    document.getElementById('ledgerSearchInput').addEventListener('input', (e) => {
      f.ledgerSearch = e.target.value;
      renderLedgerView(container);
      const inp = document.getElementById('ledgerSearchInput');
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    });
  }

  // -------------------------------------------------------------------------
  // View 10: DM Toolkit (Encounters, 48 Hooks, 10 Rumours, Events, Daily Life)
  // -------------------------------------------------------------------------
  function pickRandomEncounter(districtId) {
    const pool = districtId === 'all' ? CODEX.encounterPool : CODEX.encounterPool.filter((e) => e.districtId === districtId);
    const list = pool.length ? pool : CODEX.encounterPool;
    return list[Math.floor(Math.random() * list.length)];
  }

  function renderEncounterBoxHtml(enc) {
    return `
      <div class="badge badge-gold" style="margin-bottom:6px;">${esc(districtName(enc.districtId))}</div>
      <div style="font-family:var(--font-display);font-weight:700;margin-bottom:4px;">${esc(enc.title)}</div>
      <p class="small" style="margin:0 0 8px;">${esc(enc.desc)}</p>
      <div class="badge-row">
        ${(enc.linkIds || []).map((id) => entityChip(id)).join('')}
      </div>
    `;
  }

  function renderToolkitView(container) {
    const tab = state.filters.toolkitTab;
    const hDist = state.filters.hooksDistrict;
    const filteredHooks = hDist === 'all' ? CODEX.adventureHooks : CODEX.adventureHooks.filter((h) => h.districtId === hDist);

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="section-title">DM Toolkit, Rumours &amp; Living in Thaban</h1>
          <div class="muted small">Phase XI–XIII session runner: encounter generator, 48 hooks, 10 rumours, recurring events, customs &amp; festivals</div>
        </div>
      </div>

      <div class="pill-tabs">
        <button type="button" class="pill-tab ${tab === 'encounters' ? 'active' : ''}" data-tk-tab="encounters">🎲 Encounter Generator (${CODEX.encounterPool.length})</button>
        <button type="button" class="pill-tab ${tab === 'hooks' ? 'active' : ''}" data-tk-tab="hooks">🪝 Adventure Hooks (${CODEX.adventureHooks.length})</button>
        <button type="button" class="pill-tab ${tab === 'rumours' ? 'active' : ''}" data-tk-tab="rumours">👁 Rumours &amp; Truth (${CODEX.rumours.length})</button>
        <button type="button" class="pill-tab ${tab === 'living' ? 'active' : ''}" data-tk-tab="living">🏮 Daily Life, Customs &amp; Festivals</button>
      </div>

      <div id="tkContent"></div>
    `;

    const tk = document.getElementById('tkContent');

    if (tab === 'encounters') {
      const initialEnc = pickRandomEncounter('all');
      tk.innerHTML = `
        <div class="grid-2">
          <div class="card">
            <h2 class="card-title">Phase XIII — Thaban Encounter Generator</h2>
            <p class="card-desc">Choose a district and roll a lore-grounded street scene using actual Thaban NPCs, shops, factions, and secrets.</p>
            <div class="filter-bar" style="margin-bottom:8px;">
              <select id="mainEncDistSelect" style="flex:1;">
                <option value="all">All Districts</option>
                ${CODEX.districts.map((d) => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('')}
              </select>
              <button type="button" class="btn-gold" id="mainRollEncBtn">🎲 Generate Encounter</button>
            </div>
            <div class="callout" id="mainEncounterOutput" style="margin:0;">
              ${renderEncounterBoxHtml(initialEnc)}
            </div>
          </div>

          <div class="card">
            <h2 class="card-title">Recurring Junta Bazaar Events (${CODEX.bazaarEvents.length})</h2>
            <div class="data-table-wrap">
              <table class="data-table">
                <thead><tr><th>Event</th><th>Frequency</th><th>Description</th></tr></thead>
                <tbody>
                  ${CODEX.bazaarEvents.map((ev) => `<tr><td><strong>${esc(ev.name)}</strong></td><td><span class="badge badge-gold">${esc(ev.frequency)}</span></td><td>${esc(ev.description)}</td></tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      document.getElementById('mainRollEncBtn').addEventListener('click', () => {
        const dist = document.getElementById('mainEncDistSelect').value;
        document.getElementById('mainEncounterOutput').innerHTML = renderEncounterBoxHtml(pickRandomEncounter(dist));
      });
    } else if (tab === 'hooks') {
      tk.innerHTML = `
        <div class="filter-bar">
          <label class="small muted">Filter District:</label>
          <select id="hooksDistSel">
            <option value="all">All Districts (${CODEX.adventureHooks.length})</option>
            ${CODEX.districts.map((d) => `<option value="${esc(d.id)}" ${hDist === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}
          </select>
        </div>
        <div class="grid-3">
          ${filteredHooks
            .map(
              (h) => `
            <div class="card">
              <div class="card-top">
                <div class="card-title">${esc(h.title)}</div>
                <span class="badge badge-gold">${esc(districtName(h.districtId))}</span>
              </div>
              <div class="small muted">${esc(h.source)}</div>
              <p class="card-desc">${esc(h.summary)}</p>
            </div>`
            )
            .join('')}
        </div>
      `;
      document.getElementById('hooksDistSel').addEventListener('change', (e) => {
        state.filters.hooksDistrict = e.target.value;
        renderToolkitView(container);
      });
    } else if (tab === 'rumours') {
      tk.innerHTML = `
        <div class="card">
          <div class="card-top">
            <div>
              <h2 class="card-title">Phase XII — The City's Most Important Rumours</h2>
              <div class="small muted">Click any Truth pill to reveal/hide DM spoiler status (or toggle all)</div>
            </div>
            <button type="button" class="action-pill" id="toggleAllTruthsBtn">
              ${state.revealAllTruths ? '🙈 Hide All Truths' : '👁 Reveal All Truths'}
            </button>
          </div>
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>Rumour</th><th>Where It Circulates</th><th>DM Truth (Click to Reveal)</th></tr></thead>
              <tbody>
                ${CODEX.rumours
                  .map((r) => {
                    const shown = state.revealAllTruths || state.revealedTruthIds.has(r.id);
                    return `
                    <tr>
                      <td><strong>"${esc(r.text)}"</strong></td>
                      <td>${entityChip(r.districtId, r.where)}</td>
                      <td>
                        <button type="button" class="truth-pill ${shown ? '' : 'blurred'}" data-truth-id="${esc(r.id)}">
                          <span>${esc(r.truth)}</span>
                        </button>
                      </td>
                    </tr>`;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      document.getElementById('toggleAllTruthsBtn').addEventListener('click', () => {
        state.revealAllTruths = !state.revealAllTruths;
        renderToolkitView(container);
      });
      tk.querySelectorAll('[data-truth-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-truth-id');
          if (state.revealedTruthIds.has(id)) state.revealedTruthIds.delete(id);
          else state.revealedTruthIds.add(id);
          renderToolkitView(container);
        });
      });
    } else {
      const liv = CODEX.livingInThaban;
      tk.innerHTML = `
        <div class="grid-2" style="margin-bottom:18px;">
          <div class="card">
            <h2 class="card-title">A Typical Day in Thaban (6 Phases)</h2>
            ${liv.dailyRhythm
              .map(
                (p) => `
              <div class="callout" style="margin:0;">
                <div class="callout-title">${esc(p.time)}</div>
                <div class="small">${esc(p.summary)}</div>
              </div>`
              )
              .join('')}
          </div>

          <div class="card">
            <h2 class="card-title">Cultural Customs &amp; Hospitality</h2>
            ${liv.customs
              .map(
                (c) => `
              <div class="callout lapis" style="margin:0;">
                <div class="callout-title">${esc(c.name)}</div>
                <div class="small">${esc(c.detail)}</div>
              </div>`
              )
              .join('')}
          </div>
        </div>

        <div class="card">
          <h2 class="card-title">Annual Festivals &amp; Celebrations</h2>
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>Festival</th><th>Timing</th><th>Description</th></tr></thead>
              <tbody>
                ${liv.festivals.map((fv) => `<tr><td><strong>${esc(fv.name)}</strong></td><td><span class="badge badge-gold">${esc(fv.timing)}</span></td><td>${esc(fv.description)}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    container.querySelectorAll('[data-tk-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filters.toolkitTab = btn.getAttribute('data-tk-tab');
        renderToolkitView(container);
      });
    });
  }

  // -------------------------------------------------------------------------
  // View 11: Verbatim Source Gazetteer & Optional Reference Art
  // -------------------------------------------------------------------------
  function renderGazetteerView(container) {
    const ch = CODEX.rawChapters.find((c) => c.id === state.selectedChapterId) || CODEX.rawChapters[0];

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="section-title">Verbatim Source Gazetteer (${CODEX.rawChapters.length} Sections)</h1>
          <div class="muted small">Complete unmodified prose from Thaban.md (lines ${ch.startLine}–${ch.endLine})</div>
        </div>
      </div>

      <div class="gazetteer-layout">
        <div class="chapter-list">
          ${CODEX.rawChapters
            .map(
              (c) => `
            <button type="button" class="chapter-btn ${c.id === ch.id ? 'active' : ''}" data-pick-chapter="${esc(c.id)}">
              <div>${esc(c.title)}</div>
              <div class="small muted">Lines ${c.startLine}–${c.endLine}${c.images.length ? ` · ${c.images.length} art` : ''}</div>
            </button>`
            )
            .join('')}
        </div>

        <div class="card">
          <div class="card-top">
            <div>
              <div class="card-sub">${esc(ch.phase)} · Lines ${ch.startLine}–${ch.endLine}</div>
              <h2 class="card-title" style="font-size:1.35rem;">${esc(ch.title)}</h2>
            </div>
          </div>
          <div class="prose" style="white-space:pre-wrap;">${formatMarkdownLight(ch.content)}</div>
          ${
            state.showRefArt && ch.images.length
              ? `
            <h3 class="font-display" style="margin-top:12px;">Reference Artwork Links (${ch.images.length})</h3>
            <div class="art-grid">
              ${ch.images
                .map(
                  (img) => `
                <a class="art-card" href="${esc(img.url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">
                  <img src="${esc(img.url)}" alt="${esc(img.caption)}" loading="lazy" onerror="this.style.display='none'" />
                  <div class="art-card-cap">${esc(img.caption)}</div>
                </a>`
                )
                .join('')}
            </div>`
              : ch.images.length
              ? `<div class="small muted">(${ch.images.length} reference art links in this chapter — enable "Ref Art" in the top bar to preview)</div>`
              : ''
          }
        </div>
      </div>
    `;

    container.querySelectorAll('[data-pick-chapter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedChapterId = btn.getAttribute('data-pick-chapter');
        renderGazetteerView(container);
      });
    });
  }

  function formatMarkdownLight(text) {
    return esc(text)
      .replace(/^###\s+(.+)$/gm, '<h4 class="font-display" style="color:var(--gold-bright);margin:14px 0 4px;">$1</h4>')
      .replace(/^##\s+(.+)$/gm, '<h3 class="font-display" style="color:var(--gold-bright);margin:16px 0 6px;">$1</h3>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');
  }

  // -------------------------------------------------------------------------
  // Universal Entity Detail Modal & DM Pinboard
  // -------------------------------------------------------------------------
  function renderPinnedList() {
    const list = document.getElementById('pinnedList');
    if (state.pins.length === 0) {
      list.innerHTML = '<div class="small muted">Click "📌 Pin" on any card or dossier to keep it ready here.</div>';
      return;
    }
    list.innerHTML = state.pins
      .map((id) => {
        const found = lookupEntity(id);
        if (!found) return '';
        const name = found.data.name || found.data.title;
        return `
        <div class="pinned-item" data-entity-id="${esc(id)}">
          <div>
            <div class="pinned-item-title">${esc(name)}</div>
            <div class="pinned-item-sub">${esc(found.kind.toUpperCase())}</div>
          </div>
          <button type="button" class="text-btn" data-unpin-id="${esc(id)}" title="Unpin">✕</button>
        </div>`;
      })
      .join('');

    list.querySelectorAll('[data-unpin-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePin(btn.getAttribute('data-unpin-id'));
      });
    });
  }

  function openEntityModal(id) {
    const found = lookupEntity(id);
    if (!found) return;
    const { kind, data } = found;

    // If District or Flagship opened from search/chip, show summary modal with shortcut to full tab
    document.getElementById('modalBreadcrumbs').textContent = `${kind.toUpperCase()} · ${districtName(data.districtId || (kind === 'district' ? data.id : ''))}`;

    const pinBtn = document.getElementById('modalPinBtn');
    const refreshPinBtn = () => {
      pinBtn.textContent = isPinned(id) ? '★ Pinned' : '📌 Pin';
    };
    refreshPinBtn();
    pinBtn.onclick = () => {
      togglePin(id);
      refreshPinBtn();
    };

    const body = document.getElementById('detailModalBody');
    body.innerHTML = buildModalHtml(kind, data);
    document.getElementById('detailModalBackdrop').classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('detailModalBackdrop').classList.add('hidden');
  }

  function buildModalHtml(kind, d) {
    if (kind === 'shop') {
      return `
        <div>
          <h2 class="hero-title" style="font-size:1.55rem;">${esc(d.name)}</h2>
          <div class="badge-row">
            <span class="badge badge-gold">${esc(d.tier)}</span>
            <span class="badge badge-turquoise">${esc(d.category)}</span>
            ${entityChip(d.districtId)}
            <span class="badge">${esc(d.subArea)}</span>
          </div>
        </div>
        <div><strong>Owner / Proprietor:</strong> ${d.ownerNpcId ? entityChip(d.ownerNpcId, d.ownerName) : esc(d.ownerName)}</div>
        <p class="prose" style="margin:0;">${esc(d.description)}</p>
        ${d.flagshipId ? `<div>${entityChip(d.flagshipId, 'View Full Flagship Hub Dossier')}</div>` : ''}
        ${
          d.pricedItems && d.pricedItems.length
            ? `
          <div>
            <h4 class="font-display" style="margin-bottom:6px;">Priced Stock &amp; Rates</h4>
            <div class="data-table-wrap">
              <table class="data-table">
                <thead><tr><th>Item / Service</th><th>Price</th><th>Effect / Detail</th></tr></thead>
                <tbody>
                  ${d.pricedItems.map((p) => `<tr><td><strong>${esc(p.item)}</strong></td><td class="price-cell">${esc(p.price)}</td><td>${esc(p.effect || '')}</td></tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>`
            : ''
        }
        ${d.inventory && d.inventory.length ? `<div><h4 class="font-display">Inventory &amp; Menu</h4><ul class="detail-list">${d.inventory.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>` : ''}
        ${d.services && d.services.length ? `<div><h4 class="font-display">Services Offered</h4><ul class="detail-list">${d.services.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>` : ''}
        ${d.specialties && d.specialties.length ? `<div class="callout" style="margin:0;"><div class="callout-title">Signature Specialties &amp; Commissions</div><ul class="detail-list small">${d.specialties.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>` : ''}
      `;
    }

    if (kind === 'npc') {
      return `
        <div>
          <h2 class="hero-title" style="font-size:1.55rem;">${esc(d.name)}</h2>
          <div class="card-sub" style="font-size:0.95rem;margin-bottom:8px;">${esc(d.title)}</div>
          <div class="badge-row">
            <span class="badge badge-lapis">${esc(d.roleCategory)}</span>
            ${entityChip(d.districtId)}
            ${d.locationId ? entityChip(d.locationId) : ''}
            ${d.organisationId ? entityChip(d.organisationId) : ''}
          </div>
        </div>
        ${d.appearance ? `<p class="prose" style="margin:0;"><strong>Appearance:</strong> ${esc(d.appearance)}</p>` : ''}
        ${d.personality ? `<p class="prose" style="margin:0;"><strong>Personality &amp; Roleplay:</strong> ${esc(d.personality)}</p>` : ''}
        ${d.philosophy ? `<div class="callout" style="margin:0;"><div class="callout-title">Philosophy</div><div class="small">${esc(d.philosophy)}</div></div>` : ''}
        ${d.influence ? `<p class="card-desc"><strong>Influence &amp; Ties:</strong> ${esc(d.influence)}</p>` : ''}
        ${
          d.likes || d.dislikes
            ? `
          <div class="grid-2">
            ${d.likes ? `<div class="callout" style="margin:0;"><div class="callout-title">Likes</div><ul class="detail-list small">${d.likes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
            ${d.dislikes ? `<div class="callout crimson" style="margin:0;"><div class="callout-title">Dislikes</div><ul class="detail-list small">${d.dislikes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
          </div>`
            : ''
        }
        ${d.combatNotes ? `<div class="callout crimson" style="margin:0;"><div class="callout-title">D&amp;D 5e Encounter Guidance</div><div class="small">${esc(d.combatNotes)}</div></div>` : ''}
      `;
    }

    if (kind === 'organisation') {
      return `
        <div>
          <h2 class="hero-title" style="font-size:1.55rem;">${esc(d.name)}</h2>
          <div class="badge-row">
            <span class="badge badge-gold">${esc(d.category)}</span>
            <span class="badge badge-lapis">${esc(d.alignment)}</span>
            ${d.motto ? `<span class="badge">Motto: "${esc(d.motto)}"</span>` : ''}
          </div>
        </div>
        <div class="badge-row">
          ${d.leaderNpcId ? entityChip(d.leaderNpcId, 'Leader: ' + d.leaderName) : d.leaderName ? `<span class="badge">Leader: ${esc(d.leaderName)}</span>` : ''}
          ${d.hqId ? entityChip(d.hqId, 'HQ: ' + d.hqName) : d.hqName ? `<span class="badge">HQ: ${esc(d.hqName)}</span>` : ''}
        </div>
        <p class="prose" style="margin:0;">${esc(d.summary)}</p>
        ${d.appearance ? `<p class="card-desc"><strong>Uniform &amp; Insignia:</strong> ${esc(d.appearance)}</p>` : ''}
        ${d.structure ? `<div><h4 class="font-display">Structure &amp; Responsibilities</h4><ul class="detail-list">${d.structure.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>` : ''}
        ${d.statEquivalents ? `<div class="callout crimson" style="margin:0;"><div class="callout-title">5e Combat Equivalents (Level 11 Party)</div><ul class="detail-list small">${d.statEquivalents.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>` : ''}
        ${d.watchhouses ? `<div><h4 class="font-display">Watchhouses &amp; Precincts</h4><ul class="detail-list small">${d.watchhouses.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></div>` : ''}
        ${
          d.ministries
            ? `
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>Ministry</th><th>Scope</th><th>HQ</th></tr></thead>
              <tbody>${d.ministries.map((m) => `<tr><td><strong>${esc(m.name)}</strong></td><td>${esc(m.scope)}</td><td>${esc(m.hq)}</td></tr>`).join('')}</tbody>
            </table>
          </div>`
            : ''
        }
        ${d.notes ? `<div class="callout" style="margin:0;"><div class="callout-title">DM Notes</div><div class="small">${esc(d.notes)}</div></div>` : ''}
      `;
    }

    if (kind === 'place') {
      return `
        <div>
          <h2 class="hero-title" style="font-size:1.55rem;">${esc(d.name)}</h2>
          <div class="badge-row">
            <span class="badge badge-turquoise">${esc(d.type)}</span>
            <span class="badge">${esc(d.category)}</span>
            ${entityChip(d.districtId)}
          </div>
        </div>
        <p class="prose" style="margin:0;">${esc(d.description)}</p>
      `;
    }

    if (kind === 'flagship') {
      return `
        <div>
          <h2 class="hero-title" style="font-size:1.55rem;">${esc(d.name)}</h2>
          <div class="card-sub">${esc(d.subtitle)}</div>
        </div>
        <p class="prose" style="margin:0;">${esc(d.overview)}</p>
        <p class="card-desc">${esc(d.exterior)}</p>
        <button type="button" class="btn-gold" onclick="document.getElementById('detailModalBackdrop').classList.add('hidden')" data-go-view="flagships" data-sub-id="${esc(d.id)}">
          Open Complete Floor-by-Floor &amp; Rules View
        </button>
      `;
    }

    if (kind === 'district') {
      return `
        <div>
          <h2 class="hero-title" style="font-size:1.55rem;">${esc(d.name)} — ${esc(d.epithet)}</h2>
          <div class="badge-row">${d.character.map((c) => `<span class="badge badge-gold">${esc(c)}</span>`).join('')}</div>
        </div>
        <p class="prose" style="margin:0;">${esc(d.summary)}</p>
        <p class="card-desc"><strong>Architecture:</strong> ${esc(d.architecture)}</p>
        <button type="button" class="btn-gold" onclick="document.getElementById('detailModalBackdrop').classList.add('hidden')" data-go-view="districts" data-sub-id="${esc(d.id)}">
          Open Full ${esc(d.name)} District Codex
        </button>
      `;
    }

    if (kind === 'hook') {
      return `
        <div>
          <h2 class="hero-title" style="font-size:1.45rem;">${esc(d.title)}</h2>
          <div class="badge-row"><span class="badge badge-gold">${esc(d.source)}</span>${entityChip(d.districtId)}</div>
        </div>
        <p class="prose" style="margin:0;">${esc(d.summary)}</p>
      `;
    }

    return '<p class="muted">Details unavailable.</p>';
  }

  init();
})();

