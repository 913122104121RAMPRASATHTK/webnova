import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, rupees, errorText } from '../api.js';

export function Shop({ cart, setCart }) {
  const [list, setList] = useState(null), [q, setQ] = useState(''), [cat, setCat] = useState(''), [sort, setSort] = useState('name'), [error, setError] = useState('');
  useEffect(() => { api.get('/products').then((r) => setList(r.data)).catch((e) => setError(errorText(e))); }, []);
  if (error) return <div className="alert alert-danger">{error}</div>;
  if (!list) return <p>Loading products…</p>;
  const shown = list.filter((p) => (!cat || p.category === cat) && p.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : a.sellingPrice - b.sellingPrice);
  const add = (p) => {
    const found = cart.find((i) => i.id === p._id);
    if ((found?.quantity || 0) >= p.stockQuantity) return;
    setCart(found ? cart.map((i) => i.id === p._id ? { ...i, stockQuantity: p.stockQuantity, quantity: i.quantity + 1 } : i)
      : [...cart, { id: p._id, name: p.name, price: p.sellingPrice, stockQuantity: p.stockQuantity, quantity: 1 }]);
  };
  return (<>
    <div className="row g-2 mb-4">
      <div className="col-md-6"><input className="form-control" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="col-6 col-md-3"><select className="form-select" aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}>
        <option value="">All categories</option>{[...new Set(list.map((p) => p.category))].map((c) => <option key={c}>{c}</option>)}</select></div>
      <div className="col-6 col-md-3"><select className="form-select" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
        <option value="name">Sort by name</option><option value="price">Price: low to high</option></select></div>
    </div>
    {!shown.length && <p>No products found.</p>}
    <div className="row g-4">{shown.map((p) => (
      <div className="col-6 col-md-3" key={p._id}>
        {p.imageUrl ? <img className="photo" src={p.imageUrl} alt={p.name} /> : <div className="photo" />}
        <h2 className="h6 mt-2 mb-1">{p.name}</h2>
        <p className="small text-secondary mb-1">{p.description}</p>
        <p><strong>{rupees(p.sellingPrice)}</strong> {p.sellingPrice < p.originalPrice && <s className="text-secondary">{rupees(p.originalPrice)}</s>}</p>
        <button className="btn btn-primary btn-sm" disabled={!p.stockQuantity} onClick={() => add(p)}>{p.stockQuantity ? 'Add to cart' : 'Out of stock'}</button>
      </div>))}</div>
  </>);
}

export function Cart({ cart, setCart, session }) {
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const go = useNavigate();
  const change = (id, d) => setCart(cart.map((i) => i.id === id ? { ...i, quantity: i.quantity + d } : i).filter((i) => i.quantity > 0));
  async function order(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      await api.post('/orders', { ...Object.fromEntries(new FormData(e.target)), items: cart });
      setCart([]); go('/orders');
    } catch (err) { setError(errorText(err)); setBusy(false); }
  }
  if (!cart.length) return <p>Your cart is empty. <Link to="/">Browse products</Link></p>;
  return (<div style={{ maxWidth: 560 }}>
    {cart.map((i) => <div className="d-flex align-items-center gap-2 border-bottom py-2" key={i.id}>
      <span className="me-auto">{i.name} ({rupees(i.price)})</span>
      <button className="btn btn-sm btn-outline-secondary" aria-label="Decrease" onClick={() => change(i.id, -1)}>−</button>{i.quantity}
      <button className="btn btn-sm btn-outline-secondary" aria-label="Increase" disabled={i.stockQuantity !== undefined && i.quantity >= i.stockQuantity} onClick={() => change(i.id, 1)}>+</button>
      <button className="btn btn-sm btn-link text-danger" onClick={() => change(i.id, -i.quantity)}>Remove</button></div>)}
    <p className="h5 my-3">Total: {rupees(cart.reduce((s, i) => s + i.price * i.quantity, 0))}</p>
    {error && <div className="alert alert-danger">{error}</div>}
    {!session ? <Link className="btn btn-primary" to="/login">Log in to order</Link> : <form onSubmit={order} className="d-grid gap-2">
      <input className="form-control" name="name" placeholder="Full name" defaultValue={session.user.name} required />
      <input className="form-control" name="phone" placeholder="Phone, e.g. +919876543210" required />
      <textarea className="form-control" name="address" placeholder="Delivery address" required />
      <button className="btn btn-primary" disabled={busy}>Place order (Cash on Delivery)</button></form>}
  </div>);
}
