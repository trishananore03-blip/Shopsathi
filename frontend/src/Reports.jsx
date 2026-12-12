

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import { useEffect, useState } from "react";

import {
  IndianRupee,
  ShoppingCart,
  TrendingUp,
  CreditCard,
  RefreshCw,
  Package,
} from "lucide-react";

import "./Reports.css";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8001";

// Get authentication token
function getAuthHeaders() {
  const token = sessionStorage.getItem("shopsathi_token");

  if (!token) {
    throw new Error("Login session not found. Please login again.");
  }

  return {
    Authorization: `Bearer ${token}`,
  };
}

export default function Reports() {
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [saleItems, setSaleItems] = useState([]);
  const [dateFilter, setDateFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Load reports data
  const loadReports = async () => {
    try {
      setLoading(true);
      setError("");

      const headers = getAuthHeaders();

      // Fetch sales and products with authentication
      const [salesRes, productsRes] = await Promise.all([
        fetch(`${API}/api/sales`, {
          headers,
        }),
        fetch(`${API}/api/products`, {
          headers,
        }),
      ]);

      if (!salesRes.ok) {
        throw new Error(`Sales API failed: ${salesRes.status}`);
      }

      if (!productsRes.ok) {
        throw new Error(`Products API failed: ${productsRes.status}`);
      }


      const salesData = await salesRes.json();
      const productsData = await productsRes.json();

      // Fetch items belonging to each sale with authentication
      const saleItemsResponses = await Promise.all(
        salesData.map((sale) =>
          fetch(`${API}/api/sales/${sale.id}/items`, {
            headers,
          })
        )
      );

      const failedItemsResponse = saleItemsResponses.find(
        (response) => !response.ok
      );

      if (failedItemsResponse) {
        throw new Error(
          `Sale Items API failed: ${failedItemsResponse.status}`
        );
      }

      const saleItemsData = await Promise.all(
        saleItemsResponses.map((response) => response.json())
      );

      setSales(salesData);
      setProducts(productsData);
      setSaleItems(saleItemsData.flat());

    } catch (err) {
      console.error("Reports loading error:", err);
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  // Currency formatting
  const formatCurrency = (amount) => {
    return `₹${Number(amount || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  // Filter sales according to selected date
  const filteredSales = sales.filter((sale) => {
    if (dateFilter === "all") return true;

    const saleDate = new Date(sale.created_at);
    const today = new Date();

    saleDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);

    if (dateFilter === "today") {
      return saleDate.getTime() === today.getTime();
    }

    if (dateFilter === "week") {
      const lastWeek = new Date(today);
      lastWeek.setDate(today.getDate() - 6);

      return saleDate >= lastWeek && saleDate <= today;
    }

    if (dateFilter === "month") {
      return (
        saleDate.getMonth() === today.getMonth() &&
        saleDate.getFullYear() === today.getFullYear()
      );
    }

    return true;
  });

  // Calculate filtered summary
  const totalRevenue = filteredSales.reduce(
    (total, sale) =>
      total + Number(sale.total_amount || 0),
    0
  );

  const totalOrders = filteredSales.length;

  const averageSale =
    totalOrders > 0 ? totalRevenue / totalOrders : 0;

  // Daily sales chart data
  const dailySales = Object.values(
    filteredSales.reduce((acc, sale) => {
      const date = sale.created_at.slice(0, 10);

      if (!acc[date]) {
        acc[date] = {
          date,
          revenue: 0,
          orders: 0,
        };
      }

      acc[date].revenue += Number(sale.total_amount || 0);
      acc[date].orders += 1;

      return acc;
    }, {})
  )
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((item) => ({
      ...item,
      day: new Date(`${item.date}T00:00:00`).toLocaleDateString(
        "en-IN",
        { day: "2-digit", month: "short" }
      ),
    }));

  // Payment method breakdown
  const paymentTotals = filteredSales.reduce((acc, sale) => {
    const method = sale.payment_method || "Other";

    acc[method] =
      (acc[method] || 0) +
      Number(sale.total_amount || 0);

    return acc;
  }, {});

  const paymentColors = {
    Cash: "#43865B",
    UPI: "#6E75C8",
    Card: "#D69A45",
  };

  // Best-selling products for selected date range
  const filteredSaleIds = new Set(
    filteredSales.map((sale) => sale.id)
  );

  const productSales = {};

  saleItems
    .filter((item) => filteredSaleIds.has(item.sale_id))
    .forEach((item) => {
      const id = item.product_id;

      if (!productSales[id]) {
        productSales[id] = {
          productId: id,
          quantity: 0,
          revenue: 0,
        };
      }

      productSales[id].quantity += Number(item.quantity || 0);
      productSales[id].revenue += Number(item.subtotal || 0);
    });

  const bestSellingProducts = Object.values(productSales)
    .map((item) => ({
      ...item,
      name:
        products.find((product) => product.id === item.productId)?.name ||
        `Product #${item.productId}`,
    }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);

  if (loading) {
    return (
      <div className="reports-loading">
        Loading reports...
      </div>
    );
  }

  return (
    <div className="reports-page">

      {/* Header */}
      <div className="reports-header">
        <div>
          <span className="reports-eyebrow">
            BUSINESS PERFORMANCE
          </span>

          <h1>Reports & Analytics</h1>

          <p>
            Understand your shop's sales and business performance.
          </p>
        </div>

        <div className="reports-header-actions">
          <select
            className="date-filter-select"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          >
            <option value="all">All Time</option>
            <option value="today">Today</option>
            <option value="week">Last 7 Days</option>
            <option value="month">This Month</option>
          </select>

          <button
            className="reports-refresh"
            onClick={loadReports}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh Reports
          </button>
        </div>
      </div>

      {error && (
        <div className="reports-error">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="reports-stats">

        <div className="report-stat-card">
          <div className="report-icon revenue">
            <IndianRupee size={21} />
          </div>

          <span>Total Revenue</span>

          <h2>{formatCurrency(totalRevenue)}</h2>

          <small>Revenue for selected period</small>
        </div>

        <div className="report-stat-card">
          <div className="report-icon orders">
            <ShoppingCart size={21} />
          </div>

          <span>Total Orders</span>

          <h2>{totalOrders}</h2>

          <small>Orders for selected period</small>
        </div>

        <div className="report-stat-card">
          <div className="report-icon average">
            <TrendingUp size={21} />
          </div>

          <span>Average Order Value</span>

          <h2>{formatCurrency(averageSale)}</h2>

          <small>Average revenue per order</small>
        </div>

      </div>

      {/* Daily Sales Chart */}
      <section className="report-panel daily-chart-panel">

        <div className="report-panel-heading">
          <div>
            <h2>Daily Sales Trend</h2>
            <p>Revenue generated each day</p>
          </div>

          <TrendingUp size={20} />
        </div>

        {dailySales.length === 0 ? (
          <p className="report-empty">
            No sales available for this period.
          </p>
        ) : (
          <div className="daily-chart">
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={dailySales}>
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
                      stopColor="#43865B"
                      stopOpacity={0.3}
                    />

                    <stop
                      offset="95%"
                      stopColor="#43865B"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#edf0eb"
                />

                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 11 }}
                />

                <YAxis
                  tick={{ fontSize: 11 }}
                />

                <Tooltip
                  formatter={(value) => [
                    formatCurrency(value),
                    "Revenue",
                  ]}
                />

                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#43865B"
                  strokeWidth={3}
                  fill="url(#salesGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

      </section>

      {/* Best Selling Products */}
      <section className="report-panel best-selling-panel">

        <div className="report-panel-heading">
          <div>
            <h2>Best-Selling Products</h2>
            <p>Top 5 products based on units sold</p>
          </div>

          <Package size={20} />
        </div>

        {bestSellingProducts.length === 0 ? (
          <p className="report-empty">
            No product sales available for this period.
          </p>
        ) : (
          <div className="best-selling-list">

            {bestSellingProducts.map((product, index) => (
              <div
                className="best-selling-item"
                key={product.productId}
              >
                <div className="best-selling-rank">
                  {index + 1}
                </div>

                <div className="best-selling-info">
                  <strong>{product.name}</strong>

                  <small>
                    {product.quantity} units sold
                  </small>
                </div>

                <strong className="best-selling-revenue">
                  {formatCurrency(product.revenue)}
                </strong>
              </div>
            ))}

          </div>
        )}

      </section>

      {/* Payment and Recent Transactions */}
      <div className="reports-content-grid">

        {/* Payment Breakdown */}
        <section className="report-panel">

          <div className="report-panel-heading">
            <div>
              <h2>Payment Breakdown</h2>
              <p>Revenue by payment method</p>
            </div>

            <CreditCard size={20} />
          </div>

          {Object.entries(paymentTotals).length === 0 ? (
            <p className="report-empty">
              No payment data available.
            </p>
          ) : (
            <div className="payment-list">

              {Object.entries(paymentTotals).map(
                ([method, amount]) => {
                  const percentage =
                    totalRevenue > 0
                      ? (amount / totalRevenue) * 100
                      : 0;

                  return (
                    <div className="payment-item" key={method}>

                      <div className="payment-item-top">
                        <strong>{method}</strong>

                        <span>
                          {formatCurrency(amount)}
                        </span>
                      </div>

                      <div className="payment-track">
                        <div
                          className="payment-fill"
                          style={{
                            width: `${percentage}%`,
                            background:
                              paymentColors[method] || "#84958A",
                          }}
                        />
                      </div>

                      <small>
                        {percentage.toFixed(1)}% of revenue
                      </small>

                    </div>
                  );
                }
              )}

            </div>
          )}

        </section>

        {/* Recent Transactions */}
        <section className="report-panel">

          <div className="report-panel-heading">
            <div>
              <h2>Recent Transactions</h2>
              <p>Latest recorded sales</p>
            </div>

            <ShoppingCart size={20} />
          </div>

          <div className="recent-sales-list">

            {filteredSales.slice(0, 5).map((sale) => (
              <div className="recent-sale" key={sale.id}>

                <div className="recent-sale-icon">
                  <ShoppingCart size={17} />
                </div>

                <div className="recent-sale-info">
                  <strong>Sale #{sale.id}</strong>

                  <small>
                    {sale.payment_method} ·{" "}
                    {new Date(sale.created_at).toLocaleString("en-IN")}
                  </small>
                </div>

                <strong className="recent-sale-amount">
                  {formatCurrency(sale.total_amount)}
                </strong>

              </div>
            ))}

            {filteredSales.length === 0 && (
              <p className="report-empty">
                No sales recorded for this period.
              </p>
            )}

          </div>

        </section>

      </div>

    </div>
  );
}
