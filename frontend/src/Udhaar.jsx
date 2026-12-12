
import { useEffect, useState } from "react";
import {
  Wallet,
  TrendingUp,
  IndianRupee,
  Clock,
  Plus,
  Search,
  X,
  ArrowUpRight,
  CreditCard,
  History,
  UserRound,
  CalendarDays,
  CheckCircle2,
} from "lucide-react";
import "./Udhaar.css";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8001";

function getAuthHeaders(extraHeaders = {}) {
  const token = sessionStorage.getItem("shopsathi_token");

  return {
    ...extraHeaders,
    Authorization: `Bearer ${token}`,
  };
}

export default function Udhaar() {
  const [udhaarList, setUdhaarList] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [balances, setBalances] = useState({});
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [selectedUdhaar, setSelectedUdhaar] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [form, setForm] = useState({
    customer_id: "",
    amount: "",
    description: "",
  });

  const [paymentAmount, setPaymentAmount] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [udhaarRes, customerRes] = await Promise.all([
        fetch(`${API}/api/udhaar`, {
          headers: getAuthHeaders(),
        }),
        fetch(`${API}/api/customers`, {
          headers: getAuthHeaders(),
        }),
      ]);

      if (!udhaarRes.ok || !customerRes.ok) {
        throw new Error("Unable to load Udhaar data.");
      }

      const udhaarData = await udhaarRes.json();
      const customerData = await customerRes.json();

      setUdhaarList(udhaarData);
      setCustomers(customerData);

      const balanceResults = await Promise.all(
        udhaarData.map(async (item) => {
          const response = await fetch(
            `${API}/api/udhaar/${item.id}/balance`,
            {
              headers: getAuthHeaders(),
            }
          );

          if (!response.ok) {
            throw new Error("Unable to load Udhaar balances.");
          }

          return [item.id, await response.json()];
        })
      );

      setBalances(Object.fromEntries(balanceResults));
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const totalUdhaar = Object.values(balances).reduce(
    (sum, item) => sum + Number(item.total_udhaar || 0),
    0
  );

  const totalPaid = Object.values(balances).reduce(
    (sum, item) => sum + Number(item.total_paid || 0),
    0
  );

  const totalPending = Object.values(balances).reduce(
    (sum, item) => sum + Number(item.remaining_balance || 0),
    0
  );

  const filteredList = udhaarList.filter((item) => {
    const customer = customers.find(
      (c) => c.id === item.customer_id
    );

    return (
      customer?.name?.toLowerCase().includes(search.toLowerCase()) ||
      item.description?.toLowerCase().includes(search.toLowerCase())
    );
  });

  const handleAddUdhaar = async (e) => {
    e.preventDefault();
    setNotice("");
    setError("");

    try {
      const response = await fetch(`${API}/api/udhaar`, {
        method: "POST",
        headers: getAuthHeaders({
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({
          customer_id: Number(form.customer_id),
          amount: Number(form.amount),
          description: form.description,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || "Failed to add Udhaar.");
      }

      setShowAdd(false);
      setForm({ customer_id: "", amount: "", description: "" });
      setNotice("New Udhaar added successfully!");
      await loadData();
    } catch (err) {
      setError(
        typeof err.message === "string"
          ? err.message
          : "Failed to add Udhaar."
      );
    }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    setNotice("");
    setError("");

    try {
      const response = await fetch(
        `${API}/api/udhaar/${selectedUdhaar.id}/payments`,
        {
          method: "POST",
          headers: getAuthHeaders({
            "Content-Type": "application/json",
          }),
          body: JSON.stringify({
            amount: Number(paymentAmount),
          }),
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Failed to record payment."
        );
      }

      setShowPayment(false);
      setPaymentAmount("");
      setSelectedUdhaar(null);
      setNotice("Payment recorded successfully!");
      await loadData();
    } catch (err) {
      setError(err.message || "Payment failed.");
    }
  };

  const formatDate = (date) =>
    new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  if (loading) {
    return <div className="ud-loading">Loading Udhaar records...</div>;
  }

  return (
    <div className="ud-page">
      <div className="ud-header">
        <div>
          <span className="ud-eyebrow">FINANCIAL OVERVIEW</span>
          <h1>Udhaar Management</h1>
          <p>Track customer credit, payments and outstanding balances.</p>
        </div>

        <button className="ud-primary-btn" onClick={() => setShowAdd(true)}>
          <Plus size={18} /> Add Udhaar
        </button>
      </div>

      {notice && <div className="ud-notice">{notice}</div>}
      {error && <div className="ud-error">{error}</div>}

      <div className="ud-stats">
        <div className="ud-stat-card">
          <div className="ud-stat-icon purple"><Wallet /></div>
          <span>Total Udhaar</span>
          <h2>₹{totalUdhaar.toLocaleString("en-IN")}</h2>
          <small>All recorded credit</small>
        </div>

        <div className="ud-stat-card">
          <div className="ud-stat-icon green"><TrendingUp /></div>
          <span>Total Received</span>
          <h2>₹{totalPaid.toLocaleString("en-IN")}</h2>
          <small>Payments collected</small>
        </div>

        <div className="ud-stat-card">
          <div className="ud-stat-icon orange"><Clock /></div>
          <span>Pending Balance</span>
          <h2>₹{totalPending.toLocaleString("en-IN")}</h2>
          <small>Amount yet to collect</small>
        </div>
      </div>

      <div className="ud-section">
        <div className="ud-section-heading">
          <div>
            <h2>Credit Records</h2>
            <p>All customer outstanding records</p>
          </div>

          <div className="ud-search">
            <Search size={17} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer or description..."
            />
          </div>
        </div>

        <div className="ud-table-wrap">
          <table className="ud-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Description</th>
                <th>Date</th>
                <th>Total Credit</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredList.map((item) => {
                const customer = customers.find(
                  (c) => c.id === item.customer_id
                );
                const balance = balances[item.id];

                return (
                  <tr key={item.id}>
                    <td>
                      <div className="ud-customer">
                        <div className="ud-avatar">
                          <UserRound size={17} />
                        </div>
                        <strong>{customer?.name || "Unknown Customer"}</strong>
                      </div>
                    </td>

                    <td>{item.description || "—"}</td>
                    <td>{formatDate(item.created_at)}</td>
                    <td>₹{Number(item.amount).toLocaleString("en-IN")}</td>

                    <td className="ud-paid">
                      ₹{Number(balance?.total_paid || 0).toLocaleString("en-IN")}
                    </td>

                    <td className="ud-balance">
                      ₹{Number(balance?.remaining_balance ?? item.amount).toLocaleString("en-IN")}
                    </td>

                    <td>
                      {Number(balance?.remaining_balance || 0) > 0 ? (
                        <button
                          className="ud-pay-btn"
                          onClick={() => {
                            setSelectedUdhaar(item);
                            setShowPayment(true);
                          }}
                        >
                          <CreditCard size={15} /> Receive
                        </button>
                      ) : (
                        <span className="ud-paid-label">
                          <CheckCircle2 size={15} /> Paid
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredList.length === 0 && (
                <tr>
                  <td colSpan="7" className="ud-empty">
                    No Udhaar records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <div className="ud-modal-overlay">
          <form className="ud-modal" onSubmit={handleAddUdhaar}>
            <div className="ud-modal-header">
              <div>
                <h2>Add New Udhaar</h2>
                <p>Record customer credit</p>
              </div>
              <button type="button" onClick={() => setShowAdd(false)}>
                <X />
              </button>
            </div>

            <label>Customer</label>
            <select
              required
              value={form.customer_id}
              onChange={(e) =>
                setForm({ ...form, customer_id: e.target.value })
              }
            >
              <option value="">Select customer</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </select>

            <label>Amount (₹)</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={form.amount}
              onChange={(e) =>
                setForm({ ...form, amount: e.target.value })
              }
              placeholder="Enter amount"
            />

            <label>Description</label>
            <input
              required
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="e.g. Grocery items"
            />

            <button className="ud-primary-btn ud-submit" type="submit">
              Save Udhaar
            </button>
          </form>
        </div>
      )}

      {showPayment && selectedUdhaar && (
        <div className="ud-modal-overlay">
          <form className="ud-modal" onSubmit={handlePayment}>
            <div className="ud-modal-header">
              <div>
                <h2>Receive Payment</h2>
                <p>Record customer payment</p>
              </div>
              <button
                type="button"
                onClick={() => setShowPayment(false)}
              >
                <X />
              </button>
            </div>

            <div className="ud-payment-info">
              <span>Customer</span>
              <strong>
                {customers.find(
                  (c) => c.id === selectedUdhaar.customer_id
                )?.name || "Unknown Customer"}
              </strong>

              <span>Remaining balance</span>
              <strong>
                ₹{Number(
                  balances[selectedUdhaar.id]?.remaining_balance || 0
                ).toLocaleString("en-IN")}
              </strong>
            </div>

            <label>Payment Amount (₹)</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              max={balances[selectedUdhaar.id]?.remaining_balance || 0}
              required
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              placeholder="Enter received amount"
            />

            <button className="ud-primary-btn ud-submit" type="submit">
              Confirm Payment
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
