import { useEffect, useState } from 'react';
import { api } from '../api';
import LoadingIndicator from '../components/LoadingIndicator';
import { useAuth } from '../context/AuthContext';
import nigerianStates from '../../shared/nigerianStates.json';

const initial = { name: '', phone: '', city: '', state: '', active: true };
const initialStock = { funnelId: '', quantity: '' };
const initialTransfer = { targetRiderId: '', funnelId: '', quantity: '' };

export default function Riders() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [riders, setRiders] = useState([]);
  const [funnels, setFunnels] = useState([]);
  const [form, setForm] = useState(initial);
  const [stockForm, setStockForm] = useState(initialStock);
  const [stockRider, setStockRider] = useState(null);
  const [stockTransfer, setStockTransfer] = useState(null);
  const [transferForm, setTransferForm] = useState(initialTransfer);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState('');

  function load() {
    setLoading(true);
    setError('');
    Promise.all([api('/riders'), api('/funnels')])
      .then(([riderData, funnelData]) => { setRiders(riderData); setFunnels(funnelData); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }
  useEffect(load, []);

  function openAddForm() {
    setEditingId('');
    setForm(initial);
    setError('');
    setShowForm(true);
  }

  function openEditForm(rider) {
    setEditingId(rider._id);
    setForm({
      name: rider.name,
      phone: rider.phone,
      city: rider.city || '',
      state: rider.state || '',
      active: rider.active
    });
    setError('');
    setShowForm(true);
  }

  async function saveRider(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api(editingId ? `/riders/${editingId}` : '/riders', {
        method: editingId ? 'PATCH' : 'POST',
        body: JSON.stringify(form)
      });
      setForm(initial);
      setEditingId('');
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteRider(rider) {
    if (!window.confirm(`Delete ${rider.name}? Their order and inventory history will be kept. They must have no active deliveries or unresolved stock.`)) return;
    setDeletingId(rider._id);
    setError('');
    try {
      await api(`/riders/${rider._id}`, { method: 'DELETE' });
      setRiders((current) => current.filter((item) => item._id !== rider._id));
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId('');
    }
  }

  async function sendStock(event) {
    event.preventDefault();
    if (!isAdmin) {
      setError('Only an admin can record products sent to a rider.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api(`/riders/${stockRider._id}/stock`, {
        method: 'POST',
        body: JSON.stringify({ funnelId: stockForm.funnelId, quantity: Number(stockForm.quantity) })
      });
      setStockRider(null);
      setStockForm(initialStock);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmStockReceipt(rider, transfer) {
    if (!window.confirm(`Confirm that ${rider.name} has received ${transfer.quantity} × ${transfer.funnel?.productName || 'product'}?`)) return;
    setBusy(true);
    setError('');
    try {
      await api(`/riders/${rider._id}/stock-transfers/${transfer._id}/receive`, { method: 'PATCH' });
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function openStockTransfer(rider) {
    const firstItem = rider.stock?.[0];
    setStockTransfer(rider);
    setTransferForm({
      ...initialTransfer,
      funnelId: firstItem?.funnel?._id || '',
      quantity: firstItem ? String(firstItem.quantity) : ''
    });
    setError('');
  }

  const selectedTransferStock = stockTransfer?.stock?.find((item) => item.funnel?._id === transferForm.funnelId);

  async function transferStock(event) {
    event.preventDefault();
    if (!isAdmin) {
      setError('Only an admin can transfer products between riders.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api(`/riders/${stockTransfer._id}/stock-transfers`, {
        method: 'POST',
        body: JSON.stringify({
          targetRiderId: transferForm.targetRiderId,
          funnelId: transferForm.funnelId,
          quantity: Number(transferForm.quantity)
        })
      });
      setStockTransfer(null);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-content">
      <div className="page-toolbar"><p className="subtle-copy">See who’s carrying each parcel and how many items are still in their hands.</p>{isAdmin && <button className="button primary" onClick={openAddForm}><span>＋</span> Add dispatch rider</button>}</div>
      {error && <div className="form-error">{error}</div>}
      <section className="rider-note"><span>⌖</span><div><strong>A clear handover makes a better delivery.</strong><p>Record product stock sent to a rider here. Assign confirmed orders from their available stock in Orders; active delivery counts update automatically as orders are assigned and completed.</p></div></section>
      <div className="rider-grid">{loading ? <LoadingIndicator message="Loading riders…" /> : riders.map((rider, index) => <article className="rider-card" key={rider._id}>
        <div className="rider-card-top"><span className={`avatar rider-avatar rider-color-${index % 4}`}>{rider.name.slice(0, 1).toUpperCase()}</span><span className="active-mark"><i /> {rider.active ? 'On the team' : 'Inactive'}</span>{isAdmin && <><button type="button" className="icon-button small-button" title="Edit rider" aria-label={`Edit ${rider.name}`} onClick={() => openEditForm(rider)}>✎</button><button type="button" className="icon-button small-button delete-button" title="Delete rider" aria-label={`Delete ${rider.name}`} disabled={deletingId === rider._id} onClick={() => deleteRider(rider)}>{deletingId === rider._id ? '…' : '×'}</button></>}</div>
        <h3>{rider.name}</h3><a className="rider-phone" href={`tel:${rider.phone}`}>{rider.phone} <span>↗</span></a>
        <div className="rider-location"><span>⌖</span> {[rider.city, rider.state].filter(Boolean).join(', ') || 'Location not set'}</div>
        {rider.accessToken && <div className="rider-portal-actions"><button onClick={() => navigator.clipboard.writeText(`${window.location.origin}/rider/${rider.accessToken}`)}>Copy rider portal link</button><a href={`https://wa.me/${rider.phone.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi ${rider.name}, use this secure link to view your active GBN Supply Chain deliveries and update delivery outcomes: ${window.location.origin}/rider/${rider.accessToken}`)}`} target="_blank" rel="noreferrer">Share via WhatsApp ↗</a></div>}
        <div className="rider-inventory"><div><strong>{rider.inventory}</strong><span>items in rider’s possession</span></div><div className="inventory-icon">▣</div><small>{rider.availableStockItems} available + {rider.assignedDeliveryItems} on delivery</small></div>
        <div className="rider-stock"><div className="section-heading"><strong>Product inventory</strong>{isAdmin && <div className="rider-stock-actions"><button type="button" className="row-action" disabled={!rider.active} onClick={() => { setStockRider(rider); setStockForm(initialStock); setError(''); }}>Record stock sent +</button><button type="button" className="button secondary" title={rider.stock?.length ? 'Transfer available products to another rider' : 'This rider has no available stock to transfer'} disabled={!rider.active || !rider.stock?.length || riders.filter((candidate) => candidate.active && candidate._id !== rider._id).length === 0} onClick={() => openStockTransfer(rider)}>Transfer stock</button></div>}</div>
          <small>In transit to rider</small>{rider.inTransitStock?.length ? rider.inTransitStock.map((item) => <div className="rider-stock-item" key={item._id}><span>{item.quantity} × {item.funnel?.productName || 'Product'}{item.sourceRider?.name ? ` · from ${item.sourceRider.name}` : ''}</span><button type="button" className="row-action" disabled={busy} onClick={() => confirmStockReceipt(rider, item)}>Confirm rider receipt</button></div>) : <small>No shipments in transit.</small>}
          <small>Available with rider</small>{rider.stock?.length ? rider.stock.map((item) => <div className="rider-stock-item" key={item.funnel?._id}><span>{item.funnel?.productName || 'Product'}</span><strong>{item.quantity} available</strong></div>) : <small>No received product stock available.</small>}
        </div>
      </article>)}
      {!loading && !error && riders.length === 0 && isAdmin && <div className="empty-card"><span>⌖</span><h3>Meet your delivery team</h3><p>Add your first rider. Their current parcels will be counted as orders are handed over.</p><button className="button primary" onClick={openAddForm}>Add a rider <span>→</span></button></div>}</div>      {showForm && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setShowForm(false)}><section className="modal-card">
        <button className="modal-close" aria-label="Close" onClick={() => setShowForm(false)}>×</button><p className="eyebrow">YOUR LAST-MILE TEAM</p><h2>{editingId ? 'Edit dispatch rider' : 'Add a dispatch rider'}</h2><p className="modal-description">Keep their contact and coverage details close to the orders they carry.</p>
        <form className="form-stack" onSubmit={saveRider}>
          <label>Rider name<input required maxLength="100" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" /></label>
          <label>Phone number<input required type="tel" maxLength="24" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+234 800 000 0000" /></label>
          <label>
            Primary state
            <select required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })}>
              <option value="">Select state</option>
              {nigerianStates.map((state) => (
                <option key={state} value={state}>
                  {state === 'FCT' ? 'Abuja' : state}
                </option>
              ))}
            </select>
          </label>
          <label>Primary city / town<input required maxLength="100" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Enter primary city or town" /></label>
          {editingId && <label>Rider status<select value={form.active ? 'active' : 'inactive'} onChange={(e) => setForm({ ...form, active: e.target.value === 'active' })}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>}
          {error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="button primary" disabled={busy}>{busy ? (editingId ? 'Saving…' : 'Adding…') : editingId ? 'Save changes' : 'Add rider'} <span>→</span></button></div>
        </form>
      </section></div>}
      {stockRider && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setStockRider(null)}><section className="modal-card">
        <button className="modal-close" aria-label="Close" onClick={() => setStockRider(null)}>×</button><p className="eyebrow">LOCAL RIDER STOCK</p><h2>Record products sent to {stockRider.name}</h2><p className="modal-description">This records a shipment as in transit. It becomes available for order assignment after the rider confirms receipt in their portal.</p>
        <form className="form-stack" onSubmit={sendStock}>
          <label>Product<select required value={stockForm.funnelId} onChange={(event) => setStockForm({ ...stockForm, funnelId: event.target.value })}><option value="">Select a product</option>{funnels.filter((funnel) => funnel.active).map((funnel) => <option key={funnel._id} value={funnel._id}>{funnel.productName}</option>)}</select>{!funnels.some((funnel) => funnel.active) && <small>Create an active product funnel before recording stock.</small>}</label>
          <label>Quantity sent<input required type="number" min="1" max="10000" step="1" value={stockForm.quantity} onChange={(event) => setStockForm({ ...stockForm, quantity: event.target.value })} placeholder="Enter units sent" /></label>
          {error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button secondary" onClick={() => setStockRider(null)}>Cancel</button><button className="button primary" disabled={busy || !funnels.some((funnel) => funnel.active)}>{busy ? 'Saving…' : 'Mark as in transit'} <span>→</span></button></div>
        </form>
      </section></div>}
      {stockTransfer && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setStockTransfer(null)}><section className="modal-card">
        <button className="modal-close" aria-label="Close" onClick={() => setStockTransfer(null)}>×</button><p className="eyebrow">RIDER STOCK HANDOVER</p><h2>Transfer stock from {stockTransfer.name}</h2><p className="modal-description">Available stock will be removed from {stockTransfer.name} now and added to the receiving rider’s stock after they confirm receipt.</p>
        <form className="form-stack" onSubmit={transferStock}>
          <label>Product<select required value={transferForm.funnelId} onChange={(event) => {
            const funnelId = event.target.value;
            const item = stockTransfer.stock.find((stockItem) => stockItem.funnel?._id === funnelId);
            setTransferForm({ ...transferForm, funnelId, quantity: item ? String(item.quantity) : '' });
          }}><option value="">Select a product</option>{stockTransfer.stock.map((item) => <option key={item.funnel?._id} value={item.funnel?._id}>{item.funnel?.productName || 'Product'} ({item.quantity} available)</option>)}</select></label>
          <label>Receiving rider<select required value={transferForm.targetRiderId} onChange={(event) => setTransferForm({ ...transferForm, targetRiderId: event.target.value })}><option value="">Select a rider</option>{riders.filter((candidate) => candidate.active && candidate._id !== stockTransfer._id).map((candidate) => <option key={candidate._id} value={candidate._id}>{candidate.name}</option>)}</select>{riders.filter((candidate) => candidate.active && candidate._id !== stockTransfer._id).length === 0 && <small>Add another active rider before transferring stock.</small>}</label>
          <label>Quantity<input required type="number" min="1" max={selectedTransferStock?.quantity || 1} step="1" value={transferForm.quantity} onChange={(event) => setTransferForm({ ...transferForm, quantity: event.target.value })} /></label>
          {error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button secondary" onClick={() => setStockTransfer(null)}>Cancel</button><button className="button primary" disabled={busy || !selectedTransferStock || !riders.some((candidate) => candidate.active && candidate._id !== stockTransfer._id)}>{busy ? 'Transferring…' : 'Send to rider'} <span>→</span></button></div>
        </form>
      </section></div>}
    </div>
  );
}
