// FridayFind filters: the pure maths and list logic behind the board.
// Nothing here touches the DOM, so the same functions drive the home
// table, the category pages, the store pages and the CSV download.

import { deals } from './deals.js';

// Whole-number percent off, from the two prices the source states.
export function discountPct(d) {
  if (!d.was || d.was <= d.price) return 0;
  return Math.round((1 - d.price / d.was) * 100);
}

// Money saved at the sale price, in the deal's own currency.
export function savedAmount(d) {
  return Math.max(0, d.was - d.price);
}

// Verdict ranking, strongest first, for the "best first" sort.
export const VERDICT_RANK = { lowest: 0, strong: 1, good: 2, rare: 3 };

// One deal's money in the currency its store charges.
export function money(n, currency) {
  if (currency === 'IDR') return 'Rp' + Math.round(n).toLocaleString('id-ID');
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

// "27 Nov 2026, 13:30 WIB" from the stored UTC check time. WIB is
// UTC+7, so the hour wraps past midnight with modulo, not by adding 7
// to a late-evening UTC hour and printing 25:xx.
export function checkedLabel(iso) {
  const d = new Date(iso);
  const day = d.getUTCDate();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const hh = String((d.getUTCHours() + 7) % 24).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${day} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${hh}:${mm} WIB`;
}

// Filter + sort state. Every field has a default so a fresh page load
// and a shared link always render the same board.
export function defaultState() {
  return { q: '', category: 'All', store: 'All', minOff: 0, sort: 'best', verdict: 'All' };
}

export function applyFilters(list, s) {
  const q = s.q.trim().toLowerCase();
  let out = list.filter((d) => {
    if (s.category !== 'All' && d.category !== s.category) return false;
    if (s.store !== 'All' && d.store !== s.store) return false;
    if (s.verdict !== 'All' && d.verdict !== s.verdict) return false;
    if (discountPct(d) < s.minOff) return false;
    if (q && `${d.title} ${d.store} ${d.category}`.toLowerCase().indexOf(q) === -1) return false;
    return true;
  });
  const by = {
    best: (a, b) => VERDICT_RANK[a.verdict] - VERDICT_RANK[b.verdict] || discountPct(b) - discountPct(a),
    discount: (a, b) => discountPct(b) - discountPct(a) || savedAmount(b) - savedAmount(a),
    priceAsc: (a, b) => a.price - b.price,
    priceDesc: (a, b) => b.price - a.price,
    saved: (a, b) => savedAmount(b) - savedAmount(a),
    name: (a, b) => a.title.localeCompare(b.title),
  };
  return out.slice().sort(by[s.sort] || by.best);
}

// Board-wide numbers for the KPI strip. Average discount is the plain
// mean of the per-deal percents; best deal is the highest percent off.
export function boardStats(list) {
  const total = list.length;
  const avg = total ? Math.round(list.reduce((s, d) => s + discountPct(d), 0) / total) : 0;
  const best = list.reduce((m, d) => (discountPct(d) > discountPct(m) ? d : m), list[0]);
  const stores = new Set(list.map((d) => d.store)).size;
  const lowest = list.filter((d) => d.verdict === 'lowest').length;
  return { total, avg, best, stores, lowest };
}

// Average discount per category, for the bar chart on the home page.
export function categoryAverages(list) {
  const acc = {};
  list.forEach((d) => {
    acc[d.category] = acc[d.category] || { n: 0, sum: 0 };
    acc[d.category].n += 1;
    acc[d.category].sum += discountPct(d);
  });
  return Object.keys(acc)
    .map((c) => ({ category: c, n: acc[c].n, avg: Math.round(acc[c].sum / acc[c].n) }))
    .sort((a, b) => b.avg - a.avg);
}

// Same product at another store on this board, for the compare strip.
export function sameProduct(d) {
  if (!d.group) return [];
  return deals.filter((x) => x.group === d.group && x.id !== d.id);
}

// One row per deal, in the board's current order, for the CSV download.
export function toCsv(list) {
  const head = 'Product,Store,Category,Sale price,Usual price,Discount %,Saved,Checked (WIB),Verdict,Source,Store link';
  const esc = (v) => '"' + String(v).replace(/"/g, '""') + '"';
  const rows = list.map((d) =>
    [
      d.title,
      d.store,
      d.category,
      money(d.price, d.currency),
      money(d.was, d.currency),
      discountPct(d) + '%',
      money(savedAmount(d), d.currency),
      checkedLabel(d.checked),
      d.verdict,
      d.source,
      d.url,
    ]
      .map(esc)
      .join(','),
  );
  return [head, ...rows].join('\n');
}
