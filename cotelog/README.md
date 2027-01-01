# Cotelog

Suivi de paris sportifs : paris simples et combinés, bankrolls, ROI, répartitions, calendrier. Site statique sans dépendance ni build ; les données restent dans le `localStorage` du navigateur.

- `calc.js` : calculs et CSV, sans DOM
- `charts.js` : graphiques SVG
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
