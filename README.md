# เก็บตก KepTok 🥐

Prototype for the Case SDGs competition: a marketplace where bakeries and cafés sell their end-of-day surplus at a discount. Buyers reserve and pay online, then pick up at the shop.

## Run it
Static site with no build step. Open `index.html` directly, or run:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

Deploys straight to GitHub Pages (Settings → Pages → branch `main`, root).

## Structure
- `index.html`: page content (problem, how it works, demo, business model, competitors, SDGs, roadmap, sources)
- `css/style.css`: styles
- `js/app.js`: prototype logic (buyer reservations, mock PromptPay, shop back office, revenue calculator). Data is stored in localStorage.

Shops in the demo are fictional. No real payments are made.
