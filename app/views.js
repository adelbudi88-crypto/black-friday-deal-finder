// FridayFind views: every page of the site as HTML strings, built from
// the deal data. All values are escaped before they reach the page, and
// every price shown comes from deals.js, so the screenshots and the data
// can never drift apart.

import { CATEGORIES, CHECKED_LABEL, STORES, deals } from './deals.js';
import {
  applyFilters,
  boardStats,
  categoryAverages,
  checkedLabel,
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
  <td>${verdictBadge(d)}<span class="ev">${esc(d.evidence)}</span></td>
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

// The filter bar: search box, category chips, store + discount + verdict
// selects, sort select, CSV button. Every control re-renders the table.
export function filterBar(s) {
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
  <div class="chips">${chips}</div>
</section>`;
}

// KPI strip: the first thing under the header, so the first screen is
// already dense with numbers a shopper can act on.
export function kpiStrip() {
  const st = boardStats(deals);
  return `<section class="kpis" aria-label="Board summary">
  <div class="kpi"><b>${st.total}</b><span>deals checked today</span></div>
  <div class="kpi"><b>${st.avg}%</b><span>average discount</span></div>
  <div class="kpi"><b>-${discountPct(st.best)}%</b><span>best deal: ${esc(st.best.title)}</span></div>
  <div class="kpi"><b>${st.lowest}</b><span>at their lowest yet</span></div>
  <div class="kpi"><b>${st.stores}</b><span>stores compared</span></div>
  <div class="kpi"><b>30 Nov</b><span>Cyber Monday next</span></div>
</section>`;
}

export function homePage(s) {
  const shown = applyFilters(deals, s);
  const avgs = categoryAverages(deals);
  const top = applyFilters(deals, { ...s, sort: 'best' }).slice(0, 10);
  return `<p class="ticker">BLACK FRIDAY LIVE NOW &middot; ${deals.length} deals checked ${esc(CHECKED_LABEL)} &middot; Prices change fast &mdash; confirm at checkout &middot; Cyber Monday 30 Nov</p>
${kpiStrip()}
<h1>Black Friday deal finder</h1>
<p class="lede">Every deal below was found and price-checked today, 27 November 2026, at the store named on its row. The verdict on each row says whether it is really a deal &mdash; a new low, a strong cut, or a routine sale dressed up as one.</p>
${filterBar(s)}
<h2 id="all">All deals</h2>
<div id="board">${dealTable(shown, 'sorted best first')}</div>
<section class="duo">
  <div class="panel"><h2>Average discount by category</h2><canvas id="catchart" width="560" height="220" data-bars="${esc(JSON.stringify(avgs))}"></canvas></div>
  <div class="panel"><h2>Top 10 deals right now</h2><ol class="top10">${top
    .map(
      (d) =>
        `<li><a href="#/deal/${esc(d.id)}">${esc(d.title)}</a> <span>${esc(d.store)} &middot; <b>${money(d.price, d.currency)}</b> <s>${money(d.was, d.currency)}</s> &middot; -${pct(d)}%</span> ${verdictBadge(d)}</li>`,
    )
    .join('')}</ol></div>
</section>
<p class="method-note">How we check: each price was read at the store or in the deals roundup named on its row, today 27 Nov 2026. <a href="#/about">Read the method</a>.</p>`;
}

export function categoryPage(cat, s) {
  const shown = applyFilters(deals, { ...s, category: cat, sort: s.sort });
  return `<p class="crumb"><a href="#/">&larr; All deals</a></p>
<h1>${esc(cat)} deals</h1>
<p class="lede">${shown.length} ${esc(cat.toLowerCase())} deal${shown.length === 1 ? '' : 's'} checked today, 27 November 2026.</p>
${filterBar({ ...s, category: cat })}
<div id="board">${dealTable(shown, `${cat} only`)}</div>`;
}

export function storePage(store, s) {
  const shown = applyFilters(deals, { ...s, store, sort: s.sort });
  return `<p class="crumb"><a href="#/">&larr; All deals</a></p>
<h1>${esc(store)} Black Friday deals</h1>
<p class="lede">${shown.length} deal${shown.length === 1 ? '' : 's'} at ${esc(store)}, checked today, 27 November 2026. Prices are the store's own Black Friday prices; confirm at checkout.</p>
${filterBar({ ...s, store })}
<div id="board">${dealTable(shown, `at ${store}`)}</div>`;
}

export function dealPage(d) {
  const others = sameProduct(d);
  const compareBlock =
    others.length > 0
      ? `<section class="panel"><h2>Same product at another store</h2><ul class="compare-list">${[d, ...others]
          .map(
            (x) =>
              `<li><b>${esc(x.store)}</b> &mdash; ${money(x.price, x.currency)} <s>${money(x.was, x.currency)}</s> (-${pct(x)}%) <a href="${esc(x.url)}" rel="noopener" target="_blank">View at ${esc(x.store)} &nearr;</a></li>`,
          )
          .join('')}</ul><p class="fine">The cheapest row wins. Bundles differ: the Walmart Switch 2 bundle adds Mario Kart World, so its $499 is not the same box as the $469 console alone.</p></section>`
      : '';
  return `<p class="crumb"><a href="#/">&larr; All deals</a> &middot; <a href="#/cat/${encodeURIComponent(d.category)}">${esc(d.category)}</a> &middot; <a href="#/store/${encodeURIComponent(d.store)}">${esc(d.store)}</a></p>
<h1>${esc(d.title)}</h1>
<div class="dealgrid">
  <section class="panel pricebox">
    <p class="bigprice">${money(d.price, d.currency)} <s>${money(d.was, d.currency)}</s></p>
    <p class="offline">-${pct(d)}% &middot; you save ${money(savedAmount(d), d.currency)}</p>
    <p>${verdictBadge(d)}</p>
    <p class="evbig">${esc(d.evidence)}</p>
    <p><a class="go big" href="${esc(d.url)}" rel="noopener" target="_blank">View at ${esc(d.store)} &nearr;</a></p>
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
      <dt>Price checked</dt><dd>${checkedLabel(d.checked)}</dd>
      <dt>Read in</dt><dd>${esc(d.source)}</dd>
      <dt>Verdict</dt><dd>${esc(VERDICTS[d.verdict].label)} — ${esc(VERDICTS[d.verdict].note)}</dd>
    </dl>
  </section>
</div>
${compareBlock}
<p class="method-note">Prices were read today, 27 Nov 2026, from the source named above. Stores can change a price or sell out; the link goes to the product search at ${esc(d.store)} so you can confirm before you buy.</p>`;
}

export function comparePage() {
  const groups = {};
  deals.forEach((d) => {
    if (d.group) (groups[d.group] = groups[d.group] || []).push(d);
  });
  const blocks = Object.values(groups)
    .filter((g) => g.length > 1)
    .map((g) => {
      const cheapest = g.reduce((m, d) => (d.price < m.price ? d : m), g[0]);
      return `<section class="panel"><h2>${esc(g[0].title.replace(/ \(.*\)$/, ''))}</h2>
      <ul class="compare-list">${g
        .map(
          (x) =>
            `<li><b>${esc(x.store)}</b> &mdash; ${money(x.price, x.currency)} <s>${money(x.was, x.currency)}</s> (-${pct(x)}%) ${
              x.id === cheapest.id ? '<span class="win">CHEAPEST</span>' : ''
            } <a href="#/deal/${esc(x.id)}">Details</a> &middot; <a href="${esc(x.url)}" rel="noopener" target="_blank">View at ${esc(x.store)} &nearr;</a></li>`,
        )
        .join('')}</ul></section>`;
    })
    .join('');
  return `<p class="crumb"><a href="#/">&larr; All deals</a></p>
<h1>Compare the same product across stores</h1>
<p class="lede">Three products on this board are sold at more than one store. The cheapest row is the one to buy &mdash; same product, same day, different price.</p>
${blocks}
<p class="method-note">Only products listed at two stores on this board appear here. A bundle is not the same box as a console alone; the note on each deal page says so.</p>`;
}

export function aboutPage() {
  return `<p class="crumb"><a href="#/">&larr; All deals</a></p>
<h1>How FridayFind checks a deal</h1>
<p class="lede">No invented prices. No scraped guesses. Every deal on this board was read by a person on Friday 27 November 2026, Black Friday, from the store or the deals roundup named on its row.</p>
<section class="panel"><h2>The method</h2>
<ol class="method">
<li><b>Find it live.</b> The price had to be showing at the store, or in a named deals roundup dated 25–27 Nov 2026, on 27 Nov 2026.</li>
<li><b>Two prices or nothing.</b> A deal needs a sale price and the usual price from the same source. A discount with no usual price is not listed.</li>
<li><b>Write down the source.</b> Each row names where its price was read, and the time it was checked: 13:30 WIB, 27 Nov 2026.</li>
<li><b>Call it honestly.</b> LOWEST YET means the source tracked it as a new or record low. STRONG DEAL is a big cut. GOOD DEAL is a real saving. RARE CUT is a small percent on an item that almost never discounts.</li>
<li><b>Link out.</b> Every row links to the product search at its store, so you can confirm the price before you buy. Prices move and stock runs out.</li>
</ol></section>
<section class="panel"><h2>Verdict key</h2>
<ul class="key">${Object.entries(VERDICTS)
  .map(([k, v]) => `<li>${verdictBadge({ verdict: k })} — ${esc(v.note)}</li>`)
  .join('')}</ul></section>
<section class="panel"><h2>Dates</h2>
<p>Black Friday: Friday 27 November 2026. Cyber Monday: Monday 30 November 2026. This board covers both: deals that run into Cyber Monday stay listed until they end or sell out.</p>
<p>FridayFind is an independent finder. It is not Amazon, Best Buy, Walmart, Target, Costco or Shopee, and it copies none of their branding.</p></section>`;
}

export function missingPage() {
  return `<h1>Not found</h1><p>There is no deal at this address. <a href="#/">See all ${deals.length} deals</a>.</p>`;
}
