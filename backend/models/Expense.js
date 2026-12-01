const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    description: { type: String, required: true, trim: true, maxlength: 160 },
    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, required: true, enum: ['NGN', 'GHS', 'KES', 'USD'], default: 'NGN' },
    occurredAt: { type: Date, required: true }
  },
  { timestamps: true }
);

expenseSchema.index({ owner: 1, occurredAt: -1 });

module.exports = mongoose.model('Expense', expenseSchema);
