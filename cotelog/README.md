# Cotelog

Suivi de paris sportifs : paris simples et combinés, bankrolls, ROI, répartitions, calendrier. Site statique sans dépendance ni build ; les données restent dans le `localStorage` du navigateur.

- `calc.js` : calculs et CSV, sans DOM
- `charts.js` : graphiques SVG
- `teams-data.js`, `logos/` : équipes et logos (saison 2026-27), sources TheSportsDB, football-logos.cc et flag-icons (MIT) ; les logos appartiennent à leurs clubs
- `players-data.js` : effectifs 2025-26, source [transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets) (CC0)
- `teams.js` : recherche d'équipes, propositions de paris, blasons de secours
- `app.js` : état, vues et formulaires
- `sw.js` : fonctionnement hors ligne

Lancer en local (depuis ce dossier) :

```bash
python3 -m http.server 8000
```

Tests :

```bash
node --test tests/*.test.js
```
