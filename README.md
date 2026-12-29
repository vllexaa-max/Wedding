# Wedding seating

A 3D seating planner for Kika & Vlado's reception at Schloss Eckartsau.

- Festsaal (14.5 × 10 m) with the Roter Salon (6.8 × 10 m) on its right, drawn to scale; the Säulenhalle (about 24 × 10 m) can be added for the reception.
- Look around, move tables, the dance floor, the floral arch and the bar, and see how much floor is left around each table.
- The castle's own furniture as items to place: 80 × 120 cm tables (single, double, long rows), gold chairs, standing tables, wine tavern sets, the 5 × 4 m dance floor, lectern and screen, counted against the castle's stock.
- Add guests one by one or paste a whole list, then seat them by tapping chairs.
- Sit-together and keep-apart rules, automatic seating that keeps families at one table.
- A seating list with menu counts to copy for the venue and caterer.

## Run it

It is a static site with no build step. Serve the folder and open it:

```bash
python3 -m http.server 8000
```

Any static host works (GitHub Pages included). The plan is saved in the browser;
Settings has a backup to copy to another device. Published as a Claude artifact,
the plan is also saved to a shared copy that both of you edit.

## Files

- `index.html`, `css/app.css`: the page and its look
- `js/model.js`: tables, guests, rules, auto-seating
- `js/store.js`: saving and syncing
- `js/scene.js`: the 3D room (three.js)
- `js/main.js`: the editor
