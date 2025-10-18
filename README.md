# QuickBuy (React) — Dipshikha
A small, single-page product gallery with search, filters, sort, infinite scroll, and a basic cart.
It uses the in-file fakeApi (no backend) and keeps the bundle tiny.

##  Features
- Product grid + low stock badge
- Search (300ms debounced)
- Sort: Price ↑/↓, Name A–Z
- Filters: Category chips, Price min/max (debounced)
- Cart: add/remove, qty +/–, subtotal, localStorage
- Infinite scroll + “Load more” fallback
- Keyboard/a11y: `/` focuses search, Enter/Space adds item
- Prices show tax-inclusive by default (INDIA_MODE toggles demo)

## Run locally
npm install
npm run dev   # or npm start
# Node 20+

## Decisions
- Use provided fakeApi for correct paging/sort/filter.
- Debounced text inputs; after debounce reset to page 1.
- Low stock ≤3 (≤5 for Clearance). Optimistic cart but blocks on out-of-stock.

## Notes
All logic in App.jsx (per brief). To demo India pricing, set INDIA_MODE=true.
EOF
Windows PowerShell:

powershell
Copy code
cd C:\path\to\project
@"
