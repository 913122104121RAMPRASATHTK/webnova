
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "bootstrap/dist/css/bootstrap.min.css";
import "./styles.css";
import { api, errorText } from "./api.js";

const makeRequestId = () => globalThis.crypto?.randomUUID?.()
  || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function App() {
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [cart, setCart] = useState({});
  const [page, setPage] = useState("billing");
  const [payment, setPayment] = useState("");
  const [customer, setCustomer] = useState({ name: "", address: "", phone: "" });
  const [orderError, setOrderError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [savedOrder, setSavedOrder] = useState(null);
  const [requestId, setRequestId] = useState(makeRequestId);

  useEffect(() => {
    let active = true;
    api.get("/local-products")
      .then(({ data }) => {
        if (!Array.isArray(data)) throw new Error("The product API returned an invalid response.");
        const loaded = data.map((product) => ({
          id: String(product.productId),
          name: product.productName,
          regularPrice: Number(product.productPrice),
          mrp: Number(product.productMRP),
          price: Number(product.offerPrice),
        }));
        if (active) setProducts(loaded);
      })
      .catch((error) => { if (active) setProductsError(errorText(error)); })
      .finally(() => { if (active) setProductsLoading(false); });
    return () => { active = false; };
  }, []);

  const updateQuantity = (id, amount) => {
    setCart(prev => {
      const next = { ...prev };
      const quantity = (next[id] || 0) + amount;
      if (quantity <= 0) delete next[id];
      else next[id] = quantity;
      return next;
    });
  };

  const selected = products.filter(p => cart[p.id] > 0);
  const totalItems = selected.reduce((sum, p) => sum + cart[p.id], 0);
  const subtotal = selected.reduce((sum, p) => sum + p.price * cart[p.id], 0);
  const savings = selected.reduce((sum, p) => sum + Math.max(0, p.mrp - p.price) * cart[p.id], 0);
  const total = subtotal;

  const handleCustomer = e => {
    e.preventDefault();
    if (!selected.length) return;
    setOrderError("");
    setPage("payment");
  };

  const confirmOrder = async () => {
    if (submitting || !payment || !selected.length) return;
    setSubmitting(true);
    setOrderError("");
    try {
      const { data } = await api.post("/local-orders", {
        requestId,
        ownerName: customer.name,
        address: customer.address,
        phoneNo: customer.phone,
        paymentMethod: payment,
        items: selected.map((product) => ({ productId: product.id, quantity: cart[product.id] })),
      });
      setSavedOrder(data);
      setPage("success");
    } catch (error) {
      setOrderError(errorText(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="webnova">

      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">W</div>
          <div>
            <h4>WebNova</h4>
            <small>Billing System</small>
          </div>
        </div>

        <div className="sidebar-section">MAIN MENU</div>

        <button
          className={`side-link ${page === "billing" ? "active" : ""}`}
          onClick={() => setPage("billing")}
        >
          <span>▦</span> Billing
        </button>

        <button className="side-link" disabled>
          <span>▤</span> Products
        </button>

        <button className="side-link" disabled>
          <span>◷</span> Orders
        </button>

        <button className="side-link" disabled>
          <span>▥</span> Reports
        </button>

        <div className="sidebar-bottom">
          <div className="support-card">
            <span>Need help?</span>
            <p>help@webnova.com</p>
          </div>
          <small>© 2026 WebNova</small>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">

        <header className="topbar">
          <div>
            <h5>Welcome to WebNova</h5>
            <p>Billing & Retail Management</p>
          </div>
          <div className="admin-profile">
            <div className="avatar">A</div>
            <span>Admin</span>
          </div>
        </header>

        {page === "billing" && (
          <>
            <section className="page-heading">
              <div>
                <span className="eyebrow">SALES MANAGEMENT</span>
                <h2>New Billing</h2>
                <p>Select products and manage your billing.</p>
              </div>
              <div className="date-card">
                <span>Today's Billing</span>
                <strong>{totalItems} Items</strong>
              </div>
            </section>

            <div className="billing-layout">

              {/* PRODUCTS */}
              <section className="product-section">
                <div className="section-heading">
                  <div>
                    <h5>Product List</h5>
                    <small>Choose products for this order</small>
                  </div>
                  <span className="product-count">
                    {productsLoading ? "Loading…" : `${products.length} Products`}
                  </span>
                </div>

                <div className="product-list">
                  {productsLoading && <div className="alert alert-info mb-0">Loading products from the local workbook…</div>}
                  {productsError && <div className="alert alert-danger mb-0" role="alert">{productsError}</div>}
                  {!productsLoading && !productsError && products.length === 0 && <div className="empty-cart"><p>No products are listed in Product_Details yet.</p><small>Add products to the workbook and refresh this page.</small></div>}
                  {!productsLoading && !productsError && products.map(product => (
                    <div className="product-glass" key={product.id}>
                      <div className="product-icon" aria-hidden="true">{product.name.charAt(0).toUpperCase()}</div>
                      <div className="product-info">
                        <h6>{product.name}</h6>
                        <div className="price-row">
                          <strong>₹{product.price.toFixed(2)}</strong>
                          <del>₹{product.mrp.toFixed(2)}</del>
                        </div>
                        <small className="d-block text-secondary mt-1">Regular price ₹{product.regularPrice.toFixed(2)}</small>
                        {product.mrp > product.price && <span className="offer-label">Save ₹{(product.mrp - product.price).toFixed(2)}</span>}
                      </div>
                      <div className="quantity-control">
                        <button type="button" aria-label={`Decrease ${product.name}`} onClick={() => updateQuantity(product.id, -1)}>−</button>
                        <strong aria-live="polite">{cart[product.id] || 0}</strong>
                        <button type="button" aria-label={`Increase ${product.name}`} onClick={() => updateQuantity(product.id, 1)}>+</button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* BILL SUMMARY */}
              <aside className="bill-panel">
                <div className="bill-title">
                  <div>
                    <h5>Current Bill</h5>
                    <small>Order Summary</small>
                  </div>
                  <span className="cart-icon">▣</span>
                </div>

                <div className="bill-items">
                  {selected.length === 0 ? (
                    <div className="empty-cart">
                      <div>🛒</div>
                      <p>Your cart is empty</p>
                      <small>Select products to begin</small>
                    </div>
                  ) : selected.map(p => (
                    <div className="bill-item" key={p.id}>
                      <div>
                        <strong>{p.name}</strong>
                        <small>
                          ₹{p.price} × {cart[p.id]}
                        </small>
                      </div>
                      <strong>
                        ₹{p.price * cart[p.id]}
                      </strong>
                    </div>
                  ))}
                </div>

                <div className="bill-calculation">
                  <div>
                    <span>Total Items</span>
                    <strong>{totalItems}</strong>
                  </div>
                  <div>
                    <span>Subtotal</span>
                    <strong>₹{subtotal.toFixed(2)}</strong>
                  </div>
                  <div>
                    <span>You Save</span>
                    <strong className="saving">
                      ₹{savings.toFixed(2)}
                    </strong>
                  </div>
                </div>

                <div className="total-box">
                  <span>Grand Total</span>
                  <h3>₹{total.toFixed(2)}</h3>
                </div>

                <button
                  className="confirm-btn"
                  disabled={totalItems === 0}
                  onClick={() => setPage("customer")}
                >
                  Confirm Order <span>→</span>
                </button>

                <p className="secure-note">
                  Secure billing experience by WebNova
                </p>
              </aside>
            </div>
          </>
        )}

        {/* CUSTOMER DETAILS */}
        {page === "customer" && (
          <section className="checkout-card">
            <button className="back-btn" onClick={() => setPage("billing")}>
              ← Back to Billing
            </button>

            <span className="eyebrow">CHECKOUT</span>
            <h2>Customer Details</h2>
            <p>Enter customer information before payment.</p>

            <form onSubmit={handleCustomer}>
              <label>Customer Name</label>
              <input
                required
                value={customer.name}
                onChange={e => setCustomer({...customer, name:e.target.value})}
                placeholder="Enter customer name"
              />

              <label>Address</label>
              <textarea
                required
                value={customer.address}
                onChange={e => setCustomer({...customer, address:e.target.value})}
                placeholder="Enter delivery address"
              />

              <label>Phone Number</label>
              <input
                required
                type="tel"
                pattern="[0-9]{10}"
                value={customer.phone}
                onChange={e => setCustomer({...customer, phone:e.target.value})}
                placeholder="10-digit mobile number"
              />

              <div className="checkout-total">
                <span>Amount to Pay</span>
                <strong>₹{total.toFixed(2)}</strong>
              </div>

              <button className="confirm-btn" type="submit">
                Continue to Payment →
              </button>
            </form>
          </section>
        )}

        {/* PAYMENT */}
        {page === "payment" && (
          <section className="checkout-card">
            <button className="back-btn" onClick={() => setPage("customer")}>
              ← Back
            </button>

            <span className="eyebrow">PAYMENT</span>
            <h2>Select Payment Method</h2>
            <p>Choose how the customer wants to pay.</p>

            <div className="payment-options">
              {[
                {name:"Card", icon:"💳", detail:"Debit / Credit Card"},
                {name:"UPI", icon:"📱", detail:"UPI Payment"},
                {name:"Cash", icon:"💵", detail:"Cash Payment"},
              ].map(option => (
                <button
                  key={option.name}
                  className={`payment-option ${payment === option.name ? "selected" : ""}`}
                  onClick={() => setPayment(option.name)}
                >
                  <span className="payment-icon">{option.icon}</span>
                  <span>
                    <strong>{option.name}</strong>
                    <small>{option.detail}</small>
                  </span>
                  <span>{payment === option.name ? "●" : "○"}</span>
                </button>
              ))}
            </div>

            <div className="checkout-total">
              <span>Total Amount</span>
              <strong>₹{total.toFixed(2)}</strong>
            </div>

            {orderError && <div className="alert alert-danger mt-3" role="alert">{orderError}</div>}
            <button className="confirm-btn" disabled={!payment || submitting || !selected.length} onClick={confirmOrder}>
              {submitting ? "Saving order…" : "Confirm Order and Save →"}
            </button>
            <small className="demo-note">
              Card and UPI are demo-only records. No real payment will be processed.
            </small>
          </section>
        )}

        {/* SUCCESS */}
        {page === "success" && savedOrder && (
          <section className="success-card">
            <div className="success-icon">✓</div>
            <span className="eyebrow">ORDER SAVED</span>
            <h2>Order received</h2>
            <p>The order was saved to the local Excel workbook.</p>
            <div className="success-details">
              <div><span>Order ID</span><strong>{savedOrder.orderId}</strong></div>
              <div><span>Customer</span><strong>{savedOrder.ownerName}</strong></div>
              <div><span>Address</span><strong>{savedOrder.address}</strong></div>
              <div><span>Phone</span><strong>{savedOrder.phoneNo}</strong></div>
              <div><span>Items</span><strong>{savedOrder.quantity}</strong></div>
              <div><span>Payment method</span><strong>{savedOrder.paymentMethod}</strong></div>
              <div><span>Payment status</span><strong>{savedOrder.paymentStatus}</strong></div>
              <div><span>Total</span><strong>₹{Number(savedOrder.price).toFixed(2)}</strong></div>
            </div>
            {savedOrder.paymentMethod !== "Cash" && <small className="demo-note">Demo payment recorded only. No money was transferred.</small>}
            <button className="confirm-btn" onClick={() => {
              setCart({});
              setCustomer({ name: "", address: "", phone: "" });
              setSavedOrder(null);
              setOrderError("");
              setPayment("");
              setRequestId(makeRequestId());
              setPage("billing");
            }}>
              Create New Bill
            </button>
          </section>
        )}

      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
