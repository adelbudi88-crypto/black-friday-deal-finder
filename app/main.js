// FridayFind main: hash routing and control wiring. The site is static
// files only, so every page is a hash route rendered from deals.js:
//
//   #/                 home: KPIs, card grid, chart, top 10, audit
//   #/cat/<category>   one category, same filters
//   #/store/<store>    one store, same filters
//   #/deal/<id>        one deal, with its facts and cross-store compare
//   #/compare          the same product at two stores, side by side
//   #/about            how each price was checked
//
// The board has two views — cards (default) and the dense table — and a
// save list kept in localStorage, so a shopper can shortlist deals and
// filter to them. A fresh browser has nothing saved, so screenshots are
// deterministic: every card starts unsaved.
//
// window.__shotReady is false while a page renders and true once it is
// on screen, so a screenshot script knows when to capture.

import { CATEGORIES, STORES, deals } from './deals.js';
import { applyFilters, defaultState, toCsv } from './filters.js';
import { drawCategoryChart } from './charts.js';
import {
  aboutPage,
  categoryPage,
  comparePage,
  dealBoard,
  dealPage,
  filterBar,
  homePage,
  missingPage,
  storePage,
} from './views.js';

const app = document.getElementById('app');
const state = defaultState();
let scope = { kind: 'home' };

// Saved deals, persisted across visits in this browser only. The key is
// versioned (v2) so a v1 save list can never leak into this board.
const SAVE_KEY = 'fridayfind-saved-v2';
const savedIds = new Set(JSON.parse(localStorage.getItem(SAVE_KEY) || '[]').filter((id) => deals.some((d) => d.id === id)));
function persistSaved() {
  localStorage.setItem(SAVE_KEY, JSON.stringify([...savedIds]));
}

function render() {
  window.__shotReady = false;
  const hash = location.hash || '#/';
  const catMatch = hash.match(/^#\/cat\/([^/?]+)/);
  const storeMatch = hash.match(/^#\/store\/([^/?]+)/);
  const dealMatch = hash.match(/^#\/deal\/([^/?]+)/);
  if (dealMatch) {
    const found = deals.find((d) => d.id === decodeURIComponent(dealMatch[1]));
    scope = { kind: 'deal' };
    document.title = `${found ? found.title : 'Not found'} | FridayFind`;
    app.innerHTML = found ? dealPage(found, savedIds) : missingPage();
  } else if (catMatch) {
    const cat = decodeURIComponent(catMatch[1]);
    scope = { kind: 'cat', value: cat };
    document.title = `${cat} deals | FridayFind`;
    app.innerHTML = CATEGORIES.includes(cat) ? categoryPage(cat, state, savedIds) : missingPage();
  } else if (storeMatch) {
    const store = decodeURIComponent(storeMatch[1]);
    scope = { kind: 'store', value: store };
    document.title = `${store} deals | FridayFind`;
    app.innerHTML = STORES.includes(store) ? storePage(store, state, savedIds) : missingPage();
  } else if (hash === '#/compare') {
    scope = { kind: 'compare' };
    document.title = 'Compare deals across stores | FridayFind';
    app.innerHTML = comparePage();
  } else if (hash === '#/about') {
    scope = { kind: 'about' };
    document.title = 'How we check a deal | FridayFind';
    app.innerHTML = aboutPage();
  } else {
    scope = { kind: 'home' };
    document.title = 'FridayFind — Black Friday deal finder';
    app.innerHTML = homePage(state, savedIds);
  }
  wireControls();
  const chart = app.querySelector('#catchart');
  if (chart) drawCategoryChart(chart);
  window.scrollTo(0, 0);
  window.__shotReady = true;
}

// Re-filter the board in place when a control changes, without losing
// the rest of the page. The board (cards or table) is the only part that
// re-renders; the filter bar keeps its own state.
function refreshBoard() {
  const board = document.getElementById('board');
  if (!board) return;
  const base = { ...state };
  if (scope.kind === 'cat') base.category = scope.value;
  if (scope.kind === 'store') base.store = scope.value;
  const shown = applyFilters(deals, base, savedIds);
  const note =
    scope.kind === 'cat'
      ? `${scope.value} only`
      : scope.kind === 'store'
        ? `at ${scope.value}`
        : 'sorted best first';
  board.innerHTML = dealBoard(shown, note, base, savedIds);
}

// The saved counter in the filter bar has to follow the list even when
// the board re-renders without the bar.
function refreshSavedCount() {
  const el = document.getElementById('saved-count');
  if (el) el.textContent = `(${savedIds.size})`;
}

function wireControls() {
  const q = app.querySelector('#q');
  if (q) {
    q.addEventListener('input', () => {
      state.q = q.value;
      refreshBoard();
    });
  }
  // Pressing / anywhere on the page jumps to the search box, so a
  // shopper hunting one product never has to scroll for it.
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== q && q) {
      e.preventDefault();
      q.focus();
    }
  });
  const pick = (id, key) => {
    const el = app.querySelector(id);
    if (el) {
      el.addEventListener('change', () => {
        state[key] = key === 'minOff' ? Number(el.value) : el.value;
        refreshBoard();
      });
    }
  };
  pick('#store', 'store');
  pick('#minoff', 'minOff');
  pick('#verdict', 'verdict');
  pick('#sort', 'sort');
  const savedOnly = app.querySelector('#saved-only');
  if (savedOnly) {
    savedOnly.addEventListener('change', () => {
      state.savedOnly = savedOnly.checked;
      refreshBoard();
    });
  }
  // Cards/Table toggle: re-render the board, and mark the active view.
  const viewCards = app.querySelector('#view-cards');
  const viewTable = app.querySelector('#view-table');
  if (viewCards && viewTable) {
    viewCards.addEventListener('click', () => {
      state.view = 'cards';
      viewCards.classList.add('on');
      viewTable.classList.remove('on');
      refreshBoard();
    });
    viewTable.addEventListener('click', () => {
      state.view = 'table';
      viewTable.classList.add('on');
      viewCards.classList.remove('on');
      refreshBoard();
    });
  }
  // Save buttons are re-rendered with the board, so one delegated
  // listener on the page catches them all, on cards and deal pages.
  app.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.category = chip.getAttribute('data-cat');
      if (scope.kind === 'home') render();
      else location.hash = state.category === 'All' ? '#/' : `#/cat/${encodeURIComponent(state.category)}`;
    });
  });
  const csv = app.querySelector('#csv');
  if (csv) {
    csv.addEventListener('click', () => {
      const base = { ...state };
      if (scope.kind === 'cat') base.category = scope.value;
      if (scope.kind === 'store') base.store = scope.value;
      const shown = applyFilters(deals, base, savedIds);
      const blob = new Blob([toCsv(shown)], { type: 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'fridayfind-black-friday-deals.csv';
      a.click();
      URL.revokeObjectURL(a.href);
    });
  }
}

// One delegated click handler for every Save button on the page. It
// toggles the id in the saved set, persists it, updates the button in
// place, and re-renders the board only when "Saved only" is on (so a
// just-unsaved card disappears from that filtered view at once).
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-save]');
  if (!btn) return;
  const id = btn.getAttribute('data-save');
  if (savedIds.has(id)) savedIds.delete(id);
  else savedIds.add(id);
  persistSaved();
  const saved = savedIds.has(id);
  btn.classList.toggle('on', saved);
  btn.setAttribute('aria-pressed', String(saved));
  btn.textContent = saved ? 'Saved ✓' : 'Save';
  refreshSavedCount();
  if (state.savedOnly) refreshBoard();
});

window.addEventListener('hashchange', render);
render();
