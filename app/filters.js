// FridayFind filters: the pure maths and list logic behind the board.
// Nothing here touches the DOM, so the same functions drive the home
// cards, the table view, the category pages, the store pages and the
// CSV download.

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

// Deal Score, 0–99: one number that says how good a deal is, built only
// from the deal's own numbers so two cards can be compared at a glance.
// Base by verdict (a record low starts near the top), plus one point
// per six percent off, plus a bonus for big cash savings in USD.
// Sony XM5: 90 + 10 + 2 = 99. AirPods Pro 3: 90 + 7 + 1 = 98.
// Fire TV Stick 4K: 78 + 11 + 0 = 89. The formula is printed on the
// About page, so a shopper can check the score instead of trusting it.
export function dealScore(d) {
  const base = { lowest: 90, strong: 78, good: 66, rare: 74 }[d.verdict] ?? 66;
  let score = base + Math.round(discountPct(d) / 6);
  if (d.currency === 'USD') {
    const saved = savedAmount(d);
    if (saved >= 200) score += 2;
    else if (saved >= 100) score += 1;
  }
  return Math.min(99, Math.max(0, score));
}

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

// Filter + sort + view state. Every field has a default so a fresh page
// load and a shared link always render the same board.
export function defaultState() {
  return { q: '', category: 'All', store: 'All', minOff: 0, sort: 'best', verdict: 'All', view: 'cards', savedOnly: false };
}

export function applyFilters(list, s, savedIds = new Set()) {
  const q = s.q.trim().toLowerCase();
  let out = list.filter((d) => {
    if (s.category !== 'All' && d.category !== s.category) return false;
    if (s.store !== 'All' && d.store !== s.store) return false;
    if (s.verdict !== 'All' && d.verdict !== s.verdict) return false;
    if (s.savedOnly && !savedIds.has(d.id)) return false;
    if (discountPct(d) < s.minOff) return false;
    if (q && `${d.title} ${d.store} ${d.category}`.toLowerCase().indexOf(q) === -1) return false;
    return true;
  });
  const by = {
    best: (a, b) => VERDICT_RANK[a.verdict] - VERDICT_RANK[b.verdict] || discountPct(b) - discountPct(a) || dealScore(b) - dealScore(a),
    discount: (a, b) => discountPct(b) - discountPct(a) || savedAmount(b) - savedAmount(a),
    saved: (a, b) => savedAmount(b) - savedAmount(a) || discountPct(b) - discountPct(a),
    priceAsc: (a, b) => a.price - b.price,
    priceDesc: (a, b) => b.price - a.price,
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
  const verdicts = { lowest: 0, strong: 0, good: 0, rare: 0 };
  list.forEach((d) => {
    verdicts[d.verdict] = (verdicts[d.verdict] || 0) + 1;
  });
  const biggest = list.reduce((m, d) => (d.currency === 'USD' && savedAmount(d) > savedAmount(m) ? d : m), list[0]);
  return { total, avg, best, stores, lowest, verdicts, biggest };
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

// Cross-store groups: products listed at two or more stores, for the
// compare page. Each group is the list of deals for one product.
export function compareGroups() {
  const groups = {};
  deals.forEach((d) => {
    if (d.group) (groups[d.group] = groups[d.group] || []).push(d);
  });
  return Object.values(groups).filter((g) => g.length > 1);
}

// One row per deal, in the board's current order, for the CSV download.
export function toCsv(list) {
  const head = 'Product,Store,Category,Sale price,Usual price,Discount %,Saved,Deal score,Checked (WIB),Verdict,Source,Store link';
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
      dealScore(d),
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
