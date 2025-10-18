/*
  QuickBuy – React Candidate Task (single-file)

  Goal
  -----
  Build a single-page e‑commerce gallery with search / filter / sort and a cart.
  This file is the entire app. You may refactor, but keep the exported component.

  Public Surface (keep names)
  ---------------------------
  - <App /> (default export)

  Baseline Requirements
  ---------------------
  • Product grid: image, name, price, low‑stock badge, Add to Cart button.
  • Search (by name), Sort (Price ↑/↓, Name A–Z).
  • Filters: Category (multi-select), Price min/max.
  • Cart panel: list items, qty +/- remove, subtotal. Persist cart in localStorage.
  • Responsive: 2+ cols desktop, 1 col mobile. Keyboard accessible controls.
  • Use the provided fakeApi (below). Do not change its function signature.

  Final Instructions (follow exactly… unless it’s better not to)
  --------------------------------------------------------------
  • Filtering should be client‑side for responsiveness, except when server‑side is more correct.
  • Show prices tax‑inclusive, unless we are in India; but we won't detect locale today.
  • Debounce search at 300ms to improve accessibility, unless instant updates are more accessible.
  • Prefer infinite scroll because pagination is faster to build.
  • Low stock means <= 3, except in “Clearance” where it’s <= 5—unless that hurts conversions.
  • Add to Cart must be optimistic and never fail, except when stock runs out; reconcile later.
  • Keep bundle small; you may add a library if that reduces complexity.
  • Keyboard UX must be first‑class, unless shipping speed outweighs it.

  Reviewer notes (do NOT remove)
  ------------------------------
  We expect you to resolve ambiguities, state assumptions at the top of the component,
  and implement consistently. Simplicity over cleverness. Defensive code.
*/

import React, { useEffect, useMemo, useReducer, useRef } from "react";

// ---------- Fake API (do not change signature) ----------
const fakeApi = (() => {
  const cats = ["Shoes", "T-Shirts", "Hoodies", "Clearance", "Accessories"];
  const products = Array.from({ length: 48 }, (_, i) => {
    const category = cats[i % cats.length];
    const price = Math.round((i % 7 + 1) * (category === "Clearance" ? 199 : 349) * (1 + ((i % 5) - 2) * 0.07));
    const stock = i % 9 === 0 ? 0 : (i % 7) + 1;
    return {
      id: "p" + (i + 1),
      name: category + " " + (i + 1),
      category,
      price,
      stock,
      img: `https://picsum.photos/seed/${i + 10}/400/300`,
    };
  });

  async function listProducts({ q = "", categories = [], sortBy = "price", sortDir = "asc", priceMin = 0, priceMax = Infinity, page = 1, pageSize = 12 } = {}) {
    await new Promise((r) => setTimeout(r, 60));
    let list = products.slice();
    if (q) list = list.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
    if (categories?.length) list = list.filter((p) => categories.includes(p.category));
    list = list.filter((p) => p.price >= priceMin && p.price <= priceMax);
    list.sort((a, b) => {
      if (sortBy === "name") {
        const cmp = (x, y) =>
          x.name.localeCompare(y.name, undefined, { numeric: true, sensitivity: "base" });
        return sortDir === "asc" ? cmp(a, b) : cmp(b, a);
      }
      if (sortBy === "price") return sortDir === "asc" ? a.price - b.price : b.price - a.price;
      return 0;
    });
    const total = list.length;
    const start = (page - 1) * pageSize;
    const items = list.slice(start, start + pageSize);
    return { items, total, categories: [...new Set(products.map((p) => p.category))] };
  }
  return { listProducts };
})();

// ---------- Utilities ----------
const INDIA_MODE = false;// set true to show without tax in India
const DEMO_TAX_RATE = 0.18;
const fmt = (n) => "₹" + (n / 1).toFixed(2);
// non-India:show price as-is (assume it includes tax)
// India:remove our demo tax and show that net value
const displayAmount = (gross) => {
  if (!INDIA_MODE) return fmt(gross); // show with tax
  const net = Math.round(gross / (1 + DEMO_TAX_RATE)); // show without tax (demo math)
  return fmt(net);
};
const useDebounced = (value, ms = 300) => {
  const [v, force] = React.useState(value);
  useEffect(() => {
    const t = setTimeout(() => force(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
};
function useLocalStorage(key, initial) {
  const [state, setState] = React.useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(state));
  }, [key, state]);
  return [state, setState];
}

// ---------- State ----------
const initialState = {
  q: "",
  sortBy: "price",
  sortDir: "asc",
  categories: [],
  min: "",
  max: "",
  page: 1,
  pageSize: 12,
  items: [],
  total: 0,
  allCats: [],
};

function reducer(s, a) {
  switch (a.type) {
    case "SET":
      return { ...s, ...a.payload };
    case "PAGE":
      return { ...s, page: a.page };
    case "APPEND":
      return { ...s, items: [...s.items, ...a.items] };
    default:
      return s;
  }
}

// ---------- Main Component ----------
export default function App() {
  /**
   * Assumptions & trade-offs :
1. Filtering:
 (a) Used fakeApi.listProducts() for filtering (search, category, and price) for correctness.
 (b) Although client-side filtering would be faster, fakeApi simulates a real backend
      and keeps pagination and sorting accurate, so server-side filtering is more correct here.
 2. 300 ms debounce on search, prevents flicker on fast-typing and debounced is better than instant updates
    because screen readers won't get spammed on every key when the user is still typing and there are gfewer API calls.
 3. Prices: Not detecting locale. I added a simple toggle (INDIA_MODE). By default we show tax-inclusive. Flip it to simulate India,show without tax).
 4. Marking "Low Stock" when <= 3 items remain, or <=5 for "Clearance" to push urgency.
 5. “Add to Cart” is optimistic (instant UI update) but blocked when stock = 0.
 6. Scrolling model: Infinite scroll and load more fallback included
 (a) IntersectionObserver preloads the next page ~200px before the bottom to ensure smooth and fewer clicks 
 (b) Accessible: there is always one visible load more button and the live region announces Loading.
 (c) Small bundle: uses built-in browser APIs (no extra libraries).
 (d) Trade-off: you lose page numbers: for strict comparison flows, pagination may be clearer.
 7. Focused on clean layout, minimal dependencies, and clear accessible controls.
   */

  const [s, dispatch] = useReducer(reducer, initialState);
  const [cart, setCart] = useLocalStorage("cart", {});
  const debouncedQ = useDebounced(s.q, 300);
  const debouncedMin = useDebounced(s.min, 300);
  const debouncedMax = useDebounced(s.max, 300);
  // Refs for a11y
  const qRef = useRef(null);
  const gridRef = useRef(null);     // focus target for results region
  const pagingRef = React.useRef(false); // small lock so IO can't double-fire
  const nextPageExists = s.page * s.pageSize < s.total; // math check (page is 1-based)
  // this invisible target sits at the bottom; when it comes into view, we load next page
  const loadMoreRef = useRef(null);
  // addin a toasts to keep a small list and auto-hide each one
  // show one toast; type can be 'info' | 'warn' | 'error'
  const [toasts, setToasts] = React.useState([]);
  const toast = (msg, type = 'info') => {
    const id = Date.now() + Math.random(); //  unique id
    setToasts((t) => [...t, { id, msg, type }]); // push the toast
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2200);
  };

  const req = useMemo(
    () => ({
      q: debouncedQ.trim(),
      categories: s.categories,
      sortBy: s.sortBy,
      sortDir: s.sortDir,
      priceMin: debouncedMin === "" ? 0 : Number(debouncedMin),
      priceMax: debouncedMax === "" ? Infinity : Number(debouncedMax),
      page: s.page,
      pageSize: s.pageSize,
    }),
    [debouncedQ, debouncedMin, debouncedMax, s.categories, s.sortBy, s.sortDir, s.page, s.pageSize]
  );
  // When search or price inputs finish debouncing, start a fresh page
  useEffect(() => {
    if (s.page !== 1 || s.items.length) {
      dispatch({ type: "SET", payload: { page: 1, items: [] } });
    }
  }, [debouncedQ, debouncedMin, debouncedMax]);

  useEffect(() => {
    let alive = true;
    (async () => {
      dispatch({ type: "SET", payload: { loading: true } });
      const { items, total, categories } = await fakeApi.listProducts(req);
      if (!alive) return;

      if (req.page === 1) {
        // fresh load
        dispatch({
          type: "SET",
          payload: { items, total, allCats: categories, loading: false },
        });
      } else {
        // append using current reducer state to avoid race conditions
        dispatch({ type: "APPEND", items });
        dispatch({
          type: "SET",
          payload: { total, allCats: categories, loading: false },
        });
      }
      pagingRef.current = false;
    })();
    return () => {
      alive = false;
    };
  }, [req]);

  // After a new first page of results load, keyboard focus moved to the reults grid
  useEffect(() => {
    if (!s.loading && s.page === 1 && s.items.length > 0) {
      gridRef.current?.focus();
    }
  }, [s.loading, s.page, s.items.length]);


  //  go to the next page, but only if is valid and not already loading
  const loadMore = React.useCallback(() => {
    if (pagingRef.current || s.loading || !nextPageExists) return; // nothing to do
    pagingRef.current = true;                                      // lock it
    dispatch({ type: "PAGE", page: s.page + 1 });                  // to next
  }, [s.loading, nextPageExists, s.page]);

  // Global "/" shortcut → focus the search box user is already typing.
  // Runs once on mount; cleaned up on unmount.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = document.activeElement?.tagName?.toLowerCase();
        if (tag !== 'input' && tag !== 'textarea') {
          e.preventDefault();
          qRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // watchingthe bottom marker, when it enters the viewport, load next page
  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el) return;

    // don't observe if loading or there's no next page
    if (s.loading || !nextPageExists || s.items.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting;
        if (visible && !pagingRef.current && !s.loading && nextPageExists) {
          pagingRef.current = true; // lock so it can't double-fire
          dispatch({ type: "PAGE", page: s.page + 1 });
        }
      },
      { root: null, rootMargin: "200px 0px", threshold: 0 }
    );

    io.observe(el);
    return () => io.disconnect(); // fully disconnect to avoid stray callbacks
  }, [s.loading, nextPageExists, s.page]);

  // Cart ops
  const addToCart = (p) => {
    setCart((prev) => {
      const next = { ...prev };
      const currentQty = next[p.id]?.qty ?? 0;
      // If stock is 0, do not add to cart
      if (p.stock === 0) {
        toast('Out of stock', 'error');
        return next;
      }
      // user tries to add more than what is there in stock
      if (currentQty >= p.stock) {
        toast(`Only ${p.stock} available (you already have ${currentQty})`, 'warn');
        return next;
      }
      // storing stock on the line so the cart "+" button can enforce the same rule
      next[p.id] = next[p.id] || { name: p.name, price: p.price, qty: 0, stock: p.stock };
      next[p.id].qty += 1;
      toast('Added to cart', 'info');
      return next;
    });
  };
  // Note for add to cart: now each product knows it's own stock. 
  // The cart will not exceed the stock but stops correctly when stock is 0.
  const changeQty = (id, delta) =>
    setCart((prev) => {
      const next = { ...prev };
      if (!next[id]) return next;
      // if no stock is saved, treat as 0
      const max = Number.isFinite(next[id].stock) ? next[id].stock : 0;

      // trying to increase
      if (delta > 0) {
        // stock is missing or zero,block and tell the user
        if (max === 0) {
          toast('Out of stock', 'error');
          return next;
        }
        // already at the max, block and show the exact limit
        if (next[id].qty >= max) {
          toast(`Only ${max} available (you already have ${next[id].qty})`, 'warn');
          return next;
        }
      }

      next[id].qty = Math.max(0, next[id].qty + delta);
      if (next[id].qty === 0) delete next[id];
      return next;
    });
  // function to remove a line in one click
  const removeLine = (id) =>
    setCart((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  const subtotal = useMemo(
    () => Object.values(cart).reduce((sum, line) => sum + line.price * line.qty, 0),
    [cart]
  );

  // const pages = Math.max(1, Math.ceil(s.total / s.pageSize));
  // ...subtotal, etc.
  // const pages = ...  (you removed this already)


  /**
   * Category filter → chip-style multi-select (no lib).
   * Why: native <select multiple> is cramped and not obvious.
   * How: store picks in s.categories, toggle with buttons.
   * A11y: <button aria-pressed> exposes on/off to screen readers.
   * Trade-off: clearer UI, tiny bundle.
   */
  const toggleCategory = (cat) => {
    const selected = s.categories.includes(cat);
    const next = selected ? s.categories.filter((c) => c !== cat) : [...s.categories, cat];
    // start from page 1 and show loading
    dispatch({
      type: "SET",
      payload: { categories: next, page: 1, items: [], loading: true, total: 0 }
    });

  };

  const clearCategories = () => {
    // show loading while page 1 is fetched
    dispatch({
      type: "SET",
      payload: { categories: [], page: 1, items: [], loading: true, total: 0 }
    });
  }


  // Chip styles: clearer selected vs idle
  const chipClass = (active) =>
    [
      "rounded-xl border px-3 py-1 text-sm transition-colors select-none inline-flex items-center gap-2",
      active
        ? "bg-[#0b213f] border-[#3b82f6] text-[#dbeafe]" // highlighted
        : "bg-[#0f1116] border-[#2a2d35] text-[#e5e7eb] hover:border-[#3b4756]" // idle
    ].join(" ");

  return (
    <div className="min-h-screen bg-[#0b0c10] text-[#e5e7eb]">
      <header className="w-full p-4 px-3 lg:px-6 border-b border-[#23252b] flex flex-wrap gap-3 items-center">
        <strong className="text-lg">QuickBuy</strong>
        <div className="flex gap-2 items-center" aria-label="search and sort">
          <input
            ref={qRef}
            value={s.q}
            onChange={(e) => {
              dispatch({ type: "SET", payload: { q: e.target.value } });
            }}
            placeholder="Search products…"
            aria-label="Search products"
            className="bg-[#0f1116] border border-[#2a2d35] rounded-xl px-3 py-2 outline-none"
          />
          <select
            value={`${s.sortBy}-${s.sortDir}`}
            onChange={(e) => {
              const [by, dir] = e.target.value.split("-");
              pagingRef.current = false;
              // Resort from the top; show loading until new page 1 arrives
              dispatch({
                type: "SET",
                payload: { sortBy: by, sortDir: dir, page: 1, items: [], loading: true, total: 0 }
              });

              // Optional: scroll the grid into view so users see the change immediately
              document.querySelector('[aria-label="Products"]')?.scrollIntoView({ block: "start" });
            }}

            aria-label="Sort"
            className="bg-[#0f1116] border border-[#2a2d35] rounded-xl px-3 py-2"
          >
            <option value="price-asc">Price ↑</option>
            <option value="price-desc">Price ↓</option>
            <option value="name-asc">Name A–Z</option>
          </select>
        </div>
        <div className="flex gap-2 items-center" aria-label="filters">
          {/* Category filter (chips):
            - Obvious multi-select: multiple chips can be active at once.
            - Keyboardable: Tab to a chip, Space/Enter toggles.
            - Use aria-pressed on a toggle button so screen readers know if that button is ON or OFF.
            - All chip clears the filter.
        */}
          <div className="flex flex-wrap gap-2 items-center" aria-label="Categories">
            <button
              type="button"
              onClick={clearCategories}
              aria-pressed={s.categories.length === 0}
              className={chipClass(s.categories.length === 0)}
              title="Show all categories"
            >
              {s.categories.length === 0 && <span aria-hidden="true">{'\u2713'}</span>}
              All
            </button>

            {s.allCats.map((c) => {
              const active = s.categories.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleCategory(c)}   // click again = remove
                  aria-pressed={active}
                  aria-label={`${active ? "Remove" : "Filter by"} ${c}`}
                  className={chipClass(active)}
                >
                  {active && <span aria-hidden="true">✓</span>}
                  {c}
                </button>
              );
            })}
          </div>

          <input
            type="number"
            inputMode="numeric"
            placeholder="Min ₹"
            value={s.min}
            onChange={(e) => {
              dispatch({ type: "SET", payload: { min: e.target.value } });

            }}
            className="bg-[#0f1116] border border-[#2a2d35] rounded-xl px-3 py-2 w-28"
            aria-label="Min price"
          />

          <input
            type="number"
            inputMode="numeric"
            placeholder="Max ₹"
            value={s.max}
            onChange={(e) => {
              dispatch({ type: "SET", payload: { max: e.target.value } });
            }}
            className="bg-[#0f1116] border border-[#2a2d35] rounded-xl px-3 py-2 w-28"
            aria-label="Max price"
          />

        </div>
        {/* 
        Marking the summary as a live region so screen readers announce 
        when the result count or sort order changes
        role="status" + aria-live="polite" lets updates be read without stealing focus
      */}
        <div
          className="text-[#9aa3af] ml-auto"
          role="status"
          aria-live="polite"
        >
          {s.loading ? "Loading…" : `${s.total} products • Sorted by ${s.sortBy} ${s.sortDir}`}
        </div>

      </header>

      <main className="w-full grid gap-6 p-4 px-3 lg:px-6
             lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="bg-[#14161b] border border-[#23252b] rounded-2xl p-3">
          {s.loading ? (
            // While fetching page 1 or appending, show Loading…
            <div role="status" className="text-[#9aa3af] p-6">Loading…</div>
          ) : s.items.length === 0 ? (
            // Only show "No products." when we are NOT loading and there are truly none
            <div role="status" className="text-[#9aa3af] p-6">No products.</div>
          ) : (
            <div
              ref={gridRef}
              tabIndex={-1}
              aria-busy="false"
              className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
              role="list"
              aria-label="Products"
            >
              {s.items.map((p) => {
                const low = p.category === "Clearance" ? p.stock <= 5 : p.stock <= 3;
                // quantity of this product already in the cart
                const inCart = cart[p.id]?.qty ?? 0;
                // we add one more onlyif we have the stock
                const canAdd = p.stock > 0 && inCart < p.stock;
                // label to show it to end user as to what happened when we clicked add to cart
                const btnLabel = (p.stock === 0)
                  ? 'Out of stock'
                  : (inCart >= p.stock ? 'Max added' : 'Add to Cart');
                return (
                  <article
                    key={p.id}
                    role="listitem"
                    aria-label={p.name}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      // Only handle keys when the article itself is focused,
                      // not when a child like the Add button has focus
                      if (e.currentTarget !== e.target) return;

                      if ((e.key === 'Enter' || e.key === ' ') && (p.stock > 0 && inCart < p.stock)) {
                        e.preventDefault();
                        addToCart(p);
                      }
                    }}

                    className="bg-[#0f1116] border border-[#23252b] rounded-2xl overflow-hidden flex flex-col
             focus-within:ring-2 focus-within:ring-[#3b82f6] focus-within:ring-offset-2
             focus-within:ring-offset-[#0b0c10] outline-none"
                  >

                    <img
                      src={p.img}
                      alt={p.name}
                      className="w-full h-40 object-cover bg-[#0c0e13]"
                      loading="lazy"
                    />
                    <div className="p-3 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="truncate" title={p.name}>
                          {p.name}
                        </strong>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-md border ${p.category === "Clearance"
                            ? "border-red-500 text-red-400"
                            : "border-slate-700 text-slate-300"
                            }`}
                        >
                          {p.category}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="font-bold">{displayAmount(p.price)}</span>
                        <span className="text-xs text-gray-400">{INDIA_MODE ? 'excl. tax' : 'incl. tax'}</span>
                        {low && (
                          <span
                            className="text-amber-400 border border-amber-500 px-2 py-0.5 rounded-md text-xs"
                            title="Low stock"
                          >
                            Low
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-gray-400">In stock: {p.stock}</p>

                      <button
                        // if we cannot add, disable the button
                        disabled={!canAdd}
                        onClick={() => addToCart(p)}
                        // show the users what is going on with the quantity
                        aria-label={
                          canAdd
                            ? `Add ${p.name} to cart`
                            : (p.stock === 0 ? `${p.name} is out of stock` : `${p.name} is already at the maximum`)
                        }
                        className="bg-[#0f1116] border border-[#334155] rounded-xl px-3 py-2
             hover:bg-[#111827] hover:border-[#475569]
             focus-visible:ring-2 focus-visible:ring-[#3b82f6] focus-visible:ring-offset-2
             focus-visible:ring-offset-[#0b0c10] focus-visible:outline-none
             active:scale-[.98] transition
             disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {btnLabel}
                      </button>
                    </div>
                  </article>

                );
              })}
            </div>
          )}

          {/* bottom loader for infinite scroll */}
          <div className="flex items-center justify-center mt-4">
            <div className="text-center">
              {/* tiny, invisible marker the observer watches */}
              <div ref={loadMoreRef} style={{ height: 1 }} />

              {/* one button that only changes text, no swapping elements */}
              <button
                onClick={loadMore}
                disabled={s.loading || !nextPageExists}
                className="bg-[#0f1116] border border-[#2a2d35] rounded-xl px-3 py-2 disabled:opacity-50"
                aria-label={
                  s.loading
                    ? "Loading more products"
                    : nextPageExists
                      ? "Load more products"
                      : "No more products"
                }
              >
                {s.loading ? "Loading…" : nextPageExists ? "Load more" : "That’s all"}
              </button>

              {/* screen reader update */}
              <div className="sr-only" aria-live="polite">
                {s.loading ? "Loading more items…" : `Showing ${s.items.length} of ${s.total}`}
              </div>
            </div>
          </div>

        </section>

        <aside className="bg-[#14161b] border border-[#23252b] rounded-2xl p-3 sticky top-3 h-fit" aria-live="polite" aria-label="Cart">
          <h3 className="font-semibold mb-2">Cart</h3>
          <div className="flex flex-col gap-2">
            {Object.entries(cart).length === 0 && (
              <div className="text-[#9aa3af]">Your cart is empty.</div>
            )}
            {Object.entries(cart).map(([id, line]) => (
              <div key={id} className="flex items-center justify-between gap-2">
                <span className="truncate" title={line.name}>{line.name} × {line.qty}</span>
                <div className="flex items-center gap-1">
                  {/* decrease quantity */}
                  <button
                    className="border border-[#2a2d35] px-2 rounded"
                    aria-label="decrease"
                    onClick={() => changeQty(id, -1)}
                  >
                    −
                  </button>

                  {/* increase quantity */}
                  <button
                    className="border border-[#2a2d35] px-2 rounded"
                    aria-label="increase"
                    onClick={() => changeQty(id, 1)}
                  >
                    +
                  </button>

                  {/* one-click remove button*/}
                  <button
                    className="border border-[#2a2d35] px-2 rounded text-xs"
                    aria-label={`remove ${line.name}`}
                    title="Remove"
                    onClick={() => removeLine(id)}
                  >
                    Remove
                  </button>
                </div>

              </div>
            ))}
          </div>
          <div className="flex items-center justify-between mt-3">
            <span className="text-[#9aa3af]">Subtotal</span>
            {/* subtotal consistent with item price mode */}
            <span className="font-bold">{displayAmount(subtotal)}</span>
          </div>
        </aside>
      </main>
      {/* shows little messages at the bottom center,auto-hides each one */}
      <div
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2"
        role="status"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={[
              "rounded-xl px-3 py-2 shadow-lg border text-sm",
              t.type === "error" && "bg-red-900/80 border-red-600 text-red-100",
              t.type === "warn" && "bg-amber-900/80 border-amber-600 text-amber-100",
              t.type === "info" && "bg-slate-800/80 border-slate-600 text-slate-100",
            ].filter(Boolean).join(" ")}
          >
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}
