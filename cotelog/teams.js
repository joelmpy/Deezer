/* Équipes, joueurs et propositions de paris. Le blason dessiné sert quand un logo manque ou ne se charge pas. */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const DATA = node ? require("./teams-data.js") : root.TEAMS_DATA;
  const PLAYERS = (node ? require("./players-data.js") : root.PLAYERS_DATA) || {};

  const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const TEAMS = {}, index = new Map();
  for (const [group, { sport, teams }] of Object.entries(DATA)) {
    TEAMS[group] = teams.map((t) => {
      const team = { name: t.n, code: t.c, pattern: t.p || "solid", colors: (t.k || "#0a5245,#fff").split(","), logo: t.l, sport };
      for (const n of [t.n, ...(t.a || [])]) if (!index.has(sport + norm(n))) index.set(sport + norm(n), team);
      return team;
    });
  }
  /** Joueurs [gardiens, défenseurs, milieux, attaquants], ou null si l'effectif est inconnu. */
  const squad = (name, sport) => (sport === "Football" && PLAYERS[find(name, sport)?.name]) || null;
  const PLAYER_BETS = {
    Football: [["Buteur", "marque", "Buteur"], ["Passeur", "fait une passe décisive", "Performance joueur"], ["Tir cadré", "cadre un tir", "Performance joueur"], ["Carton", "prend un carton", "Performance joueur"]],
    Basketball: [["Points", "points", "Performance joueur"], ["Rebonds", "rebonds", "Performance joueur"], ["Passes", "passes", "Performance joueur"]],
    Rugby: [["Essai", "marque un essai", "Performance joueur"]],
  };
  const find = (name, sport) => index.get(sport + norm(name)) || null;

  /** « Lyon - Nantes » -> ["Lyon", "Nantes"] ; null si ce n'est pas une affiche à deux. */
  function split(event) {
    const p = String(event || "").split(/\s+(?:[-–—]|vs?\.?)\s+/i).map((s) => s.trim());
    return p.length === 2 && p[0] && p[1] ? p : null;
  }

  /** Propositions de paris pour une affiche : { side: 0 | 1 | null, label, selection, market }. */
  function picks(a, b, sport) {
    const win = (t, side) => ({ side, label: t, selection: `${t} gagne`, market: "Vainqueur" });
    if (sport !== "Football") return { main: [win(a, 0), win(b, 1)], more: [] };
    const o = (selection, market) => ({ label: selection, selection, market });
    return {
      main: [{ ...win(a, 0), market: "Résultat (1N2)" }, { side: null, label: "Match nul", selection: "Match nul", market: "Résultat (1N2)" }, { ...win(b, 1), market: "Résultat (1N2)" }],
      more: [o(`${a} ou nul`, "Double chance"), o(`${b} ou nul`, "Double chance"), o("Les deux équipes marquent", "Les deux équipes marquent"), o("Plus de 2,5 buts", "Plus / moins"), o("Moins de 2,5 buts", "Plus / moins")],
    };
  }

  const NS = "http://www.w3.org/2000/svg";
  const s = (tag, attrs, ...kids) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.append(...kids);
    return el;
  };
  const SHIELD = "M4 5Q20 1 36 5V23Q36 37 20 45Q4 37 4 23Z";
  const light = (hex) => {
    const n = parseInt(hex.slice(1).replace(/^(.)(.)(.)$/, "$1$1$2$2$3$3"), 16);
    return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150;
  };
  let serial = 0;
  /** Blason SVG ; une équipe inconnue reçoit un blason neutre à ses initiales. */
  function crest(name, sport) {
    const t = find(name, sport) || { code: String(name || "?").split(/[\s-]+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 3).toUpperCase(), pattern: "solid", colors: ["#5d7f75", "#fff"] };
    const [a, b = "#fff", c = a] = t.colors, id = "crest" + ++serial;
    const r = (x, y, w, h, fill) => s("rect", { x, y, width: w, height: h, fill });
    const p = (d, fill) => s("path", { d, fill });
    const art = {
      solid: () => [], v2: () => [r(20, 0, 20, 48, b)], h2: () => [r(0, 24, 40, 24, b)],
      v3: () => [r(14, 0, 12, 48, b), r(26, 0, 14, 48, c)], h3: () => [r(0, 16, 40, 14, b), r(0, 30, 40, 18, c)],
      stripes: () => [r(10, 0, 5, 48, b), r(20, 0, 5, 48, b), r(30, 0, 5, 48, b)], hoop: () => [r(0, 9, 40, 6, b), r(0, 21, 40, 6, b), r(0, 33, 40, 6, b)],
      sash: () => [p("M0 0H12L40 32V48H30L0 12Z", b), ...(t.colors[2] ? [p("M12 0H17L40 26V32Z", c)] : [])],
      diag: () => [p("M40 0V48H0Z", b)], diag3: () => [p("M0 48L40 0H22L0 28Z", b), p("M40 0V48H0Z", c)],
      cross: () => [r(16, 0, 8, 48, b), r(0, 18, 40, 8, b)], plus: () => [r(17, 6, 6, 18, b), r(11, 12, 18, 6, b)], chevron: () => [p("M0 10L20 26L40 10V20L20 36L0 20Z", b)],
    }[t.pattern]();
    const plain = t.pattern === "solid", ink = plain ? b : "#fff", y = t.pattern === "plus" ? 35 : 27;
    return s("svg", { viewBox: "0 0 40 48", class: "crest", "aria-hidden": "true" },
      s("clipPath", { id }, s("path", { d: SHIELD })),
      s("g", { "clip-path": `url(#${id})` }, r(0, 0, 40, 48, a), ...art, s("path", { d: "M20 0H40V48H20Z", fill: "#000", opacity: 0.09 })),
      s("path", { d: SHIELD, fill: "none", stroke: light(a) ? "#0d2420" : "#fff", "stroke-width": 1.6, "stroke-opacity": light(a) ? 0.55 : 0.75 }),
      s("text", { x: 20, y, "text-anchor": "middle", "font-size": t.code.length > 3 ? 10 : 12, "font-weight": 800, fill: ink, stroke: plain ? "none" : "#0d1a17", "stroke-width": 3, "paint-order": "stroke", "stroke-linejoin": "round" }, t.code));
  }

  const api = { TEAMS, PLAYER_BETS, find, squad, split, picks, crest, norm };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Teams = api;
})(globalThis);
