import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMonthCounts,
  filterDividendEtfs,
  sortDividendEtfs,
  computeMonthCoverage,
} from '../web/js/dividend.js';

const SAMPLE = [
  {
    ticker: '0056', name: '元大高股息', type: 'ETF', category: 'tw_equity', last_close: 46.97,
    rolling: { '1y': 44.24, '3y': 80.5, '5y': 140.2 },
    dividend_profile: { ex_months: [1, 4, 7, 10], yield_1y_pct: 8.5, price_ret_1y: 32.1 },
  },
  {
    ticker: '00878', name: '國泰永續高股息', type: 'ETF', category: 'tw_equity', last_close: 29.26,
    rolling: { '1y': 56.46, '3y': 92.1, '5y': 160.0 },
    dividend_profile: { ex_months: [2, 5, 8, 11], yield_1y_pct: 7.2, price_ret_1y: 45.0 },
  },
  {
    ticker: '00713', name: '元大台灣高息低波', type: 'ETF', category: 'tw_equity', last_close: 59.75,
    rolling: { '1y': 26.38, '3y': 65.0, '5y': null },
    dividend_profile: { ex_months: [3, 6, 9, 12], yield_1y_pct: 9.1, price_ret_1y: 16.0 },
  },
  {
    ticker: '00631L', name: '元大台灣50正2', type: 'ETF', category: 'leveraged', last_close: 25.4,
    rolling: { '1y': 68.44, '3y': 300.8, '5y': 325.4 },
    dividend_profile: { ex_months: [], yield_1y_pct: null, price_ret_1y: 68.44 },
  },
  {
    ticker: '00991A', name: '主動復華未來50', type: 'ETF', category: 'active_etf', last_close: 12.32,
    rolling: { '1y': null, '3y': null, '5y': null },
    dividend_profile: { ex_months: [10], yield_1y_pct: null, price_ret_1y: null },
  },
  {
    ticker: '2330', name: '台積電', type: 'STOCK', category: 'tw_stock', last_close: 1200,
    rolling: { '1y': 50.0, '3y': 150.0, '5y': 200.0 },
    dividend_profile: { ex_months: [3, 6, 9, 12], yield_1y_pct: 1.5, price_ret_1y: 48.0 },
  },
];

test('filterDividendEtfs excludes stocks, supports onlyPaying, any/all month matching, and category', () => {
  const paying = filterDividendEtfs(SAMPLE, { onlyPaying: true });
  assert.deepEqual(paying.map((x) => x.ticker), ['0056', '00878', '00713', '00991A']);

  const m10 = filterDividendEtfs(SAMPLE, { months: [10], matchMode: 'any', onlyPaying: true });
  assert.deepEqual(m10.map((x) => x.ticker), ['0056', '00991A']);

  const m1And10 = filterDividendEtfs(SAMPLE, { months: [1, 10], matchMode: 'all', onlyPaying: true });
  assert.deepEqual(m1And10.map((x) => x.ticker), ['0056']);

  const includeNonPaying = filterDividendEtfs(SAMPLE, { onlyPaying: false, category: 'leveraged' });
  assert.deepEqual(includeNonPaying.map((x) => x.ticker), ['00631L']);
});

test('computeMonthCounts counts ETFs per month excluding stocks', () => {
  const counts = computeMonthCounts(SAMPLE, { onlyPaying: true });
  assert.equal(counts[1], 1);
  assert.equal(counts[10], 2);
  assert.equal(counts[3], 1); // 2330 stock must NOT be counted
});

test('sortDividendEtfs defaults to ticker asc and always keeps null values at bottom', () => {
  const def = sortDividendEtfs(SAMPLE.filter((x) => x.type === 'ETF'));
  assert.deepEqual(def.map((x) => x.ticker), ['0056', '00631L', '00713', '00878', '00991A']);

  const byYieldDesc = sortDividendEtfs(SAMPLE.filter((x) => x.type === 'ETF'), { sortBy: 'yield_1y_pct', sortDir: 'desc' });
  assert.deepEqual(byYieldDesc.map((x) => x.ticker), ['00713', '0056', '00878', '00631L', '00991A']);

  const byYieldAsc = sortDividendEtfs(SAMPLE.filter((x) => x.type === 'ETF'), { sortBy: 'yield_1y_pct', sortDir: 'asc' });
  assert.deepEqual(byYieldAsc.map((x) => x.ticker), ['00878', '0056', '00713', '00631L', '00991A']);

  const by5YDesc = sortDividendEtfs(SAMPLE.filter((x) => x.type === 'ETF'), { sortBy: 'total_ret_5y', sortDir: 'desc' });
  assert.deepEqual(by5YDesc.map((x) => x.ticker), ['00631L', '00878', '0056', '00713', '00991A']);
});

test('computeMonthCoverage aggregates ex-dividend months across selected ETFs', () => {
  const byTicker = new Map(SAMPLE.map((x) => [x.ticker, x]));
  const two = computeMonthCoverage(['0056', '00878'], byTicker);
  assert.equal(two.count, 8);
  assert.equal(two.isComplete, false);
  assert.deepEqual(two.missing, [3, 6, 9, 12]);

  const three = computeMonthCoverage(['0056', '00878', '00713'], byTicker);
  assert.equal(three.count, 12);
  assert.equal(three.isComplete, true);
  assert.deepEqual(three.missing, []);
});
