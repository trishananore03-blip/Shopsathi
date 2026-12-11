import Settings from "./Settings";
import Login from "./Login";
import AIInsights from "./AIInsights";
import Reports from "./Reports";
import Customers from "./customers";
import Sales from "./Sales";
import Products from "./Products";
import Udhaar from "./Udhaar";
import { useState, useEffect, useMemo } from "react";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  Wallet,
  BarChart3,
  Sparkles,
 Settings as SettingsIcon,
  Store,
  Menu,
  X,
  Search,
  Bell,
  RefreshCw,
  CalendarDays,
  ArrowUpRight,
  ArrowDownRight,
  IndianRupee,
  Boxes,
  UserRound,
  TrendingUp,
  AlertTriangle,
  Image as ImageIcon,
  ChevronRight,
  Plus,
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

// --------------------------------------------------
// API CONFIGURATION
// --------------------------------------------------

const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";


async function apiGet(endpoint, token) {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error(`API request failed (${response.status})`);
  }

  return response.json();
}

// --------------------------------------------------
// HELPER FUNCTIONS
// --------------------------------------------------

function getList(response, possibleKeys = []) {
  if (Array.isArray(response)) return response;

  for (const key of possibleKeys) {
    if (Array.isArray(response?.[key])) {
      return response[key];
    }
  }

  return [];
}

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function rupee(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(toNumber(value));
}

function initials(name = "Shop Owner") {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function stockState(stock) {
  if (stock <= 0) return "out";
  if (stock <= 10) return "low";
  return "ok";
}

const stockLabel = {
  ok: "In stock",
  low: "Low stock",
  out: "Out of stock",
};

function normalizeProduct(product) {
  return {
    id: product.id ?? product.product_id,
    name: product.name ?? product.product_name ?? "Unnamed product",
    category: product.category ?? product.category_name ?? "General",
    price: toNumber(product.price ?? product.selling_price),
    stock: toNumber(
      product.stock ??
      product.quantity ??
      product.stock_quantity
    ),
    image:
      product.image_url ??
      product.image ??
      product.photo ??
      "",
  };
}

function normalizeSale(sale, customersById = {}) {
  const customerId = sale.customer_id;
  const customer = customersById[customerId];

  const customerName =
    sale.customer_name ??
    sale.customer ??
    customer?.name ??
    customer?.customer_name ??
    "Walk-in Customer";

  const date =
    sale.sale_date ??
    sale.created_at ??
    sale.date ??
    sale.bill_date;

  const amount = toNumber(
    sale.total_amount ??
    sale.total ??
    sale.amount ??
    sale.grand_total
  );

  return {
    id: sale.id ?? sale.sale_id ?? Math.random(),
    customer: typeof customerName === "object"
      ? customerName.name ?? "Walk-in Customer"
      : customerName,
    date: formatDate(date),
    rawDate: date,
    amount,
    method:
      sale.payment_method ??
      sale.payment_type ??
      sale.method ??
      "Cash",
    status:
      sale.status ??
      (sale.payment_status === "paid" ? "Paid" : "Completed"),
  };
}

// --------------------------------------------------
// IMAGE COMPONENT
// --------------------------------------------------

function SafeImage({ src, alt, className = "" }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className={`img-fallback ${className}`}>
        <ImageIcon size={25} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

// --------------------------------------------------
// SIDEBAR
// --------------------------------------------------

function Sidebar({ open, onClose, active, onSelect }) {
  const navigation = [
    { label: "Dashboard", icon: LayoutDashboard },
    { label: "Products", icon: Package },
    { label: "Sales & Billing", icon: ShoppingCart },
    { label: "Customers", icon: Users },
    { label: "Udhaar", icon: Wallet },
    { label: "Reports", icon: BarChart3 },
    { label: "AI Insights", icon: Sparkles },
  ];

  return (
    <>
      <div
        className={`scrim ${open ? "show" : ""}`}
        onClick={onClose}
      />

      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <Store size={22} />
          </div>

          <div>
            <div className="brand-name">ShopSathi</div>
            <div className="brand-sub">YOUR SMART SHOP PARTNER</div>
          </div>

          <button
            className="icon-btn close-btn"
            onClick={onClose}
            aria-label="Close menu"
          >
            <X size={19} />
          </button>
        </div>

        <div className="nav-caption">WORKSPACE</div>

        <nav className="nav">
          {navigation.map(({ label, icon: Icon, soon }) => (
            <button
              key={label}
              className={`nav-item ${active === label ? "active" : ""}`}
              onClick={() => {
                onSelect(label);
                onClose();
              }}
            >
              <Icon size={17} />
              <span>{label}</span>
              {soon && <small className="nav-soon">SOON</small>}
            </button>
          ))}
        </nav>

        <div className="sidebar-note">
          <Sparkles size={17} />
          <span>
            Smarter shopkeeping starts with better insights.
          </span>
        </div>

        <button
          className={`nav-item ${active === "Settings" ? "active" : ""}`}
          onClick={() => {
            onSelect("Settings");
            onClose();
          }}
        >
       <SettingsIcon size={17} />
          <span>Settings</span>
        </button>

        <div className="owner">
          <div className="avatar gold">SO</div>
          <div>
            <strong>Shop Owner</strong>
            <small>Administrator</small>
          </div>
        </div>
      </aside>
    </>
  );
}

// --------------------------------------------------
// TOPBAR
// --------------------------------------------------


function Topbar({
  onMenu,
  onRefresh,
  refreshing,
  search,
  setSearch,
  onLogout,
}) {
  const today = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <header className="topbar">
      <button
        className="icon-btn menu-btn"
        onClick={onMenu}
        aria-label="Open menu"
      >
        <Menu size={21} />
      </button>

      <div className="crumbs">
        <span>Workspace</span>
        <ChevronRight size={13} />
        <strong>Dashboard</strong>
      </div>

      <label className="search">
        <Search size={17} />
        <input
          type="search"
          placeholder="Search products or sales..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>

      <div className="topbar-date">
        <CalendarDays size={15} />
        {today}
      </div>

      <button
        className="icon-btn"
        onClick={onRefresh}
        disabled={refreshing}
        title="Refresh dashboard"
        aria-label="Refresh dashboard"
      >
        <RefreshCw
          size={18}
          className={refreshing ? "spin" : ""}
        />
      </button>

      <button
        className="icon-btn notification-btn"
        title="Notifications"
        aria-label="Notifications"
      >
        <Bell size={18} />
        <span className="dot" />
      </button>

      <div className="avatar">SO</div>

      <button
        className="logout-btn"
        onClick={onLogout}
        title="Logout"
      >
        Logout
      </button>
    </header>
  );
}

// --------------------------------------------------
// HERO SECTION
// --------------------------------------------------

function Hero({ onAction }) {
  return (
    <section className="hero">
      <img
        className="hero-img"
        src="https://images.unsplash.com/photo-1604719312566-8912e9c8a213?auto=format&fit=crop&w=1600&q=85"
        alt="Well-organized grocery shop"
      />

      <div className="hero-shade" />

      <div className="hero-body">
        <span className="eyebrow">
          YOUR SHOP. YOUR GROWTH. YOUR CONTROL.
        </span>

        <h1>
          Every little detail,
          <br />
          <em>beautifully managed.</em>
        </h1>

        <p>
          Keep track of your products, sales and customer credit
          in one simple place. Make everyday shopkeeping easier.
        </p>

        <div className="hero-actions">
          <button
            className="btn gold"
            onClick={() => onAction("Products")}
          >
            <Plus size={15} />
            Manage inventory
          </button>

          <button
            className="btn ghost"
            onClick={() => onAction("Reports")}
          >
            Explore reports
            <ArrowUpRight size={15} />
          </button>
        </div>
      </div>

      <div className="hero-stamp">
        <Store size={24} />
        <span>MADE FOR LOCAL RETAILERS</span>
        <strong>Shop smarter.</strong>
      </div>
    </section>
  );
}

// --------------------------------------------------
// STATISTICS CARDS
// --------------------------------------------------

function StatCard({ icon: Icon, label, value, note, trend }) {
  return (
    <article className="stat">
      <div className="stat-top">
        <div className="stat-icon">
          <Icon size={18} />
        </div>

        {trend && (
          <span className="trend up">
            <ArrowUpRight size={12} />
            {trend}
          </span>
        )}
      </div>

      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>

      <svg
        className="spark"
        viewBox="0 0 180 25"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 20 C20 18, 24 5, 45 12 S70 22, 90 10 S120 15, 140 6 S165 12, 180 2"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>

      <div className="muted">{note}</div>
    </article>
  );
}

function Stats({ summary }) {
  const cards = [
    {
      label: "Total Sales",
      value: rupee(summary.total_sales),
      note: "Recorded sales value",
      icon: IndianRupee,
    },
    {
      label: "Total Products",
      value: summary.total_products,
      note: "Products in your catalogue",
      icon: Boxes,
    },
    {
      label: "Total Customers",
      value: summary.total_customers,
      note: "Registered customers",
      icon: UserRound,
    },
    {
      label: "Pending Udhaar",
      value: rupee(summary.pending_udhaar),
      note: "Amount to be collected",
      icon: Wallet,
    },
  ];

  return (
    <section className="stats">
      {cards.map((card) => (
        <StatCard key={card.label} {...card} />
      ))}
    </section>
  );
}

// --------------------------------------------------
// SALES ANALYTICS
// --------------------------------------------------

function Analytics({ sales }) {
  const [period, setPeriod] = useState("7D");

  const chartData = useMemo(() => {
    const days = period === "7D" ? 7 : period === "30D" ? 30 : 90;
    const now = new Date();
    const result = [];

    for (let i = days - 1; i >= 0; i--) {
      const day = new Date(now);
      day.setHours(0, 0, 0, 0);
      day.setDate(day.getDate() - i);

      const nextDay = new Date(day);
      nextDay.setDate(day.getDate() + 1);

      const total = sales
        .filter((sale) => {
          if (!sale.rawDate) return false;
          const date = new Date(sale.rawDate);
          return date >= day && date < nextDay;
        })
        .reduce((sum, sale) => sum + sale.amount, 0);

      result.push({
        date: day.toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
        }),
        sales: total,
      });
    }

    return result;
  }, [sales, period]);

  const total = chartData.reduce((sum, item) => sum + item.sales, 0);

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <span className="section-kicker">SALES PERFORMANCE</span>
          <h2>Sales overview</h2>
          <p className="muted" style={{ marginTop: 5 }}>
            {rupee(total)} recorded in this period
          </p>
        </div>

        <div className="segmented">
          {["7D", "30D", "90D"].map((item) => (
            <button
              key={item}
              className={period === item ? "on" : ""}
              onClick={() => setPeriod(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {sales.length === 0 ? (
        <div className="chart-empty">
          <div className="empty">
            Your sales chart will appear here after recording sales.
          </div>
        </div>
      ) : (
        <div className="chart">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 8, left: -18, bottom: 0 }}
            >
              <defs>
                <linearGradient
                  id="salesGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="#1f4d3a"
                    stopOpacity={0.25}
                  />
                  <stop
                    offset="95%"
                    stopColor="#1f4d3a"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>

              <CartesianGrid
                stroke="#eee9dc"
                strokeDasharray="4 5"
                vertical={false}
              />

              <XAxis
                dataKey="date"
                tick={{ fontSize: 10, fill: "#7a7f72" }}
                axisLine={false}
                tickLine={false}
                minTickGap={20}
              />

              <YAxis
                tick={{ fontSize: 10, fill: "#7a7f72" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(value) =>
                  value >= 1000
                    ? `₹${value / 1000}k`
                    : `₹${value}`
                }
              />

              <Tooltip
                formatter={(value) => [rupee(value), "Sales"]}
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #e4dfd0",
                  fontSize: 12,
                }}
              />

              <Area
                type="monotone"
                dataKey="sales"
                stroke="#1f4d3a"
                strokeWidth={2.5}
                fill="url(#salesGradient)"
                activeDot={{
                  r: 5,
                  stroke: "#c9a24a",
                  strokeWidth: 3,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

// --------------------------------------------------
// AI / RULE-BASED INSIGHTS
// --------------------------------------------------

function Insights({ products, summary }) {
  const lowCount = products.filter(
    (product) => product.stock > 0 && product.stock <= 10
  ).length;

  const outCount = products.filter(
    (product) => product.stock <= 0
  ).length;

  const items = [];

  if (outCount) {
    items.push({
      title: "Restock needed",
      text: `${outCount} product${outCount > 1 ? "s are" : " is"} currently out of stock. Check these before the next customer visit.`,
    });
  }

  if (lowCount) {
    items.push({
      title: "Low stock watch",
      text: `${lowCount} product${lowCount > 1 ? "s have" : " has"} 10 or fewer units remaining.`,
    });
  }

  if (summary.pending_udhaar > 0) {
    items.push({
      title: "Customer credit",
      text: `${rupee(summary.pending_udhaar)} is currently pending as Udhaar. Keep customer balances up to date.`,
    });
  }

  if (!items.length) {
    items.push({
      title: "Looking good",
      text: "No immediate stock alerts or pending Udhaar were found in the current data.",
    });
  }

  return (
    <section className="ai">
      <div className="ai-head">
        <span className="ai-badge">
          <Sparkles size={14} />
          Shop insights
        </span>

        <h2>A few things to keep an eye on</h2>

        <p>
          Helpful observations based on your current shop data.
        </p>
      </div>

      <ol>
        {items.slice(0, 3).map((item, index) => (
          <li key={item.title}>
            <span className="ai-num">0{index + 1}</span>
            <div>
              <strong>{item.title}</strong>
              <p>{item.text}</p>
            </div>
          </li>
        ))}
      </ol>

      <small className="insight-note">
        These are rule-based summaries, not AI-generated predictions.
      </small>
    </section>
  );
}

// --------------------------------------------------
// PRODUCT SHOWCASE
// --------------------------------------------------

function Showcase({ products }) {
  return (
    <section className="block">
      <div className="block-head">
        <div>
          <span className="section-kicker">YOUR CATALOGUE</span>
          <h2>Products at a glance</h2>
        </div>

        <span className="muted">
          {products.length} products
        </span>
      </div>

      {products.length === 0 ? (
        <div className="empty">
          No products found. Add products to your inventory to see them here.
        </div>
      ) : (
        <div className="products">
      {products.slice(0, 8).map((product) => {
            const state = stockState(product.stock);

            return (
              <article className="product" key={product.id}>
                <div className="product-media">
                  <SafeImage
                    src={product.image}
                    alt={product.name}
                  />

                  <span className={`pill ${state}`}>
                    {stockLabel[state]}
                  </span>
                </div>

                <div className="product-body">
                  <small>{product.category}</small>
                  <h3>{product.name}</h3>

                  <div className="product-foot">
                    <strong>{rupee(product.price)}</strong>
                    <span className="muted">
                      {product.stock} in stock
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

// --------------------------------------------------
// RECENT SALES TABLE
// --------------------------------------------------

function SalesTable({ sales }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <span className="section-kicker">LATEST TRANSACTIONS</span>
          <h2>Recent sales</h2>
        </div>

        <span className="muted">
          {sales.length} records
        </span>
      </div>

      {sales.length === 0 ? (
        <div className="empty">
          No sales recorded yet. Your first bill will appear here.
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Sale ID</th>
                <th>Customer</th>
                <th>Date</th>
                <th>Method</th>
                <th className="r">Amount</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {sales.slice(0, 6).map((sale) => (
                <tr key={sale.id}>
                  <td className="mono">#{sale.id}</td>

                  <td>
                    <span className="who">
                      <span className="avatar sm">
                        {initials(sale.customer)}
                      </span>
                      {sale.customer}
                    </span>
                  </td>

                  <td>{sale.date}</td>
                  <td>{sale.method}</td>

                  <td className="r">
                    <strong>{rupee(sale.amount)}</strong>
                  </td>

                  <td>
                    <span
                      className={`badge ${String(
                        sale.status
                      ).toLowerCase()}`}
                    >
                      {sale.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// --------------------------------------------------
// STOCK ALERTS
// --------------------------------------------------

function Alerts({ products }) {
  const list = products
    .filter((product) => product.stock <= 10)
    .sort((a, b) => a.stock - b.stock);

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <span className="section-kicker">INVENTORY HEALTH</span>
          <h2>Stock alerts</h2>
        </div>

        <AlertTriangle size={18} className="warn" />
      </div>

      {list.length === 0 ? (
        <div className="empty">
          All listed products have more than 10 units in stock.
        </div>
      ) : (
        <ul className="alerts">
          {list.slice(0, 5).map((product) => {
            const state = stockState(product.stock);

            return (
              <li key={product.id}>
                <SafeImage
                  className="thumb"
                  src={product.image}
                  alt={product.name}
                />

                <div>
                  <strong>{product.name}</strong>

                  <span className={`pill ${state} flat`}>
                    {product.stock === 0
                      ? "Out of stock"
                      : `Only ${product.stock} left`}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// --------------------------------------------------
// LOADING STATE
// --------------------------------------------------

function LoadingState() {
  return (
    <div className="skeleton-wrap">
      <div className="sk sk-hero" />

      <div className="sk-row">
        {[1, 2, 3, 4].map((item) => (
          <div className="sk" key={item} />
        ))}
      </div>
    </div>
  );
}

// --------------------------------------------------
// MAIN APP
// --------------------------------------------------

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState("Dashboard");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [token, setToken] = useState(
  () => sessionStorage.getItem("shopsathi_token") || ""
);

const [owner, setOwner] = useState(null);
const [authChecking, setAuthChecking] = useState(true);
// Verify existing login session
useEffect(() => {
  async function verifySession() {
    if (!token) {
      setAuthChecking(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/api/auth/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Session expired");
      }

      const ownerData = await response.json();
      setOwner(ownerData);
    } catch {
      sessionStorage.removeItem("shopsathi_token");
      setToken("");
      setOwner(null);
    } finally {
      setAuthChecking(false);
    }
  }

  verifySession();
}, [token]);
// Handle successful login
const handleLogin = (result) => {
  sessionStorage.setItem("shopsathi_token", result.access_token);
  setToken(result.access_token);
  setOwner(result.owner);
};

// Handle logout
const handleLogout = () => {
  sessionStorage.removeItem("shopsathi_token");
  setToken("");
  setOwner(null);
  setData(null);
  setActiveNav("Dashboard");
};
  const loadDashboard = async () => {
    setRefreshing(true);
    setError("");

    try {
      const [
        summaryResponse,
        salesResponse,
        productsResponse,
        customersResponse,
      ] = await Promise.all([
       apiGet("/api/dashboard/summary", token),
apiGet("/api/dashboard/recent-sales", token),
apiGet("/api/products", token),
apiGet("/api/customers", token).catch(() => []),
      ]);

      const customers = getList(customersResponse, [
        "customers",
        "items",
      ]);

      const customersById = Object.fromEntries(
        customers.map((customer) => [customer.id, customer])
      );

      const rawProducts = getList(productsResponse, [
        "products",
        "items",
      ]);

      const rawSales = getList(salesResponse, [
        "sales",
        "items",
        "recent_sales",
      ]);

      const summary = {
        total_sales: toNumber(
          summaryResponse.total_sales ??
          summaryResponse.total_revenue
        ),

        total_products: toNumber(
          summaryResponse.total_products ??
          summaryResponse.product_count
        ),

        total_customers: toNumber(
          summaryResponse.total_customers ??
          summaryResponse.customer_count
        ),

        pending_udhaar: toNumber(
          summaryResponse.pending_udhaar ??
          summaryResponse.total_pending_udhaar
        ),

        trends: summaryResponse.trends || null,
      };

      const normalizedProducts = rawProducts.map(normalizeProduct);

      const normalizedSales = rawSales
        .map((sale) => normalizeSale(sale, customersById))
        .sort(
          (a, b) =>
            new Date(b.rawDate || 0) -
            new Date(a.rawDate || 0)
        );

      setData({
        summary,
        products: normalizedProducts,
        sales: normalizedSales,
      });
    } catch (loadError) {
      setError(
        `Could not connect to the ShopSathi API. ${loadError.message}. Check that the FastAPI server is running at ${API_BASE}.`
      );

      setData(null);
    } finally {
      setRefreshing(false);
    }
  };

useEffect(() => {
  if (token && owner) {
    loadDashboard();
  }
}, [token, owner]);

  const filteredProducts = useMemo(() => {
    if (!data) return [];

    const query = search.trim().toLowerCase();

    return query
      ? data.products.filter((product) =>
          `${product.name} ${product.category}`
            .toLowerCase()
            .includes(query)
        )
      : data.products;
  }, [data, search]);

  const filteredSales = useMemo(() => {
    if (!data) return [];

    const query = search.trim().toLowerCase();

    return query
      ? data.sales.filter((sale) =>
          `${sale.customer} ${sale.id} ${sale.method}`
            .toLowerCase()
            .includes(query)
        )
      : data.sales;
  }, [data, search]);

  const handleNav = (label) => {
    setActiveNav(label);

    if (
      label === "Dashboard" ||
      label === "Products" ||
      label === "Sales & Billing" ||
      label === "Customers" ||
      label === "Udhaar" ||
      label === "Reports" ||
      label === "AI Insights"
    ) {
      setNotice("");
    } else {
      setNotice(
        `${label} is planned as a separate module. The dashboard is the currently connected screen.`
      );
    }
  };
if (authChecking) {
  return <LoadingState />;
}

if (!token || !owner) {
  return <Login onLogin={handleLogin} />;
}
  return (
    <div className="app">
      <Sidebar
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        active={activeNav}
        onSelect={handleNav}
      />

      <div className="main">
        <Topbar
          onMenu={() => setMenuOpen(true)}
          onRefresh={loadDashboard}
          refreshing={refreshing}
          search={search}
          setSearch={setSearch}
          onLogout={handleLogout}
        />

        <main className="content">
          {notice && (
            <div className="notice">
              <span>{notice}</span>

              <button
                onClick={() => {
                  setNotice("");
                  setActiveNav("Dashboard");
                }}
                aria-label="Dismiss notice"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {activeNav === "Products" ? (
            <Products />
          ) : activeNav === "Sales & Billing" ? (
            <Sales />
          ) : activeNav === "Customers" ? (
            <Customers />
          ) : activeNav === "Udhaar" ? (
            <Udhaar />
          ) : activeNav === "Reports" ? (
            <Reports />
         ) : activeNav === "AI Insights" ? (
  <AIInsights />
) : activeNav === "Settings" ? (
  <Settings owner={owner} onLogout={handleLogout} />
) : (
            <>
              {error && (
                <div className="error">
                  <strong>Connection issue</strong>
                  <span>{error}</span>

                  <button
                    className="btn small"
                    onClick={loadDashboard}
                  >
                    Try again
                  </button>
                </div>
              )}

              {!data && !error && <LoadingState />}

              {data && (
                <>
                  <Hero onAction={handleNav} />

                  <Stats summary={data.summary} />

                  <div className="grid-2">
                    <Analytics sales={data.sales} />

                    <Insights
                      products={data.products}
                      summary={data.summary}
                    />
                  </div>

                  <Showcase products={filteredProducts} />

                  <div className="grid-2 even">
                    <SalesTable sales={filteredSales} />
                    <Alerts products={filteredProducts} />
                  </div>

                  <footer className="dashboard-footer">
                    <span>ShopSathi</span>
                    <span>
                      Simple tools for everyday shopkeeping.
                    </span>
                  </footer>
                </>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
