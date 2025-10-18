import React from "react";
import "@fortawesome/fontawesome-free/css/all.min.css";

export default function Navbar({ s, dispatch, cartCount }) {
    return (
        <nav className="fixed top-0 left-0 w-full z-50 shadow-md py-3 px-6 
bg-gradient-to-r from-[#0f172a] to-[#1e293b] text-white border-b border-gray-700 
backdrop-blur-md">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">        {/* ---- Brand ---- */}
                <div className="flex items-center gap-2">
                    <i className="fas fa-bag-shopping text-xl text-[#3b82f6]" />
                    <h1 className="text-xl font-bold tracking-wide select-none">QuickBuy</h1>
                </div>

                {/* ---- Filters ---- */}
                <div className="flex flex-wrap items-center gap-3">
                    {/* Search */}
                    <div className="relative">
                        <i className="fas fa-search absolute left-3 top-2.5 text-gray-400 text-sm"></i>
                        <input
                            value={s.q}
                            onChange={(e) =>
                                dispatch({ type: "SET", payload: { q: e.target.value, page: 1 } })
                            }
                            placeholder="Search products..."
                            className="pl-8 pr-3 py-2 rounded-md w-48 sm:w-64 bg-[#1e293b] border border-[#374151]
                         text-sm text-white focus:ring-2 focus:ring-[#3b82f6] outline-none"
                        />
                    </div>

                    {/* Sort */}
                    <select
                        value={`${s.sortBy}-${s.sortDir}`}
                        onChange={(e) => {
                            const [by, dir] = e.target.value.split("-");
                            dispatch({
                                type: "SET",
                                payload: { sortBy: by, sortDir: dir, page: 1 },
                            });
                        }}
                        className="px-3 py-2 rounded-md bg-[#1e293b] border border-[#374151] text-sm text-white"
                    >
                        <option value="price-asc">Price ↑</option>
                        <option value="price-desc">Price ↓</option>
                        <option value="name-asc">Name A–Z</option>
                    </select>

                    {/* Category */}
                    <select
                        value={s.categories[0] || ""}
                        onChange={(e) =>
                            dispatch({
                                type: "SET",
                                payload: {
                                    categories: e.target.value ? [e.target.value] : [],
                                    page: 1,
                                },
                            })
                        }
                        className="px-3 py-2 rounded-md bg-[#1e293b] border border-[#374151] text-sm text-white"
                    >
                        <option value="">All</option>
                        {s.allCats.map((c) => (
                            <option key={c} value={c}>
                                {c}
                            </option>
                        ))}
                    </select>

                    {/* Price Range */}
                    <input
                        type="number"
                        placeholder="Min ₹"
                        value={s.min}
                        onChange={(e) =>
                            dispatch({ type: "SET", payload: { min: e.target.value, page: 1 } })
                        }
                        className="w-24 px-3 py-2 rounded-md bg-[#1e293b] border border-[#374151] text-sm text-white"
                    />
                    <input
                        type="number"
                        placeholder="Max ₹"
                        value={s.max}
                        onChange={(e) =>
                            dispatch({ type: "SET", payload: { max: e.target.value, page: 1 } })
                        }
                        className="w-24 px-3 py-2 rounded-md bg-[#1e293b] border border-[#374151] text-sm text-white"
                    />
                </div>

                {/* ---- Cart Icon ---- */}
                <button
                    className="relative flex items-center justify-center w-10 h-10 rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] transition"
                    title="View cart"
                >
                    <i className="fas fa-shopping-cart text-white text-lg"></i>
                    {cartCount > 0 && (
                        <span className="absolute -top-1 -right-1 bg-red-500 text-xs font-semibold px-1.5 py-0.5 rounded-full">
                            {cartCount}
                        </span>
                    )}
                </button>
            </div>
        </nav>
    );
}
