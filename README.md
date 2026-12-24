# เก็บตก KepTok 

Website for the Case SDGs competition project KepTok. Selling, donating, booking and delivery happen in the LINE Official Account [@279smimb](https://line.me/R/ti/p/@279smimb) (code: [KA_OPPA_LineChatBot](https://github.com/3DevPro/KA_OPPA_LineChatBot)). This site introduces the project, its goals and how to use it, and shows the public dashboard and report.

## Run it
Static site with no build step. Open `index.html` directly, or run:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

Deploys straight to GitHub Pages (Settings → Pages → branch `main`, root).

## Structure
- `index.html`: project page (problem, pilot goals, how to use LINE, public dashboard and report, SDGs)
- `admin.html`: earlier web back office demo, no longer linked from the site because shops now work in LINE (today's stock, KepTok listings, pickup queue with code check, end-of-day close, leftovers report)
- `css/style.css`, `css/admin.css`: styles
- `js/seed.js`: demo shops for the back office and the public dashboard
- `js/app.js`: landing page mobile nav and icons
- `js/dashboard.js`: public dashboard. The "วันนี้บน LINE OA" strip is live from the bot's `/api/stats`; the indicators, chart, report and CSV are simulated and labelled
- `js/admin.js`: back office logic

The back office keeps its state in localStorage, so changes survive a reload.

Shops in the demo are fictional. No real payments are made.
