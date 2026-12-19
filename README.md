# เก็บตก KepTok 

Prototype for the Case SDGs competition: a marketplace where bakeries and cafés sell their end-of-day surplus at a discount. Buyers reserve and pay online, then pick up at the shop.

## Run it
Static site with no build step. Open `index.html` directly, or run:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

Deploys straight to GitHub Pages (Settings → Pages → branch `main`, root).

## Structure
- `index.html`: landing page (problem, solution, evening flow, live demo)
- `admin.html`: shop back office (today's stock, KepTok listings, pickup queue with code check, end-of-day close, leftovers report)
- `css/style.css`, `css/admin.css`: styles
- `js/seed.js`: demo shops shared by both pages
- `js/app.js`: buyer flow (search, reserve, mock PromptPay, orders)
- `js/admin.js`: back office logic

Both pages share data through localStorage, so a booking made on `index.html` shows up in the admin queue, and an item listed in admin appears on the marketplace. Open them in two tabs to see it update live.

Shops in the demo are fictional. No real payments are made.
