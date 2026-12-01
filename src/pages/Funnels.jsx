import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../api';
import LoadingIndicator from '../components/LoadingIndicator';
import { useAuth } from '../context/AuthContext';

const blankCmsContent = {
  heading: '',
  headingSize: 42,
  body: '',
  bodySize: 16,
  backgroundColor: '#fafaf7',
  imageUrl: '',
  imageAlt: '',
  videoUrl: '',
  formEnabled: true,
  formTitle: 'Place your order',
  formButtonText: 'Yes, place my order'
};

const blank = { name: '', productName: '', description: '', videoUrl: '', images: [], price: '', costPrice: '', regularPrice: '', currency: 'NGN', pixelId: '', template: 'default', cmsContent: blankCmsContent };

export default function Funnels() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [funnels, setFunnels] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(blank);
  const [editingId, setEditingId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState('');

  function load() {
    setLoading(true);
    setError('');
    api('/funnels')
      .then(setFunnels)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }
  useEffect(load, []);

  function openCreateForm() {
    setEditingId('');
    setForm(blank);
    setError('');
    setShowForm(true);
  }

  function openEditForm(funnel) {
    setEditingId(funnel._id);
    setForm({
      name: funnel.name,
      productName: funnel.productName,
      description: funnel.description || '',
      videoUrl: funnel.videoUrl || '',
      images: (funnel.images || []).map((url, index) => ({
        url,
        description: funnel.imageDescriptions?.[index] || ''
      })),
      price: String(funnel.price),
      costPrice: funnel.costPrice == null ? '' : String(funnel.costPrice),
      regularPrice: funnel.regularPrice == null ? '' : String(funnel.regularPrice),
      currency: funnel.currency || 'NGN',
      pixelId: funnel.pixelId || '',
      template: funnel.template || 'default',
      cmsContent: { ...blankCmsContent, ...(funnel.cmsContent || {}) }
    });
    setError('');
    setShowForm(true);
  }

  function updateImage(index, updates) {
    setForm((current) => ({
      ...current,
      images: current.images.map((image, imageIndex) => (
        imageIndex === index ? { ...image, ...updates } : image
      ))
    }));
  }

  function addImage() {
    setForm((current) => (
      current.images.length < 6
        ? { ...current, images: [...current.images, { url: '', description: '' }] }
        : current
    ));
  }

  function removeImage(index) {
    setForm((current) => ({
      ...current,
      images: current.images.filter((_, imageIndex) => imageIndex !== index)
    }));
  }

  async function saveFunnel(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = {
        ...form,
        videoUrl: form.videoUrl.trim(),
        images: form.images.filter((image) => image.url.trim()).map((image) => image.url.trim()),
        imageDescriptions: form.images
          .filter((image) => image.url.trim())
          .map((image) => image.description.trim())
      };
      await api(editingId ? `/funnels/${editingId}` : '/funnels', {
        method: editingId ? 'PATCH' : 'POST',
        body: JSON.stringify(payload)
      });
      setForm(blank);
      setEditingId('');
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteFunnel(funnel) {
    if (!window.confirm(`Delete "${funnel.productName}"? Its public page will be disabled. Existing orders and inventory history will be kept.`)) return;
    setDeletingId(funnel._id);
    setError('');
    try {
      await api(`/funnels/${funnel._id}`, { method: 'DELETE' });
      setFunnels((current) => current.filter((item) => item._id !== funnel._id));
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId('');
    }
  }

  return (
    <div className="page-content">
      <div className="page-toolbar"><div><p className="subtle-copy">A dedicated page for every product you’re ready to send out.</p></div>{isAdmin && <button className="button primary" onClick={openCreateForm}><span>＋</span> Create new funnel</button>}</div>
      {error && <div className="form-error">{error}</div>}
      <div className="funnel-callout"><span className="callout-icon">✳</span><div><strong>Made for the scroll-stopping moment.</strong><p>Share your funnel link in a Facebook ad. Meta Pixel events are sent when a customer views the page and places an order.</p></div></div>
      <div className="funnel-grid">{loading ? <LoadingIndicator message="Loading funnels…" /> : funnels.map((funnel, index) => (
        <article className="funnel-card" key={funnel._id}>
          <div className={`product-art art-${index % 4}`}>{funnel.images?.[0] ? <img src={funnel.images[0]} alt={funnel.productName} /> : funnel.videoUrl ? <span className="product-shape">▶</span> : <span className="product-shape">◈</span>}<span className="product-art-label">GBN / PRODUCT {String(index + 1).padStart(2, '0')}</span></div>
          <div className="funnel-card-body"><div className="funnel-card-top"><span className="active-mark"><i /> Live funnel</span><div className="funnel-card-actions">{isAdmin && <><button className="icon-button small-button" title="Edit funnel" aria-label={`Edit ${funnel.productName}`} onClick={() => openEditForm(funnel)}>✎</button><button className="icon-button small-button delete-button" title="Delete funnel" aria-label={`Delete ${funnel.productName}`} disabled={deletingId === funnel._id} onClick={() => deleteFunnel(funnel)}>{deletingId === funnel._id ? '…' : '×'}</button></>}<button className="icon-button small-button" title="Open funnel" aria-label={`Preview ${funnel.productName}`} onClick={() => window.open(`/f/${funnel.slug}`, '_blank', 'noopener,noreferrer')}>↗</button></div></div>
            <h3>{funnel.productName}</h3><p className="funnel-name">{funnel.name}</p><p className="funnel-template-label">{funnel.template === 'cms' ? 'Custom CMS page' : 'Default sales funnel'}</p><div className="funnel-card-footer"><strong>{money(funnel.price, funnel.currency)}</strong><Link to={`/f/${funnel.slug}`} target="_blank">Preview page <span>→</span></Link></div>
            <div className="funnel-url"><span>gbn.store/f/{funnel.slug}</span><button onClick={() => navigator.clipboard.writeText(`${window.location.origin}/f/${funnel.slug}`)}>Copy link</button></div>
          </div>
        </article>
      ))}
      {!loading && !error && funnels.length === 0 && isAdmin && <div className="empty-card"><span>⌁</span><h3>Your first funnel starts here</h3><p>Create a focused product page and connect it to your Facebook ad with a Meta Pixel.</p><button className="button primary" onClick={openCreateForm}>Create your first funnel <span>→</span></button></div>}
      </div>
      {showForm && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setShowForm(false)}><section className="modal-card">
        <button className="modal-close" aria-label="Close" onClick={() => setShowForm(false)}>×</button><p className="eyebrow">{editingId ? 'UPDATE YOUR PRODUCT PAGE' : 'A NEW WAY TO GET THERE'}</p><h2>{editingId ? 'Edit sales funnel' : 'Create a sales funnel'}</h2><p className="modal-description">{editingId ? 'Update the product details, images, and order page settings.' : 'Set up a product page designed to turn ad interest into a confirmed order.'}</p>
        <form className="form-stack" onSubmit={saveFunnel}>
          <label>Funnel name<input required maxLength="100" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Summer launch" /></label>
          <label>Product name<input required maxLength="120" value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value })} placeholder="What are you selling?" /></label>
          <label>Product description<textarea maxLength="1200" rows="3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What makes this product worth having?" /></label>
          <div className="template-picker">
            <span>Sales page pattern</span>
            <div className="template-options">
              <button type="button" className={form.template === 'default' ? 'selected' : ''} onClick={() => setForm({ ...form, template: 'default' })}>
                <strong>Current sales funnel</strong><small>Default product page with gallery, benefits and order form</small>
              </button>
              <button type="button" className={form.template === 'cms' ? 'selected' : ''} onClick={() => setForm({ ...form, template: 'cms' })}>
                <strong>Custom CMS page</strong><small>Choose page text, sizes, media and form options</small>
              </button>
            </div>
          </div>
          {form.template === 'cms' && <div className="cms-editor">
            <div className="funnel-image-heading"><span>CMS page content</span></div>
            <label>Page heading<input maxLength="160" value={form.cmsContent.heading} onChange={(e) => setForm({ ...form, cmsContent: { ...form.cmsContent, heading: e.target.value } })} placeholder={form.productName || 'Your page heading'} /></label>
            <div className="form-row">
              <label>Heading size (px)<input type="number" min="24" max="72" value={form.cmsContent.headingSize} onChange={(e) => setForm({ ...form, cmsContent: { ...form.cmsContent, headingSize: Number(e.target.value) } })} /></label>
              <label>Page background<input type="color" value={form.cmsContent.backgroundColor} onChange={(e) => setForm({ ...form, cmsContent: { ...form.cmsContent, backgroundColor: e.target.value } })} /></label>
            </div>
            <label>Page text<textarea maxLength="3000" rows="5" value={form.cmsContent.body} onChange={(e) => setForm({ ...form, cmsContent: { ...form.cmsContent, body: e.target.value } })} placeholder="Write the page content customers will see" /></label>
            <label>Text size (px)<input type="number" min="12" max="28" value={form.cmsContent.bodySize} onChange={(e) => setForm({ ...form, cmsContent: { ...form.cmsContent, bodySize: Number(e.target.value) } })} /></label>
            <label>CMS image URL<input type="url" maxLength="2048" value={form.cmsContent.imageUrl} onChange={(e) => setForm({ ...form, cmsContent: { ...form.cmsContent, imageUrl: e.target.value } })} placeholder="https://…" /></label>
            <label>Image description<input maxLength="200" value={form.cmsContent.imageAlt} onChange={(e) => setForm({ ...form, cmsContent: { ...form.cmsContent, imageAlt: e.target.value } })} placeholder="Accessible description" /></label>
            <label>CMS video URL <span className="optional">HTTPS · OPTIONAL</span><input type="url" maxLength="2048" value={form.cmsContent.videoUrl} onChange={(e) => setForm({ ...form, cmsContent: { ...form.cmsContent, videoUrl: e.target.value } })} placeholder="https://example.com/video.mp4" /></label>
            <label className="cms-toggle"><input type="checkbox" checked={form.cmsContent.formEnabled} onChange={(e) => setForm({ ...form, cmsContent: { ...form.cmsContent, formEnabled: e.target.checked } })} /><span>Show the order form on this page</span></label>
            {form.cmsContent.formEnabled && <>
              <label>Form heading<input maxLength="120" value={form.cmsContent.formTitle} onChange={(e) => setForm({ ...form, cmsContent: { ...form.cmsContent, formTitle: e.target.value } })} /></label>
              <label>Submit button text<input maxLength="60" value={form.cmsContent.formButtonText} onChange={(e) => setForm({ ...form, cmsContent: { ...form.cmsContent, formButtonText: e.target.value } })} /></label>
            </>}
          </div>}
          <label>Product video URL <span className="optional">OPTIONAL · DISPLAYED FIRST</span><input type="url" maxLength="2048" value={form.videoUrl} onChange={(e) => setForm({ ...form, videoUrl: e.target.value })} placeholder="https://example.com/product-video.mp4" /><small>Use a direct HTTPS link to an MP4 or WebM video. It will autoplay muted on the product page.</small></label>
          <div className="funnel-image-fields">
            <div className="funnel-image-heading"><span>Product images <span className="optional">UP TO 6</span></span>{form.images.length < 6 && <button className="row-action" type="button" onClick={addImage}>Add image +</button>}</div>
            {form.images.map((image, index) => <div className="funnel-image-field" key={index}>
              <div className="funnel-image-field-heading"><strong>Image {index + 1}</strong><button className="row-action delete-image" type="button" onClick={() => removeImage(index)}>Remove</button></div>
              <label>Image URL<input type="url" value={image.url} onChange={(event) => updateImage(index, { url: event.target.value })} placeholder="https://…" /></label>
              <label>Image description <span className="optional">OPTIONAL</span><textarea maxLength="500" rows="2" value={image.description} onChange={(event) => updateImage(index, { description: event.target.value })} placeholder="Describe what this image shows" /></label>
            </div>)}
            <small>Add direct image links. For an image that fills the frame without cropping, use a 4:3 image (recommended: 1200 × 900 px).</small>
          </div>
          <div className="form-row"><label>Price<input required type="number" min="0" step="1" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="25000" /></label><label>Currency<select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}><option value="NGN">NGN · Naira</option><option value="GHS">GHS · Cedi</option><option value="KES">KES · Shilling</option><option value="USD">USD · Dollar</option></select></label></div>
          <label>Product cost price per unit <span className="optional">OPTIONAL</span><input type="number" min="0" step="0.01" value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} placeholder={`Enter cost in ${form.currency}`} /><small>Used to calculate profit. New orders save this cost so future product cost changes won’t alter their profit history.</small></label>
          <label>Regular price <span className="optional">OPTIONAL</span><input type="number" min="0" step="0.01" value={form.regularPrice} onChange={(e) => setForm({ ...form, regularPrice: e.target.value })} placeholder="Enter the genuine regular price" /><small>Shown crossed out only when it’s higher than today’s price.</small></label>
          <label>Meta Pixel ID <span className="optional">OPTIONAL</span><input inputMode="numeric" maxLength="32" value={form.pixelId} onChange={(e) => setForm({ ...form, pixelId: e.target.value.replace(/\D/g, '') })} placeholder="Your Facebook Pixel ID" /><small>Purchase events will fire when an order is submitted.</small></label>
          {error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="button primary" disabled={busy}>{busy ? (editingId ? 'Saving…' : 'Creating…') : editingId ? 'Save changes' : 'Create funnel'} <span>→</span></button></div>
        </form>
      </section></div>}
    </div>
  );
}
