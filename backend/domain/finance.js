function calculateProfit(remittedCash, costOfGoodsSold, expenseTotal, unpricedQuantity) {
  const roundAmount = (amount) => Math.round((amount + Number.EPSILON) * 100) / 100;
  const grossProfit = unpricedQuantity > 0 ? null : roundAmount(remittedCash - costOfGoodsSold);
  return {
    grossProfit,
    netProfit: grossProfit === null ? null : roundAmount(grossProfit - expenseTotal)
  };
}

module.exports = { calculateProfit };
