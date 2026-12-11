
import { useEffect, useMemo, useState } from "react";
import {
  Package,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  RefreshCw,
  AlertTriangle,
  Boxes,
  IndianRupee,
  Upload,
  Image as ImageIcon,
} from "lucide-react";

import ProductImage from "./ProductImage";
import "./Products.css";

const API_BASE =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

// Get authentication token for protected API requests
function getAuthHeaders(extraHeaders = {}) {
  const token = sessionStorage.getItem("shopsathi_token");

  return {
    ...extraHeaders,
    Authorization: `Bearer ${token}`,
  };
}

const emptyForm = {
  name: "",
  category: "",
  price: "",
  quantity: "",
  image_url: "",
};

function formatRupees(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function getStockStatus(quantity) {
  if (quantity <= 0) return "Out of stock";
  if (quantity <= 10) return "Low stock";
  return "In stock";
}

export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [imageResults, setImageResults] = useState([]);
  const [imageSearching, setImageSearching] = useState(false);
  const [imageError, setImageError] = useState("");

  // Local image upload states
  const [localImage, setLocalImage] = useState(null);
  const [localPreview, setLocalPreview] = useState("");

  // Release temporary preview URLs
  useEffect(() => {
    return () => {
      if (localPreview) {
        URL.revokeObjectURL(localPreview);
      }
    };
  }, [localPreview]);

  function clearLocalImage() {
    setLocalImage(null);
    setLocalPreview("");
  }

  // Load products
  async function loadProducts() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE}/api/products`, {
        headers: getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }

      const result = await response.json();
      setProducts(Array.isArray(result) ? result : []);
    } catch (err) {
      setError(err.message || "Could not load products.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, []);

  // Product categories
  const categories = useMemo(
    () => [
      "All",
      ...new Set(products.map((p) => p.category || "General")),
    ],
    [products]
  );

  // Search and category filtering
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch =
        `${product.name} ${product.category || ""}`
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesCategory =
        categoryFilter === "All" ||
        (product.category || "General") === categoryFilter;

      return matchesSearch && matchesCategory;
    });
  }, [products, search, categoryFilter]);

  // Inventory calculations
  const totalValue = products.reduce(
    (sum, product) =>
      sum + Number(product.price) * Number(product.quantity),
    0
  );

  const lowStockCount = products.filter(
    (product) => product.quantity <= 10
  ).length;

  // Open Add Product modal
  function openAddModal() {
    setEditingId(null);
    setForm({ ...emptyForm });
    clearLocalImage();
    setImageResults([]);
    setImageError("");
    setError("");
    setModalOpen(true);
  }

  // Open Edit Product modal
  function openEditModal(product) {
    setEditingId(product.id);

    setForm({
      name: product.name,
      category: product.category || "",
      price: String(product.price),
      quantity: String(product.quantity),
      image_url: product.image_url || "",
    });

    clearLocalImage();
    setImageResults([]);
    setImageError("");
    setError("");
    setModalOpen(true);
  }

  // Select an image from computer
  function handleLocalImageChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setImageError("Please select a JPG, PNG or WEBP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setImageError("Image size must be less than 5 MB.");
      event.target.value = "";
      return;
    }

    clearLocalImage();

    setLocalImage(file);
    setLocalPreview(URL.createObjectURL(file));

    // Local image takes priority over online image
    setForm((prev) => ({
      ...prev,
      image_url: "",
    }));

    setImageResults([]);
    setImageError("");
  }

  // Remove selected image
  function removeSelectedImage() {
    clearLocalImage();

    setForm((prev) => ({
      ...prev,
      image_url: "",
    }));

    setImageError("");
  }

  // Search product images online (public API - no token required)
  async function searchImages() {
    const productName = form.name.trim();

    if (productName.length < 2) {
      setImageError("Enter at least 2 characters in Product Name.");
      return;
    }

    setImageSearching(true);
    setImageResults([]);
    setImageError("");

    try {
      const response = await fetch(
        `${API_BASE}/api/image-search?query=${encodeURIComponent(
          productName
        )}`
      );

      if (!response.ok) {
        throw new Error("Image search failed. Please try again.");
      }

      const data = await response.json();

      if (!Array.isArray(data) || data.length === 0) {
        setImageError("No images found. Try another product name.");
        return;
      }

      setImageResults(data);
    } catch (err) {
      setImageError(
        err.message || "Could not connect to the image service."
      );
    } finally {
      setImageSearching(false);
    }
  }

  // Select an online image
  function selectImage(imageUrl) {
    clearLocalImage();

    setForm((prev) => ({
      ...prev,
      image_url: imageUrl,
    }));

    setImageResults([]);
    setImageError("");
  }

  // Add or update product
  async function handleSubmit(event) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setImageError("");

    const payload = {
      name: form.name.trim(),
      category: form.category.trim() || null,
      price: Number(form.price),
      quantity: Number(form.quantity),
      image_url: form.image_url.trim() || null,
    };

    try {
      const url = editingId
        ? `${API_BASE}/api/products/${editingId}`
        : `${API_BASE}/api/products`;

      const response = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: getAuthHeaders({
          "Content-Type": "application/json",
        }),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const details = await response.json().catch(() => null);

        throw new Error(
          details?.detail
            ? JSON.stringify(details.detail)
            : `Request failed: ${response.status}`
        );
      }

      const savedProduct = await response.json();

      // Upload local image after product is saved
      if (localImage) {
        const productId = editingId || savedProduct.id;

        if (!productId) {
          throw new Error(
            "Product was saved, but its ID was not returned. Image could not be uploaded."
          );
        }

        const imageData = new FormData();
        imageData.append("file", localImage);

        const imageResponse = await fetch(
          `${API_BASE}/api/products/${productId}/image`,
          {
            method: "POST",
            headers: getAuthHeaders(),
            body: imageData,
          }
        );

        if (!imageResponse.ok) {
          const details = await imageResponse.json().catch(() => null);

          throw new Error(
            details?.detail ||
              "Product saved, but image upload failed."
          );
        }
      }

      setModalOpen(false);
      setForm({ ...emptyForm });
      setEditingId(null);
      clearLocalImage();
      setImageResults([]);
      setImageError("");

      await loadProducts();
    } catch (err) {
      setError(err.message || "Could not save product.");
    } finally {
      setSaving(false);
    }
  }

  // Delete product
  async function handleDelete(product) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${product.name}"?`
    );

    if (!confirmed) return;

    setError("");

    try {
      const response = await fetch(
        `${API_BASE}/api/products/${product.id}`,
        {
          method: "DELETE",
          headers: getAuthHeaders(),
        }
      );

      if (!response.ok) {
        throw new Error(
          `Could not delete product (${response.status}).`
        );
      }

      await loadProducts();
    } catch (err) {
      setError(err.message || "Could not delete product.");
    }
  }

  return (
    <div className="products-page">
      {/* Page Heading */}
      <div className="products-heading">
        <div>
          <span className="products-kicker">
            INVENTORY MANAGEMENT
          </span>

          <h1>Products & Inventory</h1>

          <p>
            Manage your catalogue, pricing and stock levels.
          </p>
        </div>

        <button
          className="add-product-btn"
          onClick={openAddModal}
        >
          <Plus size={18} />
          Add Product
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="products-error">
          <AlertTriangle size={18} />
          <span>{error}</span>

          <button onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* Inventory Statistics */}
      <div className="inventory-stats">
        <div className="inventory-stat">
          <span className="inventory-stat-icon">
            <Package size={20} />
          </span>
          <div>
            <small>Total Products</small>
            <strong>{products.length}</strong>
          </div>
        </div>

        <div className="inventory-stat">
          <span className="inventory-stat-icon">
            <Boxes size={20} />
          </span>
          <div>
            <small>Total Units</small>
            <strong>
              {products.reduce(
                (sum, p) => sum + Number(p.quantity),
                0
              )}
            </strong>
          </div>
        </div>

        <div className="inventory-stat">
          <span className="inventory-stat-icon">
            <IndianRupee size={20} />
          </span>
          <div>
            <small>Inventory Value</small>
            <strong>{formatRupees(totalValue)}</strong>
          </div>
        </div>

        <div className="inventory-stat">
          <span className="inventory-stat-icon warning-icon">
            <AlertTriangle size={20} />
          </span>
          <div>
            <small>Low Stock Items</small>
            <strong>{lowStockCount}</strong>
          </div>
        </div>
      </div>

      {/* Product Catalogue */}
      <section className="inventory-panel">
        <div className="inventory-toolbar">
          <div>
            <h2>Product Catalogue</h2>
            <p>{filteredProducts.length} products displayed</p>
          </div>

          <div className="inventory-controls">
            <label className="product-search">
              <Search size={17} />
              <input
                type="search"
                placeholder="Search products..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category === "All"
                    ? "All Categories"
                    : category}
                </option>
              ))}
            </select>

            <button
              className="refresh-products"
              onClick={loadProducts}
              title="Refresh products"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="products-empty">
            Loading products...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="products-empty">
            <Package size={34} />
            <strong>No products found</strong>
            <span>
              Try another search or add a new product.
            </span>
          </div>
        ) : (
          <div className="products-table-wrap">
            <table className="products-table">
              <thead>
                <tr>
                  <th>PRODUCT</th>
                  <th>CATEGORY</th>
                  <th>PRICE</th>
                  <th>QUANTITY</th>
                  <th>STOCK STATUS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {filteredProducts.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div className="product-name-cell">
                        <ProductImage
                          src={product.image_url}
                          name={product.name}
                        />
                        <div>
                          <strong>{product.name}</strong>
                          <small>Product #{product.id}</small>
                        </div>
                      </div>
                    </td>

                    <td>{product.category || "General"}</td>

                    <td className="product-price">
                      {formatRupees(product.price)}
                    </td>

                    <td>{product.quantity} units</td>

                    <td>
                      <span
                        className={`stock-status ${
                          product.quantity <= 0
                            ? "stock-out"
                            : product.quantity <= 10
                            ? "stock-low"
                            : "stock-good"
                        }`}
                      >
                        {getStockStatus(product.quantity)}
                      </span>
                    </td>

                    <td>
                      <div className="product-actions">
                        <button
                          onClick={() => openEditModal(product)}
                          title="Edit product"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          className="delete-action"
                          onClick={() => handleDelete(product)}
                          title="Delete product"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div
          className="product-modal-backdrop"
          onClick={() => {
            setModalOpen(false);
            clearLocalImage();
          }}
        >
          <section
            className="product-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="product-modal-heading">
              <div>
                <span className="products-kicker">
                  INVENTORY DETAILS
                </span>
                <h2>
                  {editingId ? "Edit Product" : "Add New Product"}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  clearLocalImage();
                }}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {/* Product Name */}
              <label>
                Product Name
                <input
                  required
                  value={form.name}
                  onChange={(e) => {
                    setForm((prev) => ({
                      ...prev,
                      name: e.target.value,
                    }));
                    setImageResults([]);
                    setImageError("");
                  }}
                  placeholder="e.g. Basmati Rice"
                />
              </label>

              {/* Category */}
              <label>
                Category
                <input
                  value={form.category}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      category: e.target.value,
                    }))
                  }
                  placeholder="e.g. Grocery"
                />
              </label>

              {/* Price and Quantity */}
              <div className="product-form-row">
                <label>
                  Price (₹)
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.price}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        price: e.target.value,
                      }))
                    }
                    placeholder="0.00"
                  />
                </label>

                <label>
                  Quantity
                  <input
                    required
                    type="number"
                    min="0"
                    step="1"
                    value={form.quantity}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        quantity: e.target.value,
                      }))
                    }
                    placeholder="0"
                  />
                </label>
              </div>

              {/* Product Image Section */}
              <div
                className="product-image-form"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                  width: "100%",
                  marginTop: "15px",
                }}
              >
                <label>Product Image</label>

                {/* Upload from computer */}
                <label
                  htmlFor="product-local-image"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "9px",
                    padding: "13px",
                    border: "1px dashed #8ba997",
                    borderRadius: "9px",
                    background: "#f0f7f2",
                    color: "#28623e",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  <Upload size={18} />
                  Upload Photo from Computer
                </label>

                <input
                  id="product-local-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleLocalImageChange}
                  style={{ display: "none" }}
                />

                <small style={{ color: "#777" }}>
                  Supported formats: JPG, PNG, WEBP. Maximum size: 5 MB.
                </small>

                {/* Search images online */}
                <button
                  type="button"
                  className="image-search-button"
                  onClick={searchImages}
                  disabled={
                    imageSearching || form.name.trim().length < 2
                  }
                  style={{
                    display: "block",
                    width: "100%",
                    minHeight: "42px",
                    padding: "11px",
                    border: "1px solid #cbded0",
                    borderRadius: "8px",
                    background: "#edf5ef",
                    color: "#28623e",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {imageSearching
                    ? "Searching Images..."
                    : "Search Product Images Online"}
                </button>

                {imageError && (
                  <p className="image-search-error">
                    {imageError}
                  </p>
                )}

                {/* Selected Image Preview */}
                {(localPreview || form.image_url) && (
                  <div
                    className="selected-image-preview"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      padding: "10px",
                      border: "1px solid #e0e7e1",
                      borderRadius: "9px",
                    }}
                  >
                    <ProductImage
                      src={localPreview || form.image_url}
                      name={form.name}
                    />

                    <div style={{ flex: 1 }}>
                      <strong>
                        {localImage
                          ? "Computer Image Selected"
                          : "Selected Image"}
                      </strong>
                      {localImage && (
                        <small style={{ display: "block" }}>
                          {localImage.name}
                        </small>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={removeSelectedImage}
                    >
                      Remove
                    </button>
                  </div>
                )}

                {!localPreview && !form.image_url && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      color: "#888",
                    }}
                  >
                    <ImageIcon size={18} />
                    <small>No product image selected.</small>
                  </div>
                )}
              </div>

              {/* Online Image Search Results */}
              {imageResults.length > 0 && (
                <div className="image-search-results">
                  <h4>Select Product Image</h4>

                  <div className="image-results-grid">
                    {imageResults.map((item, index) => (
                      <button
                        type="button"
                        key={item.code || index}
                        className="image-result-item"
                        onClick={() => selectImage(item.image_url)}
                      >
                        <img
                          src={item.image_url}
                          alt={item.name || "Product"}
                        />
                        <span>{item.name}</span>
                        <small>{item.brand}</small>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Modal Actions */}
              <div className="product-modal-actions">
                <button
                  type="button"
                  className="cancel-product-btn"
                  onClick={() => {
                    setModalOpen(false);
                    clearLocalImage();
                  }}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="add-product-btn"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "Save Changes"
                    : "Add Product"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
