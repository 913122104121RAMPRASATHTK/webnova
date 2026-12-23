import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, Navigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import './styles.css';
import { Shop, Cart } from './pages/Store.jsx';
import { Login, Orders } from './pages/Account.jsx';
import Admin from './pages/Admin.jsx';

const load = (k, d) => JSON.parse(localStorage.getItem(k) || 'null') ?? d;

function App() {
  const [session, setSession] = useState(() => load('session', null));
  const [cart, setCart] = useState(() => load('cart', []));
  useEffect(() => localStorage.setItem('cart', JSON.stringify(cart)), [cart]);
  const logout = () => { localStorage.removeItem('session'); setSession(null); };
  const signIn = (s) => { localStorage.setItem('session', JSON.stringify(s)); setSession(s); };
  const admin = session?.user.role === 'admin';
  return (
    <BrowserRouter>
      <nav className="navbar navbar-dark mb-4"><div className="container gap-3 justify-content-start">
        <Link className="navbar-brand fw-bold me-auto" to="/">WebNova</Link>
        <Link className="nav-link text-white" to="/cart">Cart ({cart.reduce((s, i) => s + i.quantity, 0)})</Link>
        {session && <Link className="nav-link text-white" to="/orders">My orders</Link>}
        {admin && <Link className="nav-link text-white" to="/admin">Admin</Link>}
        {session ? <button className="btn btn-sm btn-outline-light" onClick={logout}>Log out</button>
          : <Link className="btn btn-sm btn-light" to="/login">Log in</Link>}
      </div></nav>
      <main className="container pb-5">
        <Routes>
          <Route path="/" element={<Shop cart={cart} setCart={setCart} />} />
          <Route path="/cart" element={<Cart cart={cart} setCart={setCart} session={session} />} />
          <Route path="/login" element={session ? <Navigate to="/" /> : <Login signIn={signIn} />} />
          <Route path="/orders" element={session ? <Orders /> : <Navigate to="/login" />} />
          <Route path="/admin" element={admin ? <Admin /> : <Navigate to="/login" />} />
        </Routes>
      </main>
      <footer className="container small text-secondary py-3">Support: help@webnova.com</footer>
    </BrowserRouter>
  );
}
createRoot(document.getElementById('root')).render(<App />);
