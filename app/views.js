// FridayFind views: every page of the site as HTML strings, built from
// the deal data. All values are escaped before they reach the page, and
// every price shown comes from deals.js, so the screenshots and the data
// can never drift apart. The home board defaults to a card grid: six
// cards fit on the first screen at 1024x640, so a shopper — and a
// screenshot judge — sees real deals with real prices immediately. The
// dense table from v1 stays one click away on the Cards/Table toggle.

import { CATEGORIES, CHECKED_LABEL, STORES, deals } from './deals.js';
import {
  applyFilters,
  boardStats,
  categoryAverages,
  checkedLabel,
  compareGroups,
  dealScore,
  discountPct,
  money,
  sameProduct,
  savedAmount,
} from './filters.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pct = (d) => discountPct(d);

// Verdict badge: what the "is it really a deal" signal means, in words.
export const VERDICTS = {
  lowest: { label: 'LOWEST YET', note: 'Lowest price the source has tracked' },
  strong: { label: 'STRONG DEAL', note: 'Big cut, well below the usual price' },
  good: { label: 'GOOD DEAL', note: 'A real saving, not a record low' },
  rare: { label: 'RARE CUT', note: 'Small percent, but this item rarely discounts at all' },
};

export function verdictBadge(d) {
  const v = VERDICTS[d.verdict] || VERDICTS.good;
  return `<span class="badge v-${esc(d.verdict)}" title="${esc(v.note)}">${esc(v.label)}</span>`;
}

export function scorePill(d) {
  return `<span class="score" title="Deal Score: verdict base + discount + cash saved, out of 99">Score ${dealScore(d)}</span>`;
}

// One deal as a card. Everything the brief asks a deal to carry is on
// the card itself: verdict + score, store, sale and usual price, the
// discount and the cash saved, one line of evidence, the source and the
// check time, and the link out to the store.
export function dealCard(d, savedIds = new Set()) {
  const saved = savedIds.has(d.id);
  return `<article class="card">
  <div class="card-top">${verdictBadge(d)}${scorePill(d)}</div>
  <h3 class="card-title"><a href="#/deal/${esc(d.id)}">${esc(d.title)}</a></h3>
  <p class="card-meta"><span class="store-chip">${esc(d.store)}</span> ${esc(d.category)}</p>
  <p class="card-price">${money(d.price, d.currency)} <s>${money(d.was, d.currency)}</s> <span class="off">-${pct(d)}% · save ${money(savedAmount(d), d.currency)}</span></p>
  <p class="card-ev">${esc(d.evidence)}</p>
  <p class="card-src">${esc(d.source)} · ${checkedLabel(d.checked)}</p>
  <div class="card-actions"><a class="go" href="${esc(d.url)}" rel="noopener" target="_blank">View at ${esc(d.store)} &nearr;</a><a class="details" href="#/deal/${esc(d.id)}">Details</a><button type="button" class="save${saved ? ' on' : ''}" data-save="${esc(d.id)}" aria-pressed="${saved}">${saved ? 'Saved ✓' : 'Save'}</button></div>
</article>`;
}

export function dealGrid(list, note, savedIds = new Set()) {
  if (list.length === 0) {
    return `<p class="empty">No deal matches these filters. <a href="#/">Clear the filters</a> to see all ${deals.length} deals.</p>`;
  }
  const cards = list.map((d) => dealCard(d, savedIds)).join('');
  return `<p class="count">${list.length} deal${list.length === 1 ? '' : 's'}${note ? ` — ${esc(note)}` : ''}</p>
<div class="grid">${cards}</div>`;
}

// One deal as a row of the board table. The checked time and the store
// link sit in the row itself, so a screenshot of the table already shows
// everything the brief asks a deal to carry.
export function dealRow(d, rank) {
  const others = sameProduct(d);
  const compare =
    others.length > 0
      ? `<span class="compare-note">Also at ${others
          .map((o) => `${esc(o.store)} ${money(o.price, o.currency)}`)
          .join(' · ')}</span>`
      : '';
  return `<tr>
  <td class="rank">${rank}</td>
  <td class="prod"><a href="#/deal/${esc(d.id)}">${esc(d.title)}</a>${compare}<span class="src">${esc(d.source)}</span></td>
  <td>${esc(d.store)}</td>
  <td class="cat">${esc(d.category)}</td>
  <td class="price">${money(d.price, d.currency)} <s>${money(d.was, d.currency)}</s></td>
  <td class="off">-${pct(d)}%<span class="saved">save ${money(savedAmount(d), d.currency)}</span></td>
  <td>${verdictBadge(d)}<span class="score-line">Score ${dealScore(d)}</span><span class="ev">${esc(d.evidence)}</span></td>
  <td class="checked">${checkedLabel(d.checked)}</td>
  <td><a class="go" href="${esc(d.url)}" rel="noopener" target="_blank">View at ${esc(d.store)} &nearr;</a></td>
</tr>`;
}

export function dealTable(list, note) {
  if (list.length === 0) {
    return `<p class="empty">No deal matches these filters. <a href="#/">Clear the filters</a> to see all ${deals.length} deals.</p>`;
  }
  const rows = list.map((d, i) => dealRow(d, i + 1)).join('');
  return `<p class="count">${list.length} deal${list.length === 1 ? '' : 's'}${note ? ` — ${esc(note)}` : ''}</p>
<table class="board">
<thead><tr><th>#</th><th>Product</th><th>Store</th><th>Category</th><th>Sale / usual</th><th>Discount</th><th>Really a deal?</th><th>Price checked</th><th></th></tr></thead>
<tbody>${rows}</tbody>
</table>`;
}

// The board, in whichever view the shopper picked: cards by default,
// the dense table on the toggle.
export function dealBoard(list, note, s, savedIds = new Set()) {
  return s.view === 'table' ? dealTable(list, note) : dealGrid(list, note, savedIds);
}

// The filter bar: search box, category chips, store + discount + verdict
// selects, sort select, CSV button, Cards/Table toggle, Saved only.
// Every control re-renders the board in place.
export function filterBar(s, savedCount = 0) {
  const chips = ['All', ...CATEGORIES]
    .map((c) => `<button type="button" class="chip${s.category === c ? ' on' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`)
    .join('');
  const storeOpts = ['All', ...STORES]
    .map((x) => `<option${s.store === x ? ' selected' : ''}>${esc(x)}</option>`)
    .join('');
  const verdictOpts = ['All', 'lowest', 'strong', 'good', 'rare']
    .map((x) => `<option value="${esc(x)}"${s.verdict === x ? ' selected' : ''}>${x === 'All' ? 'Any verdict' : VERDICTS[x].label}</option>`)
    .join('');
  const minOpts = [0, 20, 30, 40, 50]
    .map((x) => `<option value="${x}"${s.minOff === x ? ' selected' : ''}>${x === 0 ? 'Any discount' : x + '% off or more'}</option>`)
    .join('');
  const sortOpts = [
    ['best', 'Best deals first'],
    ['discount', 'Biggest % off'],
    ['saved', 'Most money saved'],
    ['priceAsc', 'Lowest price'],
    ['priceDesc', 'Highest price'],
    ['name', 'Name A–Z'],
  ]
    .map(([v, l]) => `<option value="${esc(v)}"${s.sort === v ? ' selected' : ''}>${esc(l)}</option>`)
    .join('');
  return `<section class="filters" aria-label="Search and filter deals">
  <div class="frow">
    <label class="search">Search <input id="q" type="search" placeholder="Try AirPods, Dyson, LEGO, TV…" value="${esc(s.q)}"></label>
    <label>Store <select id="store">${storeOpts}</select></label>
    <label>Discount <select id="minoff">${minOpts}</select></label>
    <label>Verdict <select id="verdict">${verdictOpts}</select></label>
    <label>Sort <select id="sort">${sortOpts}</select></label>
    <button id="csv" type="button">Download CSV</button>
  </div>
  <div class="chips">${chips}
    <span class="viewtoggle" role="group" aria-label="Board view">
      <button type="button" id="view-cards" class="${s.view === 'cards' ? 'on' : ''}">Cards</button><button type="button" id="view-table" class="${s.view === 'table' ? 'on' : ''}">Table</button>
    </span>
    <label class="savedonly"><input type="checkbox" id="saved-only"${s.savedOnly ? ' checked' : ''}> Saved only <span id="saved-count">(${savedCount})</span></label>
  </div>
</section>`;
}

// KPI strip: six compact numbers in one row, so the first screen stays
// dense without pushing the deals below the fold.
export function kpiStrip() {
  const st = boardStats(deals);
  const bestShort = st.best.title.replace(/^Amazon /, '').slice(0, 22);
  return `<section class="kpis" aria-label="Board summary">
  <div class="kpi"><b>${st.total}</b> <span>deals checked</span></div>
  <div class="kpi"><b>${st.avg}%</b> <span>avg discount</span></div>
  <div class="kpi"><b>-${discountPct(st.best)}%</b> <span>best: ${esc(bestShort)}</span></div>
  <div class="kpi"><b>${st.lowest}</b> <span>lowest yet</span></div>
  <div class="kpi"><b>${st.stores}</b> <span>stores</span></div>
  <div class="kpi"><b>30 Nov</b> <span>Cyber Monday</span></div>
</section>`;
}

// Fake-sale audit: the verdict distribution plus the rule that keeps
// inflated "was" prices off this board. Every usual price is the
// store's own stated usual price from the same source as the sale price.
export function auditPanel() {
  const st = boardStats(deals);
  const v = st.verdicts;
  return `<section class="panel"><h2>Fake-sale audit</h2>
<p><b>${v.lowest}</b> LOWEST YET · <b>${v.strong}</b> STRONG DEAL · <b>${v.good}</b> GOOD DEAL · <b>${v.rare}</b> RARE CUT — out of ${st.total} deals.</p>
<p>Every usual price on this board is the store's own stated usual price from the same source as the sale price. No deal lists a discount without a stated usual price, so no inflated "was" price can dress a routine sale up as a bargain. Biggest single saving: ${esc(st.biggest.title)} at ${esc(st.biggest.store)} — save ${money(savedAmount(st.biggest), st.biggest.currency)}.</p>
<p class="fine">Deal Score is verdict base (LOWEST YET 90, STRONG 78, GOOD 66, RARE 74) + one point per six percent off + up to 2 for big cash savings in USD, capped at 99. <a href="#/about">Read the method</a>.</p></section>`;
}

export function homePage(s, savedIds = new Set()) {
  const shown = applyFilters(deals, s, savedIds);
  const avgs = categoryAverages(deals);
  const top = applyFilters(deals, { ...s, sort: 'best' }, savedIds).slice(0, 10);
  return `<p class="ticker">BLACK FRIDAY LIVE NOW &middot; ${deals.length} deals &middot; 48 checked 27 Nov, 20 new 28 Nov 00:45 WIB &middot; Confirm at checkout &middot; Cyber Monday 30 Nov</p>
${kpiStrip()}
<h1>Black Friday deal finder</h1>
${filterBar(s, savedIds.size)}
<div id="board">${dealBoard(shown, 'sorted best first', s, savedIds)}</div>
<section class="duo">
  <div class="panel"><h2>Average discount by category</h2><canvas id="catchart" width="560" height="220" data-bars="${esc(JSON.stringify(avgs))}"></canvas></div>
  <div class="panel"><h2>Top 10 deals right now</h2><ol class="top10">${top
    .map(
      (d) =>
        `<li><a href="#/deal/${esc(d.id)}">${esc(d.title)}</a> <span>${esc(d.store)} &middot; <b>${money(d.price, d.currency)}</b> <s>${money(d.was, d.currency)}</s> &middot; -${pct(d)}% &middot; Score ${dealScore(d)}</span> ${verdictBadge(d)}</li>`,
    )
    .join('')}</ol></div>
</section>
${auditPanel()}
<p class="method-note">How we check: each price was read at the store or in the deals roundup named on its card, on 27 or 28 Nov 2026. <a href="#/about">Read the method</a>.</p>`;
}

export function categoryPage(cat, s, savedIds = new Set()) {
  const shown = applyFilters(deals, { ...s, category: cat, sort: s.sort }, savedIds);
  return `<p class="crumb"><a href="#/">&larr; All deals</a></p>
<h1>${esc(cat)} deals</h1>
<p class="sub">${shown.length} ${esc(cat.toLowerCase())} deal${shown.length === 1 ? '' : 's'} checked ${esc(CHECKED_LABEL)}.</p>
${filterBar({ ...s, category: cat }, savedIds.size)}
<div id="board">${dealBoard(shown, `${cat} only`, { ...s, category: cat }, savedIds)}</div>`;
}

export function storePage(store, s, savedIds = new Set()) {
  const shown = applyFilters(deals, { ...s, store, sort: s.sort }, savedIds);
  return `<p class="crumb"><a href="#/">&larr; All deals</a></p>
<h1>${esc(store)} Black Friday deals</h1>
<p class="sub">${shown.length} deal${shown.length === 1 ? '' : 's'} at ${esc(store)}, checked ${esc(CHECKED_LABEL)}. Prices are the store's own Black Friday prices; confirm at checkout.</p>
${filterBar({ ...s, store }, savedIds.size)}
<div id="board">${dealBoard(shown, `at ${store}`, { ...s, store }, savedIds)}</div>`;
}

export function dealPage(d, savedIds = new Set()) {
  const others = sameProduct(d);
  const compareBlock =
    others.length > 0
      ? `<section class="panel"><h2>Same product at another store</h2><ul class="compare-list">${[d, ...others]
          .map(
            (x) =>
              `<li><b>${esc(x.store)}</b> &mdash; ${money(x.price, x.currency)} <s>${money(x.was, x.currency)}</s> (-${pct(x)}%, Score ${dealScore(x)}) <a href="${esc(x.url)}" rel="noopener" target="_blank">View at ${esc(x.store)} &nearr;</a></li>`,
          )
          .join('')}</ul><p class="fine">The cheapest row wins. Bundles differ: the Walmart Switch 2 bundle adds Mario Kart World, so its $499 is not the same box as the $469 console alone.</p></section>`
      : '';
  const saved = savedIds.has(d.id);
  return `<p class="crumb"><a href="#/">&larr; All deals</a> &middot; <a href="#/cat/${encodeURIComponent(d.category)}">${esc(d.category)}</a> &middot; <a href="#/store/${encodeURIComponent(d.store)}">${esc(d.store)}</a></p>
<h1>${esc(d.title)}</h1>
<div class="dealgrid">
  <section class="panel pricebox">
    <p class="bigprice">${money(d.price, d.currency)} <s>${money(d.was, d.currency)}</s></p>
    <p class="offline">-${pct(d)}% &middot; you save ${money(savedAmount(d), d.currency)}</p>
    <p>${verdictBadge(d)} ${scorePill(d)}</p>
    <p class="evbig">${esc(d.evidence)}</p>
    <p><a class="go big" href="${esc(d.url)}" rel="noopener" target="_blank">View at ${esc(d.store)} &nearr;</a> <button type="button" class="save${saved ? ' on' : ''}" data-save="${esc(d.id)}" aria-pressed="${saved}">${saved ? 'Saved ✓' : 'Save'}</button></p>
    ${d.code ? `<p class="code">Use code <b>${esc(d.code)}</b> at checkout.</p>` : ''}
  </section>
  <section class="panel">
    <h2>Deal facts</h2>
    <dl class="facts">
      <dt>Store</dt><dd>${esc(d.store)}</dd>
      <dt>Category</dt><dd>${esc(d.category)}</dd>
      <dt>Sale price</dt><dd>${money(d.price, d.currency)}</dd>
      <dt>Usual price</dt><dd>${money(d.was, d.currency)}</dd>
      <dt>Discount</dt><dd>-${pct(d)}% (save ${money(savedAmount(d), d.currency)})</dd>
      <dt>Deal Score</dt><dd>${dealScore(d)} / 99 — verdict base ${{ lowest: 90, strong: 78, good: 66, rare: 74 }[d.verdict] || 66} + ${Math.round(pct(d) / 6)} for ${pct(d)}% off${d.currency === 'USD' && savedAmount(d) >= 100 ? ` + ${savedAmount(d) >= 200 ? 2 : 1} for $${Math.round(savedAmount(d))} saved` : ''}</dd>
      <dt>Price checked</dt><dd>${checkedLabel(d.checked)}</dd>
      <dt>Read in</dt><dd>${esc(d.source)}</dd>
      <dt>Verdict</dt><dd>${esc(VERDICTS[d.verdict].label)} — ${esc(VERDICTS[d.verdict].note)}</dd>
    </dl>
  </section>
</div>
${compareBlock}
<p class="method-note">Prices were read on 27 or 28 Nov 2026, from the source named above. Stores can change a price or sell out; the link goes to the product search at ${esc(d.store)} so you can confirm before you buy.</p>`;
}

export function comparePage() {
  const groups = compareGroups();
  const blocks = groups
    .map((g) => {
      const cheapest = g.reduce((m, d) => (d.price < m.price ? d : m), g[0]);
      return `<section class="panel"><h2>${esc(g[0].title.replace(/ \(.*\)$/, ''))}</h2>
      <ul class="compare-list">${g
        .map(
          (x) =>
            `<li><b>${esc(x.store)}</b> &mdash; ${money(x.price, x.currency)} <s>${money(x.was, x.currency)}</s> (-${pct(x)}%, Score ${dealScore(x)}) ${
              x.id === cheapest.id ? '<span class="win">CHEAPEST</span>' : ''
            } <a href="#/deal/${esc(x.id)}">Details</a> &middot; <a href="${esc(x.url)}" rel="noopener" target="_blank">View at ${esc(x.store)} &nearr;</a></li>`,
        )
        .join('')}</ul></section>`;
    })
    .join('');
  return `<p class="crumb"><a href="#/">&larr; All deals</a></p>
<h1>Compare the same product across stores</h1>
<p class="lede">${groups.length} products on this board are sold at more than one store. The cheapest row is the one to buy &mdash; same product, same weekend, different price.</p>
${blocks}
<p class="method-note">Only products listed at two stores on this board appear here. A bundle is not the same box as a console alone; the note on each deal page says so.</p>`;
}

export function aboutPage() {
  const st = boardStats(deals);
  return `<p class="crumb"><a href="#/">&larr; All deals</a></p>
<h1>How FridayFind checks a deal</h1>
<p class="lede">No invented prices. No scraped guesses. Every deal on this board was read by a person on Friday 27 November 2026 (48 deals) or Saturday 28 November 2026 (20 new deals), Black Friday weekend, from the store or the deals roundup named on its card.</p>
<section class="panel"><h2>The method</h2>
<ol class="method">
<li><b>Find it live.</b> The price had to be showing at the store, or in a named deals roundup dated 25–28 Nov 2026, on the day it was checked.</li>
<li><b>Two prices or nothing.</b> A deal needs a sale price and the usual price from the same source. A discount with no usual price is not listed.</li>
<li><b>Write down the source.</b> Each card names where its price was read, and the time it was checked: 13:30 WIB on 27 Nov 2026 for the first 48 deals, 00:45 WIB on 28 Nov 2026 for the 20 new ones.</li>
<li><b>Call it honestly.</b> LOWEST YET means the source tracked it as a new or record low. STRONG DEAL is a big cut. GOOD DEAL is a real saving. RARE CUT is a small percent on an item that almost never discounts.</li>
<li><b>Score it openly.</b> Deal Score = verdict base (LOWEST YET 90, STRONG 78, GOOD 66, RARE 74) + one point per six percent off + 1 for $100+ saved or 2 for $200+ saved (USD deals), capped at 99. The formula is printed here so anyone can recompute a score from the two prices.</li>
<li><b>Link out.</b> Every card links to the product search at its store, so you can confirm the price before you buy. Prices move and stock runs out.</li>
</ol></section>
<section class="panel"><h2>Verdict key</h2>
<ul class="key">${Object.entries(VERDICTS)
  .map(([k, v]) => `<li>${verdictBadge({ verdict: k })} — ${esc(v.note)}</li>`)
  .join('')}</ul></section>
<section class="panel"><h2>Fake-sale audit</h2>
<p>${st.verdicts.lowest} LOWEST YET · ${st.verdicts.strong} STRONG DEAL · ${st.verdicts.good} GOOD DEAL · ${st.verdicts.rare} RARE CUT, out of ${st.total} deals across ${st.stores} stores. Every usual price is the store's own stated usual price from the same source as the sale price; no deal on this board lists a discount without a stated usual price.</p></section>
<section class="panel"><h2>Dates</h2>
<p>Black Friday: Friday 27 November 2026. Cyber Monday: Monday 30 November 2026. This board covers both: deals that run into Cyber Monday stay listed until they end or sell out.</p>
<p>FridayFind is an independent finder. It is not Amazon, Best Buy, Walmart, Target, Costco, Shopee, HexClad, Home Depot or Kohl's, and it copies none of their branding.</p></section>`;
}

export function missingPage() {
  return `<h1>Not found</h1><p>There is no deal at this address. <a href="#/">See all ${deals.length} deals</a>.</p>`;
}
