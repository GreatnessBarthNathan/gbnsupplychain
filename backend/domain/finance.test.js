const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateProfit } = require('./finance');

test('profit uses remitted cash less product cost, then expenses', () => {
  assert.deepEqual(calculateProfit(1250, 700, 150, 0), {
    grossProfit: 550,
    netProfit: 400
  });
});

test('profit rounds monetary results to two decimal places', () => {
  assert.deepEqual(calculateProfit(100.1, 79.99, 5.05, 0), {
    grossProfit: 20.11,
    netProfit: 15.06
  });
});

test('profit is unavailable while a remitted product has no recorded cost', () => {
  assert.deepEqual(calculateProfit(1250, 700, 150, 2), {
    grossProfit: null,
    netProfit: null
  });
});
