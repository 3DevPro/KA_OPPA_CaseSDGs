# เก็บตก KepTok 

Prototype for the Case SDGs competition: a marketplace where bakeries and cafés sell their end-of-day surplus at a discount. Buyers reserve and pay online, then pick up at the shop.

## Run it
Static site with no build step. Open `index.html` directly, or run:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

Deploys straight to GitHub Pages (Settings → Pages → branch `main`, root).

## Structure
- `index.html`: landing page (problem, solution, evening flow, public dashboard, SDGs)
- `admin.html`: shop back office (today's stock, KepTok listings, pickup queue with code check, end-of-day close, leftovers report)
- `css/style.css`, `css/admin.css`: styles
- `js/seed.js`: demo shops for the back office and the public dashboard
- `js/app.js`: landing page mobile nav and icons
- `js/dashboard.js`: public dashboard (today's sales, daily chart, 30-day report) from simulated data
- `js/admin.js`: back office logic

The back office keeps its state in localStorage, so changes survive a reload.

Shops in the demo are fictional. No real payments are made.
