import { useState, useEffect, useMemo, useRef } from 'react';
import { CartProvider } from './context/CartContext';
import Navbar from './components/Navbar';
import ProductCard from './components/ProductCard';
import ProductDetails from './components/ProductDetails';
import CartModal from './components/CartModal';
import './App.css';

function ShopContent() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  // Search & Debounce
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Filters & Sorting
  const [selectedCategory, setSelectedCategory] = useState('');
  const [sortBy, setSortBy] = useState('default');

  // Infinite Scroll Pagination
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 12;

  // Modals
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Sentinel ref for Intersection Observer
  const observerTarget = useRef(null);

  // Debouncing search input (400ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 400);

    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Fetch categories once on mount
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await fetch('https://dummyjson.com/products/category-list');
        const data = await res.json();
        if (Array.isArray(data)) {
          setCategories(data);
        }
      } catch (err) {
        console.error('Error fetching categories:', err);
      }
    };
    fetchCategories();
  }, []);

  // Fetch products (replaces on page 1, appends on page > 1)
  useEffect(() => {
    let ignore = false;
    const fetchProducts = async () => {
      if (page === 1) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }
      setError(null);

      try {
        const skip = (page - 1) * limit;
        let url = '';

        if (debouncedSearch.trim()) {
          url = `https://dummyjson.com/products/search?q=${encodeURIComponent(
            debouncedSearch.trim()
          )}&limit=${limit}&skip=${skip}`;
        } else if (selectedCategory) {
          url = `https://dummyjson.com/products/category/${encodeURIComponent(
            selectedCategory
          )}?limit=${limit}&skip=${skip}`;
        } else {
          url = `https://dummyjson.com/products?limit=${limit}&skip=${skip}`;
        }

        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
        const data = await res.json();

        if (!ignore) {
          const incoming = data.products || [];
          setTotal(data.total || 0);

          setProducts((prev) => {
            if (page === 1) return incoming;
            const existingIds = new Set(prev.map((item) => item.id));
            const freshItems = incoming.filter((item) => !existingIds.has(item.id));
            return [...prev, ...freshItems];
          });
        }
      } catch (err) {
        if (!ignore) {
          setError('Failed to load products. Please check your connection.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    };

    fetchProducts();

    return () => {
      ignore = true;
    };
  }, [page, debouncedSearch, selectedCategory]);

  const hasMore = products.length < total;

  // IntersectionObserver to trigger next page load when scrolling into view
  useEffect(() => {
    if (!observerTarget.current || !hasMore || loading || loadingMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading && !loadingMore) {
          setPage((prev) => prev + 1);
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(observerTarget.current);

    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore]);

  // Handle category change
  const handleCategoryChange = (cat) => {
    setSelectedCategory(cat);
    setSearchQuery('');
    setPage(1);
  };

  // Sort products client-side for immediate responsive feedback
  const sortedProducts = useMemo(() => {
    const items = [...products];
    if (sortBy === 'price-low') {
      return items.sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-high') {
      return items.sort((a, b) => b.price - a.price);
    }
    if (sortBy === 'rating-high') {
      return items.sort((a, b) => b.rating - a.rating);
    }
    if (sortBy === 'rating-low') {
      return items.sort((a, b) => a.rating - b.rating);
    }
    return items;
  }, [products, sortBy]);

  return (
    <div className="app-container">
      <Navbar
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onOpenCart={() => setIsCartOpen(true)}
      />

      <main className="main-content">
        {/* Controls Toolbar: Categories and Sorting */}
        <section className="toolbar">
          <div className="filter-group">
            <label htmlFor="category-select">Category:</label>
            <select
              id="category-select"
              value={selectedCategory}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat.charAt(0).toUpperCase() + cat.slice(1).replace('-', ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="sort-select">Sort by:</label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="default">Default</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
              <option value="rating-high">Rating: High to Low</option>
              <option value="rating-low">Rating: Low to High</option>
            </select>
          </div>

          <div className="status-indicator">
            <span>
              Showing {sortedProducts.length} of {total} items
            </span>
          </div>
        </section>

        {/* Product Grid / Loading / Error states */}
        {loading && page === 1 ? (
          <div className="state-box">
            <div className="spinner"></div>
            <p>Loading products...</p>
          </div>
        ) : error && products.length === 0 ? (
          <div className="state-box error-box">
            <p>{error}</p>
            <button
              className="btn-retry"
              onClick={() => {
                setPage(1);
                setSearchQuery('');
                setSelectedCategory('');
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : sortedProducts.length === 0 ? (
          <div className="state-box">
            <p>No products found matching your search or filter.</p>
            <button
              className="btn-retry"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('');
              }}
            >
              Clear Search & Filter
            </button>
          </div>
        ) : (
          <>
            <div className="products-grid">
              {sortedProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onViewDetails={setSelectedProduct}
                />
              ))}
            </div>

            {/* Infinite Scroll Trigger Sentinel */}
            <div ref={observerTarget} className="infinite-scroll-trigger">
              {loadingMore && (
                <div className="loading-more">
                  <div className="spinner small"></div>
                  <span>Loading more products...</span>
                </div>
              )}
              {!hasMore && products.length > 0 && (
                <p className="end-message">✓ You've viewed all {total} products</p>
              )}
            </div>
          </>
        )}
      </main>

      {/* Product Details Modal Component */}
      <ProductDetails
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />

      {/* Cart Modal Component */}
      <CartModal isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <CartProvider>
      <ShopContent />
    </CartProvider>
  );
}
