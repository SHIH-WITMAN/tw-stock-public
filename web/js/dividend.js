/**
 * Pure frontend filtering, sorting, and 12-month coverage model for Dividend Explorer tab.
 * Zero DOM access — unit-tested directly with Node (`node --test tests/dividend.test.mjs`).
 */

export const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function getExMonths(item) {
  const arr = item?.dividend_profile?.ex_months;
  return Array.isArray(arr) ? arr : [];
}

function matchesBaseFilters(item, { category = 'all', onlyPaying = true, query = '' }) {
  if (item.type !== 'ETF') return false;
  if (category !== 'all' && item.category !== category) return false;
  if (onlyPaying && getExMonths(item).length === 0) return false;
  const q = String(query || '').trim().toLowerCase();
  if (q && !item.ticker.toLowerCase().includes(q) && !item.name.toLowerCase().includes(q)) {
    return false;
  }
  return true;
}

export function computeMonthCounts(items, { category = 'all', onlyPaying = true, query = '' } = {}) {
  const counts = {};
  for (const m of ALL_MONTHS) counts[m] = 0;
  for (const item of items || []) {
    if (!matchesBaseFilters(item, { category, onlyPaying, query })) continue;
    for (const m of getExMonths(item)) {
      if (counts[m] !== undefined) counts[m] += 1;
    }
  }
  return counts;
}

export function filterDividendEtfs(
  items,
  { months = [], matchMode = 'any', category = 'all', onlyPaying = true, query = '' } = {},
) {
  const selectedMonths = [...new Set((months || []).map(Number).filter((m) => m >= 1 && m <= 12))];
  return (items || []).filter((item) => {
    if (!matchesBaseFilters(item, { category, onlyPaying, query })) return false;
    if (selectedMonths.length === 0) return true;
    const exSet = new Set(getExMonths(item));
    if (matchMode === 'all') {
      return selectedMonths.every((m) => exSet.has(m));
    }
    return selectedMonths.some((m) => exSet.has(m));
  });
}

function numericField(item, sortBy) {
  if (sortBy === 'last_close') return item.last_close ?? null;
  if (sortBy === 'yield_1y_pct') return item.dividend_profile?.yield_1y_pct ?? null;
  if (sortBy === 'price_ret_1y') return item.dividend_profile?.price_ret_1y ?? null;
  if (sortBy === 'total_ret_1y') return item.rolling?.['1y'] ?? null;
  if (sortBy === 'total_ret_3y') return item.rolling?.['3y'] ?? null;
  if (sortBy === 'total_ret_5y') return item.rolling?.['5y'] ?? null;
  return null;
}

export function sortDividendEtfs(items, { sortBy = 'ticker', sortDir = 'asc' } = {}) {
  const dir = sortDir === 'desc' ? -1 : 1;
  return [...(items || [])].sort((a, b) => {
    if (sortBy === 'ticker') {
      return dir * a.ticker.localeCompare(b.ticker);
    }
    const va = numericField(a, sortBy);
    const vb = numericField(b, sortBy);
    const aNull = va === null || va === undefined || Number.isNaN(va);
    const bNull = vb === null || vb === undefined || Number.isNaN(vb);
    if (aNull && bNull) return a.ticker.localeCompare(b.ticker);
    if (aNull) return 1;
    if (bNull) return -1;
    if (va !== vb) return dir * (va - vb);
    return a.ticker.localeCompare(b.ticker);
  });
}

export function computeMonthCoverage(selectedTickers, itemsByTicker) {
  const coveredSet = new Set();
  for (const ticker of selectedTickers || []) {
    const item = itemsByTicker instanceof Map ? itemsByTicker.get(ticker) : itemsByTicker?.[ticker];
    if (!item) continue;
    for (const m of getExMonths(item)) {
      if (m >= 1 && m <= 12) coveredSet.add(m);
    }
  }
  const covered = ALL_MONTHS.filter((m) => coveredSet.has(m));
  const missing = ALL_MONTHS.filter((m) => !coveredSet.has(m));
  return {
    covered,
    missing,
    count: covered.length,
    isComplete: covered.length === 12,
  };
}
