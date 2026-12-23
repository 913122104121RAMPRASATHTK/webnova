import React, { useEffect, useState } from 'react';
import { api, rupees, errorText } from '../api.js';

export function Login({ signIn }) {
  const [isNew, setNew] = useState(false), [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault(); setError('');
    try { signIn((await api.post(isNew ? '/auth/register' : '/auth/login', Object.fromEntries(new FormData(e.target)))).data); }
    catch (err) { setError(errorText(err)); }
  }
  return (<form onSubmit={submit} className="d-grid gap-2 mx-auto" style={{ maxWidth: 360 }}>
    <h1 className="h4">{isNew ? 'Create account' : 'Log in'}</h1>
    {error && <div className="alert alert-danger">{error}</div>}
    {isNew && <input className="form-control" name="name" placeholder="Name" required />}
    <input className="form-control" name="email" type="email" placeholder="Email" required />
    <input className="form-control" name="password" type="password" placeholder="Password" minLength={isNew ? 8 : 1} required />
    <button className="btn btn-primary">{isNew ? 'Create account' : 'Log in'}</button>
    <button type="button" className="btn btn-link" onClick={() => setNew(!isNew)}>{isNew ? 'I already have an account' : 'Create an account'}</button>
  </form>);
}

export function Orders() {
  const [list, setList] = useState(null), [error, setError] = useState('');
  useEffect(() => { api.get('/orders/mine').then((r) => setList(r.data)).catch((e) => setError(errorText(e))); }, []);
  if (error) return <div className="alert alert-danger">{error} Try logging in again.</div>;
  if (!list) return <p>Loading orders…</p>;
  if (!list.length) return <p>No orders yet.</p>;
  return list.map((o) => <div className="border-bottom py-3" key={o._id}>
    <strong>{rupees(o.total)}</strong>, {o.status}, {o.paymentStatus}
    <div className="small text-secondary">{new Date(o.createdAt).toLocaleString('en-IN')}: {o.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}</div></div>);
}
