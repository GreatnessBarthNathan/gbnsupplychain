const Expense = require('../models/Expense');
const Funnel = require('../models/Funnel');
const Order = require('../models/Order');
const { calculateProfit } = require('../domain/finance');

const supportedCurrencies = ['NGN', 'GHS', 'KES', 'USD'];
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function parseCalendarDate(value) {
  if (typeof value !== 'string' || !datePattern.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

function parseRange(fromValue, toValue) {
  const start = parseCalendarDate(fromValue);
  const end = parseCalendarDate(toValue);
  if (!start || !end || start > end) return null;
  const endExclusive = new Date(end);
  endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
  return { start, endExclusive };
}

async function getFinanceReport(req, res, next) {
  try {
    const range = parseRange(req.query.from, req.query.to);
    if (!range) {
      return res.status(400).json({ message: 'Choose a valid date range using YYYY-MM-DD dates.' });
    }

    const owner = req.workspaceOwnerId;
    const expenseFilter = { owner, occurredAt: { $gte: range.start, $lt: range.endExclusive } };
    const [sales, expenseTotals, expenses, expenseCount] = await Promise.all([
      Order.aggregate([
        {
          $match: {
            owner,
            stage: 'transferred',
            remittedAt: { $gte: range.start, $lt: range.endExclusive }
          }
        },
        {
          $lookup: {
            from: Funnel.collection.name,
            localField: 'funnel',
            foreignField: '_id',
            as: 'product'
          }
        },
        { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
        {
          $set: {
            effectiveCostPrice: {
              $cond: [
                { $ne: [{ $ifNull: ['$costPrice', null] }, null] },
                '$costPrice',
                {
                  $cond: [
                    {
                      $or: [
                        { $eq: [{ $ifNull: ['$currency', null] }, null] },
                        { $eq: ['$currency', '$product.currency'] }
                      ]
                    },
                    '$product.costPrice',
                    null
                  ]
                }
              ]
            },
            effectiveCurrency: { $ifNull: ['$currency', { $ifNull: ['$product.currency', 'NGN'] }] }
          }
        },
        {
          $group: {
            _id: '$effectiveCurrency',
            remittedCash: { $sum: { $ifNull: ['$remittedAmount', 0] } },
            costOfGoodsSold: {
              $sum: { $multiply: [{ $ifNull: ['$effectiveCostPrice', 0] }, '$quantity'] }
            },
            unpricedQuantity: {
              $sum: { $cond: [{ $eq: ['$effectiveCostPrice', null] }, '$quantity', 0] }
            }
          }
        }
      ]),
      Expense.aggregate([
        { $match: expenseFilter },
        {
          $group: {
            _id: '$currency',
            expenseTotal: { $sum: '$amount' },
            count: { $sum: 1 }
          }
        }
      ]),
      Expense.find(expenseFilter)
        .select('description amount currency occurredAt')
        .sort({ occurredAt: -1, createdAt: -1 })
        .limit(100)
        .lean(),
      Expense.countDocuments(expenseFilter)
    ]);

    const byCurrency = new Map();
    for (const sale of sales) {
      byCurrency.set(sale._id, {
        currency: sale._id,
        remittedCash: sale.remittedCash,
        costOfGoodsSold: sale.costOfGoodsSold,
        unpricedQuantity: sale.unpricedQuantity,
        expenseTotal: 0,
        expenseCount: 0
      });
    }
    for (const expense of expenseTotals) {
      const item = byCurrency.get(expense._id) || {
        currency: expense._id,
        remittedCash: 0,
        costOfGoodsSold: 0,
        unpricedQuantity: 0,
        expenseTotal: 0,
        expenseCount: 0
      };
      item.expenseTotal = expense.expenseTotal;
      item.expenseCount = expense.count;
      byCurrency.set(expense._id, item);
    }

    res.json({
      from: req.query.from,
      to: req.query.to,
      byCurrency: [...byCurrency.values()]
        .map((item) => ({
          ...item,
          ...calculateProfit(item.remittedCash, item.costOfGoodsSold, item.expenseTotal, item.unpricedQuantity)
        }))
        .sort((first, second) => first.currency.localeCompare(second.currency)),
      expenses,
      expenseCount
    });
  } catch (error) {
    next(error);
  }
}

async function createExpense(req, res, next) {
  try {
    const { description, amount, currency, occurredAt } = req.body || {};
    const numericAmount = Number(amount);
    const expenseDate = parseCalendarDate(occurredAt);
    const normalizedCurrency = typeof currency === 'string' ? currency.toUpperCase() : '';
    if (typeof description !== 'string' || !description.trim() || description.trim().length > 160) {
      return res.status(400).json({ message: 'Enter an expense description of up to 160 characters.' });
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ message: 'Expense amount must be greater than zero.' });
    }
    if (!supportedCurrencies.includes(normalizedCurrency)) {
      return res.status(400).json({ message: 'Choose a supported expense currency.' });
    }
    if (!expenseDate) {
      return res.status(400).json({ message: 'Choose a valid expense date using YYYY-MM-DD format.' });
    }

    const expense = await Expense.create({
      owner: req.workspaceOwnerId,
      description: description.trim(),
      amount: numericAmount,
      currency: normalizedCurrency,
      occurredAt: expenseDate
    });
    res.status(201).json(expense);
  } catch (error) {
    next(error);
  }
}

module.exports = { createExpense, getFinanceReport };
