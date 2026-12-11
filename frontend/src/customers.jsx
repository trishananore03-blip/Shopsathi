
import { useEffect, useMemo, useState } from "react";
import {
  Users,
  UserPlus,
  Search,
  Phone,
  MapPin,
  Pencil,
  Trash2,
  X,
  RefreshCw,
  UsersRound,
  UserRound,
  CheckCircle2,
} from "lucide-react";
import "./Customers.css";

const API_BASE =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function getAuthHeaders(extraHeaders = {}) {
  const token = sessionStorage.getItem("shopsathi_token");

  return {
    ...extraHeaders,
    Authorization: `Bearer ${token}`,
  };
}

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    address: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadCustomers = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE}/api/customers`, {
        headers: getAuthHeaders(),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to load customers.");
      }

      setCustomers(Array.isArray(data) ? data : data.customers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, []);

  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return customers.filter((customer) =>
      [customer.name, customer.phone, customer.address]
        .some((value) =>
          String(value || "").toLowerCase().includes(query)
        )
    );
  }, [customers, search]);

  const openAddModal = () => {
    setEditingCustomer(null);
    setForm({ name: "", phone: "", address: "" });
    setError("");
    setShowModal(true);
  };

  const openEditModal = (customer) => {
    setEditingCustomer(customer);
    setForm({
      name: customer.name || "",
      phone: customer.phone || "",
      address: customer.address || "",
    });
    setError("");
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!form.name.trim()) {
      setError("Please enter customer name.");
      return;
    }

    if (!form.phone.trim()) {
      setError("Please enter phone number.");
      return;
    }

    setSaving(true);

    try {
      const url = editingCustomer
        ? `${API_BASE}/api/customers/${editingCustomer.id}`
        : `${API_BASE}/api/customers`;

      const response = await fetch(url, {
        method: editingCustomer ? "PUT" : "POST",
        headers: getAuthHeaders({
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({
          name: form.name.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.detail || "Unable to save customer.");
      }

      setShowModal(false);
      setSuccess(
        editingCustomer
          ? "Customer updated successfully."
          : "Customer added successfully."
      );

      await loadCustomers();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteCustomer = async (customer) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${customer.name}?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_BASE}/api/customers/${customer.id}`,
        {
          method: "DELETE",
          headers: getAuthHeaders(),
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.detail || "Unable to delete customer.");
      }

      setSuccess("Customer deleted successfully.");
      await loadCustomers();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="customers-page">
      <div className="customers-heading">
        <div>
          <span className="customers-kicker">CUSTOMER RELATIONSHIPS</span>
          <h1>Customers</h1>
          <p>Know your customers. Build stronger relationships.</p>
        </div>

        <button className="customer-add-btn" onClick={openAddModal}>
          <UserPlus size={17} />
          Add Customer
        </button>
      </div>

      {error && (
        <div className="customer-message customer-error">
          {error}
        </div>
      )}

      {success && (
        <div className="customer-message customer-success">
          <CheckCircle2 size={17} />
          {success}
        </div>
      )}

      <div className="customer-stats">
        <div className="customer-stat-card">
          <div className="customer-stat-icon green">
            <UsersRound size={22} />
          </div>
          <div>
            <span>Total Customers</span>
            <strong>{customers.length}</strong>
            <small>Registered customers</small>
          </div>
        </div>

        <div className="customer-stat-card">
          <div className="customer-stat-icon gold">
            <UserRound size={22} />
          </div>
          <div>
            <span>Filtered Results</span>
            <strong>{filteredCustomers.length}</strong>
            <small>Matching your search</small>
          </div>
        </div>
      </div>

      <section className="customer-directory">
        <div className="customer-directory-head">
          <div>
            <span className="customers-kicker">YOUR NETWORK</span>
            <h2>Customer Directory</h2>
          </div>

          <button
            className="customer-refresh"
            onClick={loadCustomers}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>

        <label className="customer-search">
          <Search size={17} />
          <input
            type="search"
            placeholder="Search by name, phone or address..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>

        {loading ? (
          <div className="customer-empty">Loading customers...</div>
        ) : filteredCustomers.length === 0 ? (
          <div className="customer-empty">
            <Users size={35} />
            <strong>No customers found</strong>
            <span>Try another search or add a new customer.</span>
          </div>
        ) : (
          <div className="customer-grid">
            {filteredCustomers.map((customer) => (
              <article className="customer-card" key={customer.id}>
                <div className="customer-card-top">
                  <div className="customer-avatar">
                    {(customer.name || "C").charAt(0).toUpperCase()}
                  </div>

                  <span className="customer-id">
                    ID #{customer.id}
                  </span>
                </div>

                <h3>{customer.name}</h3>

                <div className="customer-detail">
                  <Phone size={15} />
                  <span>{customer.phone || "No phone number"}</span>
                </div>

                <div className="customer-detail">
                  <MapPin size={15} />
                  <span>{customer.address || "Address not added"}</span>
                </div>

                <div className="customer-card-actions">
                  <button
                    onClick={() => openEditModal(customer)}
                  >
                    <Pencil size={14} />
                    Edit
                  </button>

                  <button
                    className="customer-delete"
                    onClick={() => deleteCustomer(customer)}
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {showModal && (
        <div
          className="customer-modal-overlay"
          onClick={() => setShowModal(false)}
        >
          <div
            className="customer-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="customer-modal-head">
              <div>
                <span className="customers-kicker">
                  CUSTOMER DETAILS
                </span>
                <h2>
                  {editingCustomer ? "Edit Customer" : "Add Customer"}
                </h2>
              </div>

              <button
                className="customer-close"
                onClick={() => setShowModal(false)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label className="customer-form-field">
                Customer Name *
                <input
                  type="text"
                  placeholder="Enter full name"
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  required
                />
              </label>

              <label className="customer-form-field">
                Phone Number *
                <input
                  type="tel"
                  placeholder="Enter phone number"
                  value={form.phone}
                  onChange={(e) =>
                    setForm({ ...form, phone: e.target.value })
                  }
                  required
                />
              </label>

              <label className="customer-form-field">
                Address
                <textarea
                  placeholder="Enter customer address"
                  rows="3"
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                />
              </label>

              {error && (
                <div className="customer-message customer-error">
                  {error}
                </div>
              )}

              <div className="customer-modal-actions">
                <button
                  type="button"
                  className="customer-cancel"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="customer-save"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingCustomer
                    ? "Save Changes"
                    : "Add Customer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
