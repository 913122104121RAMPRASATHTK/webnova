
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "bootstrap/dist/css/bootstrap.min.css";
import "./styles.css";
import { api, errorText } from "./api.js";
import LoadingTransition from "./components/LoadingTransition.jsx";

const makeRequestId = () => globalThis.crypto?.randomUUID?.()
  || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const TRANSITION_DURATION_MS = 5500;
const MAX_PRODUCT_QUANTITY = 10;

function App() {
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [cart, setCart] = useState({});
  const [productQuantities, setProductQuantities] = useState({});
  const [page, setPage] = useState("billing");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [transitionTarget, setTransitionTarget] = useState(null);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [payment, setPayment] = useState("");
  const [customer, setCustomer] = useState({ name: "", address: "", phone: "" });
  const [orderError, setOrderError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [savedOrder, setSavedOrder] = useState(null);
  const [requestId, setRequestId] = useState(makeRequestId);
  const [notification, setNotification] = useState(null);
  const navigationTimer = useRef(null);
  const mainContentRef = useRef(null);

  useEffect(() => {
    if (!notification) return undefined;
    const timer = window.setTimeout(() => setNotification(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notification]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const closeOnEscape = (event) => { if (event.key === "Escape") setMobileMenuOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen && !transitioning && !submitting) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [mobileMenuOpen, transitioning, submitting]);

  useEffect(() => {
    if (!transitioning) return undefined;
    const timer = window.setTimeout(() => {
      if (transitionTarget) {
        if (mainContentRef.current) mainContentRef.current.scrollTop = 0;
        setPage(transitionTarget);
      }
      setTransitionTarget(null);
      setTransitioning(false);
    }, TRANSITION_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [transitioning, transitionTarget]);

  useEffect(() => () => window.clearTimeout(navigationTimer.current), []);

  useEffect(() => {
    if (page !== "success" || !savedOrder || submitting || transitioning) return undefined;
    navigationTimer.current = window.setTimeout(() => {
      setNotification(null);
      setTransitionTarget("orders");
      setTransitioning(true);
    }, 1800);
    return () => window.clearTimeout(navigationTimer.current);
  }, [page, savedOrder, submitting, transitioning]);

  useEffect(() => {
    if (page !== "orders") return undefined;
    let active = true;
    setOrdersLoading(true);
    setOrdersError("");
    api.get("/local-orders")
      .then(({ data }) => {
        if (!Array.isArray(data)) throw new Error("The orders API returned an invalid response.");
        if (active) setOrders(data.slice().reverse());
      })
      .catch((error) => { if (active) setOrdersError(errorText(error)); })
      .finally(() => { if (active) setOrdersLoading(false); });
    return () => { active = false; };
  }, [page]);

  const startTransition = (target) => {
    if (transitioning || submitting || page === target) return;
    setTransitionTarget(target);
    setTransitioning(true);
  };

  const navigatePrimary = (target) => {
    setMobileMenuOpen(false);
    startTransition(target);
  };

  const primaryNavigation = [
    { id: "billing", label: "Billing", icon: "▦" },
    { id: "products", label: "Products", icon: "▤" },
    { id: "orders", label: "Orders", icon: "◷" },
  ];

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
      const current = next[id] || 0;
      if (current === 0 && amount < 0) return prev;
      next[id] = Math.min(MAX_PRODUCT_QUANTITY, Math.max(1, current + amount));
      return next;
    });
  };

  const adjustProductQuantity = (id, amount) => {
    setProductQuantities((previous) => ({ ...previous, [id]: Math.min(MAX_PRODUCT_QUANTITY, Math.max(1, (previous[id] || 1) + amount)) }));
  };

  const addProductToBill = (product) => {
    const quantity = productQuantities[product.id] || 1;
    const previousQuantity = cart[product.id] || 0;
    const nextQuantity = Math.min(MAX_PRODUCT_QUANTITY, previousQuantity + quantity);
    setCart((previous) => ({ ...previous, [product.id]: nextQuantity }));
    setNotification(nextQuantity === MAX_PRODUCT_QUANTITY && previousQuantity + quantity > MAX_PRODUCT_QUANTITY
      ? { type: "info", message: `${product.name} is limited to ${MAX_PRODUCT_QUANTITY} units per bill.` }
      : { type: "success", message: `${product.name} added to the bill.` });
  };

  const selected = products.filter(p => cart[p.id] > 0);
  const filteredProducts = products.filter((product) => product.name.toLocaleLowerCase().includes(productSearch.trim().toLocaleLowerCase()));
  const filteredOrders = orders.filter((order) => `${order.OrderId || ""} ${order.Owner_Name || ""}`.toLocaleLowerCase().includes(orderSearch.trim().toLocaleLowerCase()));
  const totalItems = selected.reduce((sum, p) => sum + cart[p.id], 0);
  const subtotal = selected.reduce((sum, p) => sum + p.price * cart[p.id], 0);
  const savings = selected.reduce((sum, p) => sum + Math.max(0, p.mrp - p.price) * cart[p.id], 0);
  const total = subtotal;

  const handleCustomer = e => {
    e.preventDefault();
    if (transitioning || submitting || !selected.length) return;
    setOrderError("");
    startTransition("payment");
  };

  const confirmOrder = async () => {
    if (submitting || !payment || !selected.length) return;
    setSubmitting(true);
    setOrderError("");
    setNotification(null);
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
      setNotification(payment === "Cash"
        ? { type: "success", message: "Your order placed!" }
        : { type: "info", message: `Your order placed! ${payment} payment was not processed (demo only).` });
    } catch (error) {
      const message = errorText(error);
      setOrderError(message);
      setNotification({ type: "error", message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="webnova">

      {/* SIDEBAR */}
      {mobileMenuOpen && <button className="mobile-menu-overlay" type="button" aria-label="Close navigation menu" onClick={() => setMobileMenuOpen(false)} />}
      <aside className={`sidebar ${mobileMenuOpen ? "mobile-drawer is-open" : "mobile-drawer"}`} aria-label="Main navigation">
        <div className="brand">
          <div className="brand-logo">W</div>
          <div>
            <h4>WebNova</h4>
            <small>Billing System</small>
          </div>
        </div>

        <button className="drawer-close" type="button" aria-label="Close navigation menu" onClick={() => setMobileMenuOpen(false)}>×</button>

        <div className="sidebar-section">MAIN MENU</div>

        {primaryNavigation.map((item) => (
          <button
            key={item.id}
            className={`side-link ${page === item.id ? "active" : ""}`}
            aria-current={page === item.id ? "page" : undefined}
            disabled={submitting || transitioning}
            onClick={() => navigatePrimary(item.id)}
          >
            <span>{item.icon}</span> {item.label}
          </button>
        ))}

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
      <main className="main-content" ref={mainContentRef}>

        <header className="topbar">
          <div>
            <h5>Welcome to WebNova</h5>
            <p>Billing & Retail Management</p>
          </div>
          <button className="mobile-menu-button" type="button" aria-label="Open navigation menu" aria-expanded={mobileMenuOpen} disabled={submitting || transitioning} onClick={() => setMobileMenuOpen(true)}>⋯</button>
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
                  {!productsLoading && !productsError && products.slice(0, 4).map(product => (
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
                      <div className="quantity-stack">
                        <div className="quantity-control">
                          <button type="button" aria-label={`Decrease ${product.name}`} disabled={transitioning || submitting || (cart[product.id] || 0) <= 1} onClick={() => updateQuantity(product.id, -1)}>−</button>
                          <strong aria-live="polite">{cart[product.id] || 0}</strong>
                          <button type="button" aria-label={`Increase ${product.name}`} disabled={transitioning || submitting || (cart[product.id] || 0) >= MAX_PRODUCT_QUANTITY} onClick={() => updateQuantity(product.id, 1)}>+</button>
                        </div>
                        {(cart[product.id] || 0) >= MAX_PRODUCT_QUANTITY && <small className="quantity-limit-note">Max {MAX_PRODUCT_QUANTITY}</small>}
                      </div>
                    </div>
                  ))}
                </div>
                {!productsLoading && !productsError && products.length >= 4 && (
                  <button className="load-products-button" type="button" disabled={transitioning || submitting} onClick={() => navigatePrimary("products")}>
                    Load More Products →
                  </button>
                )}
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
                  disabled={totalItems === 0 || transitioning || submitting}
                  onClick={() => startTransition("customer")}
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

        {page === "products" && (
          <section className="catalogue-page">
            <div className="page-heading catalogue-heading">
              <div>
                <span className="eyebrow">PRODUCT CATALOGUE</span>
                <h2>Products</h2>
                <p>Products listed in the local Product_Details worksheet.</p>
              </div>
              <button className="back-btn catalogue-back" type="button" onClick={() => navigatePrimary("billing")}>← Back to Billing</button>
            </div>
            <div className="catalogue-toolbar">
              <div className="catalogue-search-action">
                <label className="visually-hidden" htmlFor="product-search">Search by product name</label>
                <input id="product-search" className="form-control catalogue-search" type="search" placeholder="Search by product name" value={productSearch} onChange={(event) => setProductSearch(event.target.value)} />
                <button className="move-to-billing-button" type="button" disabled={transitioning || submitting} onClick={() => {
                  if (!selected.length) {
                    setNotification({ type: "error", message: "Add at least one product to the bill first." });
                    return;
                  }
                  setNotification(null);
                  startTransition("billing");
                }}>Move to Billing Page →</button>
              </div>
              <span className="product-count">{productsLoading ? "Loading…" : `${products.length} Products`}</span>
            </div>
            {productsError && <div className="alert alert-danger" role="alert">{productsError}</div>}
            {productsLoading ? <div className="catalogue-empty">Loading products…</div> : !productsError && products.length === 0 ? (
              <div className="catalogue-empty">No products are listed in Product_Details yet.</div>
            ) : !productsError && filteredProducts.length === 0 ? (
              <div className="catalogue-empty">No products match your search.</div>
            ) : (
              <div className="catalogue-grid">
                {filteredProducts.map((product) => (
                  <article className="catalogue-card" key={product.id}>
                    <div className="catalogue-card-top">
                      <div className="product-icon" aria-hidden="true">{product.name.charAt(0).toUpperCase()}</div>
                      <span className="catalogue-id">{product.id}</span>
                    </div>
                    <h3>{product.name}</h3>
                    <dl className="catalogue-prices">
                      <div><dt>Product price</dt><dd>₹{product.regularPrice.toFixed(2)}</dd></div>
                      <div><dt>MRP</dt><dd>₹{product.mrp.toFixed(2)}</dd></div>
                      <div><dt>Offer price</dt><dd className="offer-price">₹{product.price.toFixed(2)}</dd></div>
                    </dl>
                    <div className="catalogue-purchase">
                      <div className="catalogue-quantity" aria-label={`Quantity for ${product.name}`}>
                        <button type="button" aria-label={`Decrease ${product.name} quantity`} disabled={(productQuantities[product.id] || 1) <= 1 || transitioning || submitting} onClick={() => adjustProductQuantity(product.id, -1)}>−</button>
                        <strong aria-live="polite">{productQuantities[product.id] || 1}</strong>
                        <button type="button" aria-label={`Increase ${product.name} quantity`} disabled={(productQuantities[product.id] || 1) >= MAX_PRODUCT_QUANTITY || transitioning || submitting} onClick={() => adjustProductQuantity(product.id, 1)}>+</button>
                      </div>
                      <button className="add-product-button" type="button" disabled={transitioning || submitting} onClick={() => addProductToBill(product)}>Add to Bill</button>
                    </div>
                    {(productQuantities[product.id] || 1) >= MAX_PRODUCT_QUANTITY && <small className="quantity-limit-note">Maximum {MAX_PRODUCT_QUANTITY} selected</small>}
                    {cart[product.id] > 0 && <small className="catalogue-in-bill">In bill: {cart[product.id]}</small>}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {page === "orders" && (
          <section className="orders-page">
            <div className="page-heading catalogue-heading">
              <div>
                <span className="eyebrow">ORDER MANAGEMENT</span>
                <h2>Orders</h2>
                <p>Order history saved in the local Excel workbook.</p>
              </div>
              <span className="product-count orders-count">{ordersLoading ? "Loading…" : `${orders.length} Orders`}</span>
            </div>
            <label className="visually-hidden" htmlFor="order-search">Search by order ID or customer name</label>
            <input id="order-search" className="form-control order-search" type="search" placeholder="Search by order ID or customer name" value={orderSearch} onChange={(event) => setOrderSearch(event.target.value)} />
            {ordersError && <div className="alert alert-danger mt-3" role="alert">{ordersError}</div>}
            {ordersLoading ? <div className="catalogue-empty">Loading saved orders…</div> : !ordersError && orders.length === 0 ? (
              <div className="orders-empty">No orders placed yet.</div>
            ) : !ordersError && filteredOrders.length === 0 ? (
              <div className="orders-empty">No orders match your search.</div>
            ) : !ordersError && (
              <>
                <div className="orders-table-wrap">
                  <table className="orders-table">
                    <thead><tr><th>Order ID</th><th>Customer</th><th>Phone</th><th>Products</th><th>Qty</th><th>Total</th><th>Payment</th><th>Status</th><th>Order date</th></tr></thead>
                    <tbody>{filteredOrders.map((order, index) => <tr key={`${order.OrderId}-${index}`}>
                      <td className="order-id">{order.OrderId || "—"}</td><td>{order.Owner_Name || "—"}</td><td>{order.Phone_No || "—"}</td><td className="order-items-cell">{order.Items || "—"}</td><td>{order.Quantity ?? "—"}</td><td>₹{Number(order.Price || 0).toFixed(2)}</td><td>{order.Payment_Method || "—"}</td><td><span className={`payment-status ${String(order.Payment_Status || "").startsWith("Demo Only") ? "is-demo" : ""}`}>{order.Payment_Status || "—"}</span></td><td>{order.Order_Date ? new Date(order.Order_Date).toLocaleString() : "—"}</td>
                    </tr>)}</tbody>
                  </table>
                </div>
                <div className="orders-cards">{filteredOrders.map((order, index) => <article className="order-card" key={`${order.OrderId}-card-${index}`}>
                  <div className="order-card-heading"><strong>{order.OrderId || "—"}</strong><span className={`payment-status ${String(order.Payment_Status || "").startsWith("Demo Only") ? "is-demo" : ""}`}>{order.Payment_Status || "—"}</span></div>
                  <div className="order-card-customer"><strong>{order.Owner_Name || "—"}</strong><a href={order.Phone_No ? `tel:${order.Phone_No}` : undefined}>{order.Phone_No || "—"}</a></div>
                  <p className="order-card-items">{order.Items || "—"}</p>
                  <div className="order-card-meta"><span>Qty <strong>{order.Quantity ?? "—"}</strong></span><span>Total <strong>₹{Number(order.Price || 0).toFixed(2)}</strong></span><span>{order.Payment_Method || "—"}</span></div>
                  <small>{order.Order_Date ? new Date(order.Order_Date).toLocaleString() : "—"}</small>
                </article>)}</div>
              </>
            )}
          </section>
        )}

        {/* CUSTOMER DETAILS */}
        {page === "customer" && (
          <section className="checkout-card">
            <button className="back-btn" disabled={transitioning || submitting} onClick={() => startTransition("billing")}>
              ← Back to Billing
            </button>

            <span className="eyebrow">CHECKOUT</span>
            <h2>Customer Details</h2>
            <p>Enter customer information before payment.</p>

            <form onSubmit={handleCustomer}>
              <label>Customer Name</label>
              <input
                required
                maxLength={120}
                value={customer.name}
                onChange={e => setCustomer({...customer, name:e.target.value})}
                placeholder="Enter customer name"
              />

              <label>Address</label>
              <textarea
                required
                maxLength={500}
                value={customer.address}
                onChange={e => setCustomer({...customer, address:e.target.value})}
                placeholder="Enter delivery address"
              />

              <label>Phone Number</label>
              <input
                required
                type="tel"
                pattern="[0-9]{10}"
                maxLength={10}
                value={customer.phone}
                onChange={e => setCustomer({...customer, phone:e.target.value})}
                placeholder="10-digit mobile number"
              />

              <div className="checkout-total">
                <span>Amount to Pay</span>
                <strong>₹{total.toFixed(2)}</strong>
              </div>

              <button className="confirm-btn" type="submit" disabled={transitioning || submitting}>
                Continue to Payment →
              </button>
            </form>
          </section>
        )}

        {/* PAYMENT */}
        {page === "payment" && (
          <section className="checkout-card">
            <button className="back-btn" disabled={transitioning || submitting} onClick={() => startTransition("customer")}>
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
                  disabled={submitting || transitioning}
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
            <button className="confirm-btn" disabled={!payment || submitting || transitioning || !selected.length} onClick={confirmOrder}>
              {submitting ? "Saving order…" : payment === "Cash" ? "Confirm Order and Save →" : "Save Demo Order →"}
            </button>
            <small className="demo-note">
              Card and UPI are demo selections only. No payment will be processed; this saves the order record.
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
            {savedOrder.paymentMethod !== "Cash" && <small className="demo-note">No {savedOrder.paymentMethod} payment was processed. This order record was saved in demo mode.</small>}
            <button className="confirm-btn" disabled={transitioning || submitting} onClick={() => {
              setCart({});
              setProductQuantities({});
              setCustomer({ name: "", address: "", phone: "" });
              setSavedOrder(null);
              setOrderError("");
              setNotification(null);
              setPayment("");
              setRequestId(makeRequestId());
              startTransition("billing");
            }}>
              Create New Bill
            </button>
          </section>
        )}

      </main>
      {notification && <div className={`app-notification ${notification.type}`} role={notification.type === "error" ? "alert" : "status"}>{notification.message}<button type="button" aria-label="Dismiss notification" onClick={() => setNotification(null)}>×</button></div>}
      <LoadingTransition active={transitioning || submitting} durationMs={TRANSITION_DURATION_MS} />
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
