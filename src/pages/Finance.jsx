import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import LoadingIndicator from '../components/LoadingIndicator';

const currencies = ['NGN', 'GHS', 'KES', 'USD'];
const currencyNames = { NGN: 'Naira', GHS: 'Cedi', KES: 'Shilling', USD: 'US Dollar' };

function localDateString(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function currentMonthRange() {
  const today = localDateString(new Date());
  return { from: `${today.slice(0, 7)}-01`, to: today };
}

function money(amount, currency) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2
  }).format(amount || 0);
}

function displayExpenseDate(value) {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString();
}

export default function Finance() {
  const [range, setRange] = useState(currentMonthRange);
  const [report, setReport] = useState(null);
  const [form, setForm] = useState(() => ({
    description: '',
    amount: '',
    currency: 'NGN',
    occurredAt: localDateString(new Date())
  }));
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadReport(from = range.from, to = range.to) {
    setLoading(true);
    setError('');
    setReport(null);
    try {
      const query = new URLSearchParams({ from, to });
      setReport(await api(`/finance?${query}`));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReport();
  }, []);

  function applyRange(event) {
    event.preventDefault();
    setMessage('');
    if (!range.from || !range.to || range.from > range.to) {
      setError('Choose a valid start and end date.');
      return;
    }
    loadReport(range.from, range.to);
  }

  async function addExpense(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await api('/expenses', {
        method: 'POST',
        body: JSON.stringify(form)
      });
      setMessage(form.occurredAt < range.from || form.occurredAt > range.to
        ? 'Expense saved. Its date is outside the selected period, so expand the date range to see it.'
        : 'Expense saved.');
      setForm((current) => ({ ...current, description: '', amount: '' }));
      loadReport();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-content">
      <div className="page-toolbar finance-toolbar">
        <p className="subtle-copy">Record business expenses and review profit for a date range. Results are grouped by currency.</p>
        <form className="analytics-date-filter" onSubmit={applyRange}>
          <label><span>From</span><input type="date" required value={range.from} max={range.to || undefined} onChange={(event) => setRange({ ...range, from: event.target.value })} /></label>
          <label><span>To</span><input type="date" required value={range.to} min={range.from || undefined} onChange={(event) => setRange({ ...range, to: event.target.value })} /></label>
          <button className="button primary" type="submit" disabled={loading}>Apply</button>
        </form>
      </div>
      {error && <div className="form-error finance-error">{error}<button className="button secondary" onClick={() => loadReport()}>Try again</button></div>}
      {message && <div className="finance-success">{message}</div>}

      <section className="finance-entry section-block">
        <div className="section-heading"><div><p className="eyebrow">EXPENSE LEDGER</p><h2>Record a business expense</h2></div></div>
        <form className="form-stack finance-expense-form" onSubmit={addExpense}>
          <label>Description<input required maxLength="160" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="e.g. Packaging, rent, advertising" /></label>
          <div className="form-row">
            <label>Amount<input required type="number" min="0.01" step="0.01" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} placeholder="Enter amount" /></label>
            <label>Currency<select value={form.currency} onChange={(event) => setForm({ ...form, currency: event.target.value })}>{currencies.map((currency) => <option key={currency} value={currency}>{currency} · {currencyNames[currency]}</option>)}</select></label>
          </div>
          <div className="form-row">
            <label>Expense date<input required type="date" value={form.occurredAt} onChange={(event) => setForm({ ...form, occurredAt: event.target.value })} /></label>
            <div className="finance-submit"><button className="button primary" disabled={saving}>{saving ? 'Saving…' : 'Add expense'} <span>＋</span></button></div>
          </div>
        </form>
      </section>

      {loading ? <LoadingIndicator message="Calculating profit…" /> : report && (
        <>
          <section className="analytics-table-section finance-results">
            <div className="section-heading"><div><p className="eyebrow">SELECTED PERIOD</p><h2>Profit summary</h2></div><span>{report.from} to {report.to}</span></div>
            {report.byCurrency.length ? report.byCurrency.map((item, index) => (
              <article className="finance-currency" key={item.currency}>
                <h3>{item.currency} · {currencyNames[item.currency] || item.currency}</h3>
                <div className="analytics-summary finance-summary">
                  <article className={`analytics-stat analytics-stat-${index % 4}`}><span>Remitted cash</span><strong>{money(item.remittedCash, item.currency)}</strong></article>
                  <article className="analytics-stat"><span>Product cost</span><strong>{money(item.costOfGoodsSold, item.currency)}</strong><small>{item.unpricedQuantity > 0 ? 'Recorded costs only' : 'Unit cost × remitted quantity'}</small></article>
                  <article className="analytics-stat"><span>Gross profit</span><strong>{item.grossProfit == null ? '—' : money(item.grossProfit, item.currency)}</strong><small>Remitted cash − product cost</small></article>
                  <article className="analytics-stat"><span>Expenses</span><strong>{money(item.expenseTotal, item.currency)}</strong><small>{item.expenseCount} recorded</small></article>
                  <article className="analytics-stat"><span>Net profit</span><strong>{item.netProfit == null ? '—' : money(item.netProfit, item.currency)}</strong><small>Gross profit − expenses</small></article>
                </div>
                {item.unpricedQuantity > 0 && <div className="finance-warning">{item.unpricedQuantity} remitted product {item.unpricedQuantity === 1 ? 'unit has' : 'units have'} no recorded cost. Profit is unavailable until you add product costs in <Link to="/funnels">Sales funnels</Link>.</div>}
              </article>
            )) : <div className="empty-card finance-empty"><span>₦</span><h3>No financial activity for this period</h3><p>Remitted orders and recorded expenses will appear here, grouped by currency.</p></div>}
          </section>

          <section className="analytics-table-section finance-expenses">
            <div className="section-heading"><div><p className="eyebrow">EXPENSE HISTORY</p><h2>Recorded expenses</h2></div><span>Showing {report.expenses.length} of {report.expenseCount}</span></div>
            <div className="table-wrap">
              <table className="analytics-table">
                <thead><tr><th>DATE</th><th>DESCRIPTION</th><th>AMOUNT</th></tr></thead>
                <tbody>{report.expenses.length ? report.expenses.map((expense) => (
                  <tr key={expense._id}><td>{displayExpenseDate(expense.occurredAt)}</td><td>{expense.description}</td><td><strong>{money(expense.amount, expense.currency)}</strong></td></tr>
                )) : <tr><td className="table-empty" colSpan="3">No expenses recorded in this period.</td></tr>}</tbody>
              </table>
            </div>
            {report.expenseCount > report.expenses.length && <p className="finance-list-note">Showing the 100 most recent expenses in this period. All {report.expenseCount} entries are included in profit calculations.</p>}
          </section>
        </>
      )}
    </div>
  );
}
