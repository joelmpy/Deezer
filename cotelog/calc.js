/* Calculs purs (aucun accès au DOM) : utilisés par l'application et par les tests Node. */
(function (root) {
  "use strict";

  const STATUS = {
    pending: "En attente",
    won: "Gagné",
    lost: "Perdu",
    void: "Remboursé",
    halfwon: "½ gagné",
    halflost: "½ perdu",
    cashout: "Cash out",
  };

  const round2 = (n) => {
    const r = Math.round((Math.abs(n) + 1e-9) * 100) / 100;
    return r === 0 ? 0 : Math.sign(n) * r;
  };

  /** Lit « 1 234,56 », « 1.85 », « 12 € »… Renvoie NaN si ce n'est pas un nombre. */
  function parseNum(v) {
    if (typeof v === "number") return v;
    let s = String(v ?? "").replace(/[\s\u00a0\u202f€$£%]/g, "").replace(/\u2212/g, "-");
    if (s.includes(",") && s.includes(".")) {
      // Le dernier séparateur rencontré est le séparateur décimal.
      s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
    } else s = s.replace(",", ".");
    return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
  }

  /** Multiplicateur de la mise rendu par une sélection réglée. */
  function legFactor(status, odds) {
    switch (status) {
      case "won": return odds;
      case "lost": return 0;
      case "void": return 1;
      case "halfwon": return (1 + odds) / 2;
      case "halflost": return 0.5;
      default: return NaN;
    }
  }

  const product = (legs) => legs.reduce((p, l) => p * l.odds, 1);

  /** Statut d'un combiné déduit de ses sélections. */
  function comboStatus(legs) {
    if (legs.some((l) => l.status === "lost")) return "lost";
    if (legs.some((l) => l.status === "pending")) return "pending";
    if (legs.every((l) => l.status === "void")) return "void";
    return "won";
  }

  /** Cote réellement payée : tient compte des sélections remboursées ou à moitié gagnées. */
  function paidOdds(bet) {
    const legs = bet.legs || [];
    if (bet.status !== "won" || !legs.length || legs.every((l) => l.status === "won")) return bet.odds;
    const boost = bet.odds / product(legs); // cote boostée saisie à la main
    return legs.reduce((p, l) => p * legFactor(l.status === "pending" ? "won" : l.status, l.odds), 1) * boost;
  }

  /** Profit net ; 0 tant que le pari est en attente. Un freebet perdu ne coûte rien. */
  function profit(bet) {
    const { stake, status, freebet } = bet;
    if (status === "pending" || status === "void") return 0;
    if (status === "cashout") return round2((bet.cashout || 0) - (freebet ? 0 : stake));
    const gain = stake * legFactor(status, paidOdds(bet)) - stake;
    return round2(freebet ? Math.max(0, gain) : gain);
  }

  const settled = (b) => b.status !== "pending";
  /** Argent réellement engagé : ni freebet, ni pari remboursé. */
  const staked = (b) => (b.freebet || b.status === "void" ? 0 : b.stake);

  /** 1 = gagnant, -1 = perdant, 0 = neutre (exclu du taux de réussite). */
  function outcome(b) {
    if (b.status === "pending" || b.status === "void") return 0;
    if (b.status === "lost" || b.status === "halflost") return -1;
    const p = profit(b);
    return p > 0 ? 1 : p < 0 ? -1 : 0;
  }

  const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

  function summarize(bets) {
    const done = bets.filter(settled).sort(byDate);
    let total = 0, stake = 0, wins = 0, losses = 0, oddsSum = 0, oddsN = 0;
    let peak = 0, drawdown = 0, streak = 0, best = 0, worst = 0;
    for (const b of done) {
      const p = profit(b);
      total += p;
      stake += staked(b);
      peak = Math.max(peak, total);
      drawdown = Math.max(drawdown, peak - total);
      best = Math.max(best, p);
      worst = Math.min(worst, p);
      if (b.status !== "void") { oddsSum += b.odds; oddsN++; }
      const o = outcome(b);
      if (o > 0) { wins++; streak = streak > 0 ? streak + 1 : 1; }
      if (o < 0) { losses++; streak = streak < 0 ? streak - 1 : -1; }
    }
    const open = bets.filter((b) => !settled(b));
    return {
      count: done.length,
      pending: open.length,
      atRisk: round2(open.reduce((s, b) => s + staked(b), 0)),
      profit: round2(total),
      staked: round2(stake),
      roi: stake > 0 ? total / stake : null,
      wins, losses,
      hitRate: wins + losses ? wins / (wins + losses) : null,
      avgOdds: oddsN ? oddsSum / oddsN : null,
      avgStake: done.filter((b) => staked(b) > 0).length ? stake / done.filter((b) => staked(b) > 0).length : null,
      drawdown: round2(drawdown),
      streak, best, worst,
    };
  }

  /** Un point par jour : profit du jour et cumul. */
  function dailySeries(bets) {
    const days = new Map();
    for (const b of bets.filter(settled)) {
      const d = b.date.slice(0, 10);
      const e = days.get(d) || { day: d, profit: 0, count: 0 };
      e.profit += profit(b);
      e.count++;
      days.set(d, e);
    }
    let sum = 0;
    return [...days.values()].sort((a, b) => (a.day < b.day ? -1 : 1)).map((e) => {
      sum += e.profit;
      return { ...e, profit: round2(e.profit), total: round2(sum) };
    });
  }

  /** Mois consécutifs (les mois sans pari valent 0). */
  function monthlySeries(bets) {
    const done = bets.filter(settled);
    if (!done.length) return [];
    const groups = new Map();
    for (const b of done) {
      const k = b.date.slice(0, 7);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(b);
    }
    const keys = [...groups.keys()].sort();
    const out = [];
    let [y, m] = keys[0].split("-").map(Number);
    let sum = 0;
    for (;;) {
      const k = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`;
      const s = summarize(groups.get(k) || []);
      sum = round2(sum + s.profit);
      out.push({ month: k, profit: s.profit, count: s.count, staked: s.staked, total: sum });
      if (k >= keys[keys.length - 1]) return out;
      if (++m > 12) { m = 1; y++; }
    }
  }

  const ODDS_RANGES = [[1.5, "Moins de 1,50"], [1.8, "1,50 – 1,79"], [2.2, "1,80 – 2,19"], [3, "2,20 – 2,99"], [5, "3,00 – 4,99"], [Infinity, "5,00 et plus"]];
  const WEEKDAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
  const weekday = (day) => {
    const [y, m, d] = day.slice(0, 10).split("-").map(Number);
    return (new Date(y, m - 1, d).getDay() + 6) % 7;
  };
  const NONE = "Non renseigné";

  const DIMENSIONS = {
    sport: { label: "Sport", key: (b) => b.sport || NONE },
    competition: { label: "Compétition", key: (b) => b.competition || NONE },
    bookmaker: { label: "Bookmaker", key: (b) => b.bookmaker || NONE },
    market: { label: "Type de pari", key: (b) => (b.kind === "combo" ? "Combiné" : b.market || NONE) },
    tipster: { label: "Tipster", key: (b) => b.tipster || NONE },
    odds: { label: "Cote", key: (b) => ODDS_RANGES.find(([max]) => b.odds < max)[1], order: ODDS_RANGES.map((r) => r[1]) },
    weekday: { label: "Jour", key: (b) => WEEKDAYS[weekday(b.date)], order: WEEKDAYS },
    live: { label: "Live", key: (b) => (b.live ? "En direct" : "Avant-match") },
  };

  function breakdown(bets, dim) {
    const { key, order } = DIMENSIONS[dim];
    const groups = new Map();
    for (const b of bets.filter(settled)) {
      const k = key(b);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(b);
    }
    const rows = [...groups].map(([name, list]) => ({ name, ...summarize(list) }));
    return rows.sort(order ? (a, b) => order.indexOf(a.name) - order.indexOf(b.name) : (a, b) => b.profit - a.profit);
  }

  /** Solde d'une bankroll : capital + mouvements + profits − mises en jeu. */
  function balance(bankroll, bets) {
    const s = summarize(bets.filter((b) => b.bankrollId === bankroll.id));
    const moves = (bankroll.moves || []).reduce((t, m) => t + m.amount, 0);
    return { ...s, total: round2(bankroll.capital + moves + s.profit), available: round2(bankroll.capital + moves + s.profit - s.atRisk) };
  }

  /* ---------- CSV ---------- */

  const COLUMNS = [
    ["Date", (b) => b.date.replace("T", " ")],
    ["Type", (b) => (b.kind === "combo" ? "Combiné" : "Simple")],
    ["Sport", (b) => b.sport],
    ["Compétition", (b) => b.competition],
    ["Événement", (b) => (b.legs?.length ? b.legs.map((l) => l.event).join(" + ") : b.event)],
    ["Pari", (b) => (b.legs?.length ? b.legs.map((l) => l.selection).join(" + ") : b.selection)],
    ["Type de pari", (b) => b.market],
    ["Cote", (b) => fr(Math.round(paidOdds(b) * 10000) / 10000)],
    ["Mise", (b) => fr(b.stake)],
    ["Statut", (b) => STATUS[b.status]],
    ["Montant cash out", (b) => (b.status === "cashout" ? fr(b.cashout) : "")],
    ["Profit", (b) => fr(profit(b))],
    ["Bookmaker", (b) => b.bookmaker],
    ["Tipster", (b) => b.tipster],
    ["Freebet", (b) => (b.freebet ? "oui" : "")],
    ["Live", (b) => (b.live ? "oui" : "")],
    ["Note", (b) => b.note],
  ];
  const fr = (n) => String(n).replace(".", ",");
  const cell = (v) => {
    const s = String(v ?? "");
    return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const toCSV = (bets) =>
    [COLUMNS.map((c) => c[0]), ...[...bets].sort(byDate).map((b) => COLUMNS.map((c) => c[1](b)))]
      .map((r) => r.map(cell).join(";")).join("\r\n");

  function splitCSV(text) {
    text = text.replace(/^\ufeff/, "");
    const first = text.split(/\r?\n/, 1)[0];
    const sep = [";", "\t", ","].map((s) => [s, first.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = [];
    let row = [], cur = "", quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c !== '"') cur += c;
        else if (text[i + 1] === '"') { cur += '"'; i++; }
        else quoted = false;
      } else if (c === '"' && cur === "") quoted = true;
      else if (c === sep) { row.push(cur); cur = ""; }
      else if (c === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; }
      else if (c !== "\r") cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter((r) => r.some((v) => v.trim()));
  }

  const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const ALIASES = {
    date: ["date", "jour"],
    kind: ["type", "format"],
    sport: ["sport", "categorie", "category"],
    competition: ["competition", "ligue", "league", "championnat"],
    event: ["evenement", "event", "match", "rencontre"],
    selection: ["pari", "selection", "intitule", "intitule du pari", "label", "bet", "pick", "pronostic"],
    market: ["type de pari", "marche", "market", "bet type"],
    odds: ["cote", "odds", "odd"],
    stake: ["mise", "stake", "montant"],
    status: ["statut", "resultat", "etat", "status", "state", "result"],
    cashout: ["montant cash out", "cashout", "cash out"],
    bookmaker: ["bookmaker", "bookie", "operateur"],
    tipster: ["tipster", "pronostiqueur"],
    freebet: ["freebet", "pari gratuit"],
    live: ["live", "en direct"],
    note: ["note", "notes", "commentaire", "comment", "comments"],
  };
  const STATUS_WORDS = {
    pending: ["", "en attente", "en cours", "pending", "open", "p"],
    won: ["gagne", "gagnant", "won", "win", "w", "g"],
    lost: ["perdu", "perdant", "lost", "loss", "lose", "l"],
    void: ["rembourse", "annule", "void", "refunded", "refund", "push", "cancelled", "canceled", "v"],
    halfwon: ["½ gagne", "1/2 gagne", "demi gagne", "half won", "half win", "hw"],
    halflost: ["½ perdu", "1/2 perdu", "demi perdu", "half lost", "half loss", "hl"],
    cashout: ["cash out", "cashout", "c"],
  };
  const truthy = (v) => ["oui", "yes", "true", "1", "x", "vrai"].includes(norm(v));

  function parseDate(v) {
    const s = String(v ?? "").trim();
    let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ]+(\d{1,2})[:h](\d{2}))?/);
    let p = m && [m[1], m[2], m[3], m[4], m[5]];
    if (!p && (m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:[T ]+(\d{1,2})[:h](\d{2}))?/))) p = [m[3], m[2], m[1], m[4], m[5]];
    if (!p) return null;
    const [y, mo, d, h, mi] = p.map((x) => Number(x || 0));
    const t = new Date(y, mo - 1, d);
    if (t.getMonth() !== mo - 1 || t.getDate() !== d || h > 23 || mi > 59) return null;
    const z = (n) => String(n).padStart(2, "0");
    return `${y}-${z(mo)}-${z(d)}T${z(h)}:${z(mi)}`;
  }

  /** Renvoie { bets, errors:[{line, reason}] } ; lève une erreur si des colonnes manquent. */
  function fromCSV(text) {
    const [head, ...rows] = splitCSV(text);
    if (!head) throw new Error("Le fichier est vide.");
    const names = head.map(norm);
    const col = {};
    for (const [field, list] of Object.entries(ALIASES)) col[field] = names.findIndex((n) => list.includes(n));
    const missing = [["date", "Date"], ["odds", "Cote"], ["stake", "Mise"]].filter(([f]) => col[f] < 0).map((x) => x[1]);
    if (missing.length) throw new Error(`Colonnes introuvables : ${missing.join(", ")}.`);
    const bets = [], errors = [];
    rows.forEach((r, i) => {
      const get = (f) => (col[f] < 0 ? "" : (r[col[f]] ?? "").trim());
      const date = parseDate(get("date")), odds = parseNum(get("odds")), stake = parseNum(get("stake"));
      const status = Object.keys(STATUS_WORDS).find((k) => STATUS_WORDS[k].includes(norm(get("status"))));
      const cashout = parseNum(get("cashout"));
      const reason = !date ? "date illisible" : !(odds > 0) ? "cote invalide" : !(stake > 0) ? "mise invalide"
        : !status ? `statut inconnu « ${get("status")} »`
        : status === "cashout" && !(cashout >= 0) ? "montant du cash out manquant" : null;
      if (reason) return errors.push({ line: i + 2, reason });
      const combo = /^(combi|combo|multi|accu|parlay)/.test(norm(get("kind")));
      bets.push({
        kind: combo ? "combo" : "single", date, odds, stake, status, legs: [],
        ...(status === "cashout" ? { cashout } : {}),
        sport: get("sport"), competition: get("competition"), event: get("event"), selection: get("selection"), market: get("market"),
        bookmaker: get("bookmaker"), tipster: get("tipster"), freebet: truthy(get("freebet")), live: truthy(get("live")), note: get("note"),
      });
    });
    return { bets, errors };
  }

  /** Empreinte servant à ne pas réimporter deux fois le même pari. */
  const fingerprint = (b) => {
    const legs = b.legs?.length ? b.legs : [b];
    return [b.date, legs.map((l) => l.event).join(" + "), legs.map((l) => l.selection).join(" + "), b.stake, b.bookmaker].map(norm).join("|");
  };

  const api = { STATUS, DIMENSIONS, WEEKDAYS, round2, parseNum, comboStatus, product, paidOdds, profit, settled, staked, outcome, summarize, dailySeries, monthlySeries, breakdown, balance, weekday, toCSV, fromCSV, fingerprint };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Calc = api;
})(globalThis);
