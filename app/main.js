// FridayFind main: hash routing and control wiring. The site is static
// files only, so every page is a hash route rendered from deals.js:
//
//   #/                 home: KPIs, top 10, chart, full filterable board
//   #/cat/<category>   one category, same filters
//   #/store/<store>    one store, same filters
//   #/deal/<id>        one deal, with its facts and cross-store compare
//   #/compare          the same product at two stores, side by side
//   #/about            how each price was checked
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
  dealPage,
  dealTable,
  homePage,
  missingPage,
  storePage,
} from './views.js';

const app = document.getElementById('app');
const state = defaultState();
let scope = { kind: 'home' };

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
    app.innerHTML = found ? dealPage(found) : missingPage();
  } else if (catMatch) {
    const cat = decodeURIComponent(catMatch[1]);
    scope = { kind: 'cat', value: cat };
    document.title = `${cat} deals | FridayFind`;
    app.innerHTML = CATEGORIES.includes(cat) ? categoryPage(cat, state) : missingPage();
  } else if (storeMatch) {
    const store = decodeURIComponent(storeMatch[1]);
    scope = { kind: 'store', value: store };
    document.title = `${store} deals | FridayFind`;
    app.innerHTML = STORES.includes(store) ? storePage(store, state) : missingPage();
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
    app.innerHTML = homePage(state);
  }
  wireControls();
  const chart = app.querySelector('#catchart');
  if (chart) drawCategoryChart(chart);
  window.scrollTo(0, 0);
  window.__shotReady = true;
}

// Re-filter the board in place when a control changes, without losing
// the rest of the page. The table is the only part that re-renders.
function refreshBoard() {
  const board = document.getElementById('board');
  if (!board) return;
  const base = { ...state };
  if (scope.kind === 'cat') base.category = scope.value;
  if (scope.kind === 'store') base.store = scope.value;
  const shown = applyFilters(deals, base);
  const note =
    scope.kind === 'cat'
      ? `${scope.value} only`
      : scope.kind === 'store'
        ? `at ${scope.value}`
        : 'sorted best first';
  board.innerHTML = dealTable(shown, note);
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
      const shown = applyFilters(deals, base);
      const blob = new Blob([toCsv(shown)], { type: 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'fridayfind-black-friday-deals.csv';
      a.click();
      URL.revokeObjectURL(a.href);
    });
  }
}

window.addEventListener('hashchange', render);
render();
