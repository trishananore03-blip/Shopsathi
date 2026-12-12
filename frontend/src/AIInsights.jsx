
import { useEffect, useState } from "react";
import {
  Sparkles,
  TrendingUp,
  Package,
  Lightbulb,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
} from "lucide-react";
import "./AIInsights.css";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8001";

export default function AIInsights() {
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [saleItems, setSaleItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadInsights = async () => {
    try {
      setLoading(true);
      setError("");

      const token = sessionStorage.getItem("shopsathi_token");

      if (!token) {
        throw new Error("Login session not found. Please login again.");
      }

      const headers = {
        Authorization: `Bearer ${token}`,
      };

      const [productsRes, salesRes] = await Promise.all([
        fetch(`${API}/api/products`, { headers }),
        fetch(`${API}/api/sales`, { headers }),
      ]);

      if (!productsRes.ok || !salesRes.ok) {
        throw new Error("Unable to load business data.");
      }

      const productsData = await productsRes.json();
      const salesData = await salesRes.json();

      const itemsResponses = await Promise.all(
        salesData.map((sale) =>
          fetch(`${API}/api/sales/${sale.id}/items`, { headers })
        )
      );

      const itemsData = await Promise.all(
        itemsResponses.map((response) => {
          if (!response.ok) {
            throw new Error("Unable to load sales items.");
          }
          return response.json();
        })
      );

      const allItems = itemsData.flat();

      setSaleItems(allItems);
      setProducts(productsData);
      setSales(salesData);

    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInsights();
  }, []);

  // Inventory calculations
  const lowStockProducts = products.filter(
    (product) => Number(product.quantity) <= 10
  );

  const outOfStockProducts = products.filter(
    (product) => Number(product.quantity) === 0
  );

  const inventoryValue = products.reduce(
    (total, product) =>
      total +
      Number(product.price || 0) *
        Number(product.quantity || 0),
    0
  );

  // Sales calculations
  const totalRevenue = sales.reduce(
    (total, sale) =>
      total + Number(sale.total_amount || 0),
    0
  );

  // Best-selling products analysis
  const productSales = saleItems.reduce((acc, item) => {
    const productId = item.product_id;

    if (!acc[productId]) {
      acc[productId] = {
        productId,
        quantitySold: 0,
        revenue: 0,
      };
    }

    acc[productId].quantitySold += Number(item.quantity || 0);
    acc[productId].revenue += Number(item.subtotal || 0);

    return acc;
  }, {});

  const topSellingProducts = Object.values(productSales)
    .map((item) => {
      const product = products.find(
        (p) => p.id === item.productId
      );

      return {
        ...item,
        name: product ? product.name : "Unknown Product",
      };
    })
    .sort((a, b) => b.quantitySold - a.quantitySold)
    .slice(0, 5);

  // Sales Performance Analysis
  const unsoldProducts = products.filter(
    (product) =>
      !productSales[product.id] ||
      productSales[product.id].quantitySold === 0
  );

  const averageOrderValue =
    sales.length > 0 ? totalRevenue / sales.length : 0;

  const salesPerformanceRecommendations = [];

  if (topSellingProducts.length > 0) {
    const bestProduct = topSellingProducts[0];

    salesPerformanceRecommendations.push({
      title: "Your Best-Selling Product",
      description: `${bestProduct.name} is your top-selling product with ${bestProduct.quantitySold} units sold. Maintain sufficient stock to meet customer demand.`,
      type: "success",
    });
  }

  if (unsoldProducts.length > 0) {
    salesPerformanceRecommendations.push({
      title: "Products With No Recorded Sales",
      description: `${unsoldProducts.length} product(s) have no recorded sales. Consider improving their visibility or offering promotional discounts.`,
      type: "warning",
    });
  }

  if (sales.length > 0) {
    salesPerformanceRecommendations.push({
      title: "Average Order Value",
      description: `Your average order value is ₹${averageOrderValue.toFixed(2)}. Consider product bundles and complementary items to increase the value of each order.`,
      type: "info",
    });
  }

  // Automatic recommendations
  const recommendations = [];

  if (outOfStockProducts.length > 0) {
    recommendations.push({
      title: "Products are out of stock",
      description: `${outOfStockProducts.length} product(s) need immediate restocking.`,
      type: "danger",
    });
  }

  if (lowStockProducts.length > 0) {
    recommendations.push({
      title: "Restock low inventory",
      description: lowStockProducts
        .map((product) => `${product.name} (${product.quantity} left)`)
        .join(", "),
      type: "warning",
    });
  }

  if (lowStockProducts.length === 0) {
    recommendations.push({
      title: "Inventory looks healthy",
      description: "No products are currently below the stock threshold.",
      type: "success",
    });
  }

  if (sales.length === 0) {
    recommendations.push({
      title: "Start recording sales",
      description: "Record transactions to unlock sales performance insights.",
      type: "info",
    });
  } else {
    recommendations.push({
      title: "Sales activity",
      description: `You have recorded ${sales.length} transactions with total revenue of ₹${totalRevenue.toFixed(2)}.`,
      type: "info",
    });
  }

  if (loading) {
    return (
      <div className="insights-loading">
        Analyzing your shop data...
      </div>
    );
  }

  return (
    <div className="insights-page">
      <div className="insights-header">
        <div>
          <span className="insights-eyebrow">
            SMART BUSINESS ASSISTANT
          </span>
          <h1>AI Sales Insights</h1>
          <p>
            Understand your business with intelligent recommendations.
          </p>
        </div>

        <button className="insights-refresh" onClick={loadInsights}>
          <RefreshCw size={16} />
          Refresh Insights
        </button>
      </div>

      {error && <div className="insights-error">{error}</div>}

      <div className="insights-welcome">
        <Sparkles size={28} />
        <div>
          <h2>Your Business Intelligence Dashboard</h2>
          <p>
            Discover sales patterns, inventory risks and opportunities
            using your actual shop data.
          </p>
        </div>
      </div>

      <div className="insights-grid">
        <section className="insight-card">
          <TrendingUp size={24} />
          <h3>Sales Performance</h3>
          <h2>₹{totalRevenue.toFixed(2)}</h2>
          <p>{sales.length} recorded transactions</p>
        </section>

        <section className="insight-card">
          <Package size={24} />
          <h3>Inventory Overview</h3>
          <h2>{products.length} Products</h2>
          <p>Current inventory value: ₹{inventoryValue.toFixed(2)}</p>
        </section>

        <section className="insight-card">
          <AlertTriangle size={24} />
          <h3>Low Stock Alerts</h3>
          <h2>{lowStockProducts.length}</h2>
          <p>Products with 10 or fewer units</p>
        </section>
      </div>

      <div className="insights-section">
        <h2>
          <Lightbulb size={21} />
          Business Recommendations
        </h2>

        <div className="recommendation-list">
          {recommendations.map((item, index) => (
            <div
              className={`recommendation-item ${item.type}`}
              key={index}
            >
              <div className="recommendation-icon">
                {item.type === "success" ? (
                  <CheckCircle size={21} />
                ) : (
                  <Lightbulb size={21} />
                )}
              </div>

              <div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sales Performance Recommendations */}
      <div className="insights-section">
        <h2>
          <TrendingUp size={21} />
          Sales Performance Recommendations
        </h2>

        <div className="recommendation-list">
          {salesPerformanceRecommendations.length === 0 ? (
            <p className="empty-insights">
              Record sales to receive performance recommendations.
            </p>
          ) : (
            salesPerformanceRecommendations.map((item, index) => (
              <div
                className={`recommendation-item ${item.type}`}
                key={index}
              >
                <div className="recommendation-icon">
                  <Lightbulb size={21} />
                </div>

                <div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Best-Selling Products */}
      <div className="insights-section">
        <h2>
          <TrendingUp size={21} />
          Top 5 Best-Selling Products
        </h2>

        {topSellingProducts.length === 0 ? (
          <p className="empty-insights">
            No sales item data available yet.
          </p>
        ) : (
          <div className="best-selling-list">
            {topSellingProducts.map((product, index) => (
              <div className="best-selling-item" key={product.productId}>
                <div className="selling-rank">#{index + 1}</div>

                <div className="selling-product-info">
                  <strong>{product.name}</strong>
                  <p>{product.quantitySold} units sold</p>
                </div>

                <div className="selling-revenue">
                  ₹{product.revenue.toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Inventory Requiring Attention */}
      <div className="insights-section">
        <h2>
          <Package size={21} />
          Inventory Requiring Attention
        </h2>

        {lowStockProducts.length === 0 ? (
          <p className="empty-insights">
            All products have sufficient stock.
          </p>
        ) : (
          <div className="low-stock-list">
            {lowStockProducts.map((product) => (
              <div className="low-stock-item" key={product.id}>
                <div>
                  <strong>{product.name}</strong>
                  <p>{product.category}</p>
                </div>

                <span>{product.quantity} units left</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
