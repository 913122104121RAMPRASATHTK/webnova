import React, { useEffect, useState } from 'react';
import { api, rupees, errorText } from '../api.js';

export default function Admin() {
  const [products, setProducts] = useState([]), [orders, setOrders] = useState([]);
  const [edit, setEdit] = useState({}), [preview, setPreview] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [q, setQ] = useState('');
  const refresh = () => Promise.all([api.get('/products/all'), api.get('/orders/all')])
    .then(([p, o]) => { setProducts(p.data); setOrders(o.data); }).catch((e) => setError(errorText(e)));
  useEffect(() => { refresh(); }, []);
  const run = async (fn) => { setBusy(true); setError(''); try { await fn(); await refresh(); } catch (e) { setError(errorText(e)); } setBusy(false); };
  const pick = (p) => { setEdit(p); setPreview(p.imageUrl || ''); window.scrollTo(0, 0); };
  const submit = (e) => {
    e.preventDefault();
    const data = new FormData(e.target);
    run(async () => { await api[edit._id ? 'put' : 'post'](`/products/${edit._id || ''}`, data); e.target.reset(); pick({}); });
  };
  const field = (name, label, value, extra) => <div className="col-md-4"><label className="form-label">{label}</label>
    <input className="form-control" name={name} defaultValue={value} {...extra} /></div>;
  const num = { type: 'number', min: 0, step: '0.01', required: true };
  return (<>
    <h1 className="h4">{edit._id ? 'Edit product' : 'Add product'}</h1>
    {error && <div className="alert alert-danger">{error}</div>}
    <form key={edit._id || 'new'} onSubmit={submit} className="row g-2 mb-5">
      {field('name', 'Name', edit.name, { required: true })}
      {field('category', 'Category', edit.category, { required: true })}
      {field('sku', 'SKU', edit.sku, { required: true })}
      {field('price', 'Price (₹)', edit._id ? edit.originalPrice / 100 : '', num)}
      <div className="col-md-4"><label className="form-label">Discount type</label><select className="form-select" name="discountType" defaultValue={edit.discountType || 'percent'}>
        <option value="percent">Percentage</option><option value="fixed">Fixed (₹)</option></select></div>
      {field('discount', 'Discount', edit.discountType === 'fixed' ? edit.discountValue / 100 : edit.discountValue || 0, num)}
      {field('stockQuantity', 'Stock', edit.stockQuantity, { ...num, step: 1 })}
      <div className="col-md-4"><label className="form-label">Status</label><select className="form-select" name="isActive" defaultValue={String(edit.isActive ?? true)}>
        <option value="true">Active</option><option value="false">Inactive</option></select></div>
      <div className="col-md-4"><label className="form-label">Image (max 2 MB)</label><input className="form-control" type="file" name="image" accept="image/jpeg,image/png,image/webp"
        onChange={(e) => setPreview(e.target.files[0] ? URL.createObjectURL(e.target.files[0]) : edit.imageUrl || '')} /></div>
      <div className="col-12"><textarea className="form-control" name="description" placeholder="Description" defaultValue={edit.description} /></div>
      {preview && <div className="col-4 col-md-2"><img className="photo" src={preview} alt="Preview" /></div>}
      <div className="col-12"><button className="btn btn-primary me-2" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button>
        {edit._id && <button type="button" className="btn btn-link" onClick={() => pick({})}>Cancel edit</button>}</div>
    </form>
    <h2 className="h5">Products</h2>
    <input className="form-control mb-2" placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} />
    <div className="table-responsive"><table className="table align-middle"><thead><tr><th>Name</th><th>Price</th><th>Stock</th><th></th></tr></thead><tbody>
      {products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())).map((p) => <tr key={p._id}>
        <td>{p.name}{!p.isActive && ' (inactive)'}</td><td>{rupees(p.sellingPrice)}</td>
        <td>{p.stockQuantity}{p.stockQuantity < 5 && <span className="badge text-bg-warning ms-2">Low</span>}</td>
        <td className="text-end"><button className="btn btn-sm btn-link" onClick={() => pick(p)}>Edit</button>
          <button className="btn btn-sm btn-link text-danger" onClick={() => window.confirm(`Archive ${p.name}? It will no longer appear in the shop.`) && run(() => api.delete(`/products/${p._id}`))}>Archive</button></td></tr>)}
    </tbody></table></div>
    <h2 className="h5 mt-4">Orders</h2>
    {orders.map((o) => <div className="d-flex flex-wrap gap-2 align-items-center border-bottom py-2" key={o._id}>
      <span className="me-auto">{o.name} ({o.phone}), {rupees(o.total)}, {o.paymentStatus}<br /><small>{o.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}. {o.address}</small></span>
      <select className="form-select w-auto" aria-label="Order status" value={o.status} disabled={busy || o.status === 'Cancelled'}
        onChange={(e) => run(() => api.patch(`/orders/${o._id}`, { status: e.target.value }))}>
        {['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}</select>
      {o.paymentStatus !== 'Paid' && o.status === 'Delivered' && <button className="btn btn-sm btn-outline-success" onClick={() => run(() => api.patch(`/orders/${o._id}`, { paid: true }))}>Mark cash received</button>}
    </div>)}
  </>);
}
