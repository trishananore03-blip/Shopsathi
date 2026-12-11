
import { useEffect, useMemo, useState } from "react";
import {
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Search,
  Package,
  IndianRupee,
  UserRound,
  CreditCard,
  CheckCircle2,
  RefreshCw,
  ShoppingBag,
  Receipt,
} from "lucide-react";
import "./Sales.css";

const API_BASE =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
function getAuthHeaders(extraHeaders = {}) {
  const token = sessionStorage.getItem("shopsathi_token");

  return {
    ...extraHeaders,
    Authorization: `Bearer ${token}`,
  };
}
const rupee = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

export default function Sales() {
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [productResponse, customerResponse] =
        await Promise.all([
         fetch(`${API_BASE}/api/products`, {
  headers: getAuthHeaders(),
}),
fetch(`${API_BASE}/api/customers`, {
  headers: getAuthHeaders(),
}),
        ]);

      if (!productResponse.ok || !customerResponse.ok) {
        throw new Error("Could not load products or customers.");
      }

      const [productData, customerData] = await Promise.all([
        productResponse.json(),
        customerResponse.json(),
      ]);

      setProducts(
        Array.isArray(productData)
          ? productData
          : productData.products || []
      );

      setCustomers(
        Array.isArray(customerData)
          ? customerData
          : customerData.customers || []
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      const name = String(product.name || "").toLowerCase();
      const category = String(product.category || "").toLowerCase();

      return (
        Number(product.quantity) > 0 &&
        (!query ||
          name.includes(query) ||
          category.includes(query))
      );
    });
  }, [products, search]);

  const subtotal = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const addToCart = (product) => {
    setError("");
    setSuccess("");

    setCart((current) => {
      const existing = current.find(
        (item) => item.product_id === product.id
      );

      if (existing) {
        if (existing.quantity >= Number(product.quantity)) {
          setError("Available stock limit reached.");
          return current;
        }

        return current.map((item) =>
          item.product_id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [
        ...current,
        {
          product_id: product.id,
          name: product.name,
          price: Number(product.price),
          quantity: 1,
          stock: Number(product.quantity),
        },
      ];
    });
  };

  const changeQuantity = (productId, change) => {
    setError("");

    setCart((current) =>
      current
        .map((item) => {
          if (item.product_id !== productId) return item;

          const next = item.quantity + change;

          if (next > item.stock) {
            setError("Cannot exceed available stock.");
            return item;
          }

          return { ...item, quantity: next };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeItem = (productId) => {
    setCart((current) =>
      current.filter((item) => item.product_id !== productId)
    );
  };

  const completeSale = async () => {
    setError("");
    setSuccess("");

    if (!cart.length) {
      setError("Please add at least one product.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        customer_id: customerId ? Number(customerId) : null,
        payment_method: paymentMethod,
        items: cart.map((item) => ({
          product_id: item.product_id,
          quantity: item.quantity,
        })),
      };

      const response = await fetch(`${API_BASE}/api/sales`, {
        method: "POST",
       headers: getAuthHeaders({
  "Content-Type": "application/json",
  Accept: "application/json",
}),
        body: JSON.stringify(payload),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.detail || "Unable to complete sale."
        );
      }

      setSuccess(
        `Sale #${result.id} completed successfully! Total: ${rupee(result.total_amount)}`
      );

      setCart([]);
      setCustomerId("");
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="sales-page">
      <div className="sales-heading">
        <div>
          <span className="sales-kicker">POINT OF SALE</span>
          <h1>Sales & Billing</h1>
          <p>Create bills, manage your cart and record transactions.</p>
        </div>

        <button
          className="sales-refresh"
          onClick={loadData}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="sales-message error-message">
          {error}
        </div>
      )}

      {success && (
        <div className="sales-message success-message">
          <CheckCircle2 size={18} />
          {success}
        </div>
      )}

      {loading ? (
        <div className="sales-loading">
          Loading billing data...
        </div>
      ) : (
        <div className="sales-layout">
          <section className="sales-catalog">
            <div className="sales-section-head">
              <div>
                <span className="sales-kicker">INVENTORY</span>
                <h2>Select Products</h2>
              </div>
              <span className="sales-count">
                {filteredProducts.length} available
              </span>
            </div>

            <label className="sales-search">
              <Search size={17} />
              <input
                type="search"
                placeholder="Search products..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>

            {filteredProducts.length === 0 ? (
              <div className="sales-empty">
                <Package size={30} />
                <p>No available products found.</p>
              </div>
            ) : (
              <div className="sales-product-grid">
                {filteredProducts.map((product) => (
                  <article
                    className="sales-product-card"
                    key={product.id}
                  >
                    <div className="sales-product-icon">
                      <ShoppingBag size={24} />
                    </div>

                    <span className="sales-product-category">
                      {product.category || "General"}
                    </span>

                    <h3>{product.name}</h3>

                    <div className="sales-product-bottom">
                      <div>
                        <strong>{rupee(product.price)}</strong>
                        <small>
                          {product.quantity} units available
                        </small>
                      </div>

                      <button
                        className="sales-add-btn"
                        onClick={() => addToCart(product)}
                        aria-label={`Add ${product.name}`}
                      >
                        <Plus size={18} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <aside className="sales-cart">
            <div className="cart-heading">
              <div className="cart-icon">
                <ShoppingCart size={20} />
              </div>
              <div>
                <h2>Current Bill</h2>
                <span>{cart.length} item types</span>
              </div>
            </div>

            <div className="cart-items">
              {cart.length === 0 ? (
                <div className="cart-empty">
                  <ShoppingCart size={34} />
                  <strong>Your cart is empty</strong>
                  <span>Add products to start billing.</span>
                </div>
              ) : (
                cart.map((item) => (
                  <div className="cart-item" key={item.product_id}>
                    <div className="cart-item-info">
                      <strong>{item.name}</strong>
                      <small>{rupee(item.price)} each</small>
                      <b>{rupee(item.price * item.quantity)}</b>
                    </div>

                    <div className="cart-item-actions">
                      <div className="quantity-control">
                        <button
                          onClick={() =>
                            changeQuantity(item.product_id, -1)
                          }
                          aria-label="Decrease quantity"
                        >
                          <Minus size={13} />
                        </button>

                        <span>{item.quantity}</span>

                        <button
                          onClick={() =>
                            changeQuantity(item.product_id, 1)
                          }
                          aria-label="Increase quantity"
                        >
                          <Plus size={13} />
                        </button>
                      </div>

                      <button
                        className="cart-remove"
                        onClick={() => removeItem(item.product_id)}
                        aria-label="Remove product"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="cart-checkout">
              <label className="sales-field">
                <span>
                  <UserRound size={15} />
                  Customer
                </span>

                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                >
                  <option value="">Walk-in Customer</option>

                  {customers.map((customer) => (
                    <option
                      key={customer.id}
                      value={customer.id}
                    >
                      {customer.name} — {customer.phone}
                    </option>
                  ))}
                </select>
              </label>

              <label className="sales-field">
                <span>
                  <CreditCard size={15} />
                  Payment Method
                </span>

                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Card">Card</option>
                </select>
              </label>

              <div className="cart-total-row">
                <span>Subtotal</span>
                <strong>{rupee(subtotal)}</strong>
              </div>

              <div className="cart-grand-total">
                <span>Total Amount</span>
                <strong>{rupee(subtotal)}</strong>
              </div>

              <button
                className="complete-sale-btn"
                onClick={completeSale}
                disabled={saving || cart.length === 0}
              >
                {saving ? (
                  "Processing..."
                ) : (
                  <>
                    <Receipt size={18} />
                    Complete Sale
                    <IndianRupee size={16} />
                    {subtotal.toFixed(2)}
                  </>
                )}
              </button>

              <p className="cart-note">
                Stock will be updated automatically after a successful sale.
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
