(function () {
  "use strict";
  const C = globalThis.Calc, { line, columns, hideTip } = globalThis.Charts, T = globalThis.Teams;
  const KEY = "cotelog.v1";
  const SPORTS = ["Football", "Tennis", "Basketball", "Rugby", "Handball", "Volley-ball", "Hockey sur glace", "Football américain", "Baseball", "MMA", "Boxe", "Cyclisme", "Formule 1", "Golf", "Hippisme", "E-sport", "Autre"];
  const MARKETS = ["Résultat (1N2)", "Vainqueur", "Double chance", "Plus / moins", "Handicap", "Les deux équipes marquent", "Buteur", "Score exact", "Mi-temps", "Longue durée", "Performance joueur"];
  const CURRENCIES = { EUR: "Euro", CHF: "Franc suisse", CAD: "Dollar canadien", USD: "Dollar américain", GBP: "Livre sterling", XAF: "Franc CFA (XAF)", XOF: "Franc CFA (XOF)", MAD: "Dirham marocain", TND: "Dinar tunisien" };
  const PERIODS = { all: "Depuis le début", 7: "7 derniers jours", 30: "30 derniers jours", 90: "90 derniers jours", month: "Ce mois-ci", year: "Cette année", custom: "Dates au choix" };

  /* ---------- DOM ---------- */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "value" || k === "checked" || k === "disabled") el[k] = v;
      else if (k === "style") el.style.cssText = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    el.append(...kids.flat(3).filter((k) => k != null && k !== false));
    return el;
  }
  const $ = (id) => document.getElementById(id);
  const ICONS = {
    home: "M4 19V11M10 19V5M16 19v-6M21 19H3",
    bets: "M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4zM14 6v12",
    stats: "M12 3a9 9 0 1 0 9 9h-9zM16 3.5A9 9 0 0 1 20.5 8H16z",
    cal: "M4 6h16v14H4zM4 10.5h16M8 3v4M16 3v4",
    wallet: "M4 7h15v12H4zM4 7l11-3v3M15 13h4",
    plus: "M12 5v14M5 12h14", close: "M6 6l12 12M18 6L6 18", left: "M15 5l-7 7 7 7", right: "M9 5l7 7-7 7",
  };
  function icon(name) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS(s.namespaceURI, "path");
    s.setAttribute("class", "i"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    p.setAttribute("d", ICONS[name]); s.append(p);
    return s;
  }

  /* Une pastille par sport : [fond, trait, tracés] */
  const CIRCLE = "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18";
  const BALLS = {
    Football: ["#1c9c62", "#fff", CIRCLE + "M12 8.2l3.7 2.7l-1.4 4.3h-4.6l-1.4-4.3zM12 8.2V3M15.7 10.9l4.8-1.7M14.3 15.2l3 4M9.7 15.2l-3 4M8.3 10.9l-4.8-1.7"],
    Tennis: ["#d4f23f", "#0d2420", CIRCLE + "M5.8 5.5c3.6 3.6 3.6 9.4 0 13M18.2 5.5c-3.6 3.6-3.6 9.4 0 13"],
    Basketball: ["#f58634", "#2b1204", CIRCLE + "M3 12h18M12 3v18M5.8 5.5c3.6 3.6 3.6 9.4 0 13M18.2 5.5c-3.6 3.6-3.6 9.4 0 13"],
    Rugby: ["#9c5a33", "#fff", "M4 20c-2-8 4-18 16-16c2 8-4 18-16 16zM9 15l6-6M10 11.5l2.5 2.5M12.5 9l2.5 2.5"],
    "Football américain": ["#7b3f20", "#fff", "M4 20c-2-8 4-18 16-16c2 8-4 18-16 16zM9 15l6-6M10 11.5l2.5 2.5M12.5 9l2.5 2.5"],
    Handball: ["#e0529c", "#fff", CIRCLE + "M3.5 9.5c6 0 10 4 11 11M9 3.5c0 6 4 10 12 10"],
    "Volley-ball": ["#ffd23f", "#2b2104", CIRCLE + "M12 12V3M12 12l7.8 4.5M12 12l-7.8 4.5M8 4c-2 5-1 9 0 10.3M20.8 10.5c-4-3.6-7-4.5-8.8-4.5M8 20c5 .5 9-2 9.9-4.6"],
    Multisport: ["#6c5ce0", "#fff", "M12 4l8 4.5l-8 4.5l-8-4.5zM4 12.5l8 4.5l8-4.5M4 16.5l8 4.5l8-4.5"],
  };
  const OTHER = ["#1f86c2", "#fff", "M7 4h10v5a5 5 0 0 1-10 0zM7 5H4c0 4 1.5 5 3.5 5M17 5h3c0 4-1.5 5-3.5 5M12 14v4M8.5 20h7"];
  function ball(sport) {
    const [c, i, d] = BALLS[sport] || OTHER, s = icon("plus");
    s.firstChild.setAttribute("d", d);
    s.removeAttribute("class");
    return h("span", { class: "ball", "aria-hidden": "true", style: `--c:${c};--i:${i}` }, s);
  }

  const logoKey = (name, sport) => { const t = T.find(name, sport); return `${sport}|${T.norm(t ? t.name : name)}`; };
  function crest(name, sport) {
    const own = state.logos[logoKey(name, sport)];
    if (own) return h("img", { class: "crest", src: own, alt: "" });
    const file = T.find(name, sport)?.logo, drawn = () => T.crest(name, sport);
    if (!file) return drawn();
    const img = h("img", { class: "crest", src: globalThis.LOGO_FILES?.[file] || `./logos/${file}`, alt: "", loading: "lazy" });
    img.addEventListener("error", () => img.replaceWith(drawn()), { once: true });
    return img;
  }
  /** Blasons des deux équipes si l'une est connue, sinon pastille du sport. */
  function emblem(b) {
    const pair = T.split(b.event);
    return pair && pair.some((n) => T.find(n, b.sport) || state.logos[logoKey(n, b.sport)])
      ? h("span", { class: "duo", "aria-hidden": "true" }, pair.map((n) => crest(n, b.sport))) : ball(b.sport);
  }

  /* ---------- État ---------- */
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const blank = () => ({ version: 1, currency: "EUR", bankrolls: [], bets: [], logos: {} });
  const str = (v) => (typeof v === "string" ? v : "");
  const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
  const DATE = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/;

  /** Ne garde que des données exploitables (sauvegarde restaurée, stockage altéré). */
  function clean(raw) {
    if (!raw || !Array.isArray(raw.bankrolls) || !Array.isArray(raw.bets)) throw new Error("Ce fichier n'est pas une sauvegarde Cotelog.");
    const bankrolls = raw.bankrolls.filter((b) => b && b.id).map((b) => ({
      id: String(b.id), name: str(b.name) || "Bankroll", capital: num(b.capital), demo: !!b.demo,
      moves: (Array.isArray(b.moves) ? b.moves : []).filter((m) => m && Number.isFinite(m.amount)).map((m) => ({ id: str(m.id) || uid(), date: str(m.date).slice(0, 10), amount: m.amount })),
    }));
    const ids = new Set(bankrolls.map((b) => b.id));
    const texts = (o, keys) => Object.fromEntries(keys.map((k) => [k, str(o[k])]));
    const status = (s) => (C.STATUS[s] ? s : "pending");
    const bets = raw.bets.filter((b) => b && ids.has(b.bankrollId) && DATE.test(b.date) && b.odds > 0 && b.stake > 0).map((b) => ({
      id: str(b.id) || uid(), bankrollId: b.bankrollId, kind: b.kind === "combo" ? "combo" : "single", date: b.date,
      odds: Number(b.odds), stake: Number(b.stake), status: status(b.status), cashout: num(b.cashout),
      freebet: !!b.freebet, live: !!b.live,
      ...texts(b, ["sport", "competition", "event", "selection", "market", "bookmaker", "tipster", "note"]),
      legs: (Array.isArray(b.legs) ? b.legs : []).filter((l) => l && l.odds > 0).map((l) => ({ ...texts(l, ["sport", "competition", "event", "selection"]), odds: Number(l.odds), status: status(l.status) })),
    }));
    const logos = Object.fromEntries(Object.entries(raw.logos || {}).filter(([, v]) => /^data:image\/(png|webp);base64,[\w+/=]+$/.test(v)));
    return { version: 1, logos, currency: CURRENCIES[raw.currency] ? raw.currency : "EUR", bankrolls, bets };
  }

  let state = blank(), corrupted = false;
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      state = raw ? clean(JSON.parse(raw)) : blank();
    } catch {
      corrupted = true; // on garde une copie brute plutôt que de l'écraser
      try { localStorage.setItem(KEY + ".illisible", localStorage.getItem(KEY)); } catch { /* stockage indisponible */ }
      state = blank();
    }
  }
  /** Applique un changement, l'enregistre et redessine. */
  function commit(change, message, undoable) {
    const before = JSON.stringify(state);
    change(state);
    let saved = true;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { saved = false; }
    render();
    if (!saved) toast("Enregistrement impossible : stockage du navigateur plein ou bloqué. Exporte une sauvegarde.");
    else if (message) toast(message, undoable && (() => commit((s) => Object.assign(s, JSON.parse(before)), "Annulé")));
  }

  /* ---------- Formats ---------- */
  const nf = (o) => new Intl.NumberFormat("fr-FR", o);
  const money = (n) => nf({ style: "currency", currency: state.currency }).format(n);
  const signed = (n) => nf({ style: "currency", currency: state.currency, signDisplay: "exceptZero" }).format(n);
  const short = (n) => nf({ signDisplay: "exceptZero", maximumFractionDigits: Math.abs(n) < 10 ? 1 : 0 }).format(n);
  const axis = (n) => (Math.abs(n) >= 10000 ? nf({ notation: "compact" }) : nf({ maximumFractionDigits: 2 })).format(n);
  const pct = (n, sign) => (n == null ? "–" : nf({ style: "percent", maximumFractionDigits: 1, signDisplay: sign ? "exceptZero" : "auto" }).format(n));
  const odd = (n) => (n == null ? "–" : nf({ minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n));
  const plural = (n, w) => `${n} ${w}${n > 1 ? "s" : ""}`;
  const tone = (n) => (n > 0 ? "pos" : n < 0 ? "neg" : "");
  const local = (day) => { const [y, m, d = 1] = day.slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
  const fdate = (day, o = { day: "numeric", month: "short", year: "numeric" }) => local(day).toLocaleDateString("fr-FR", o);
  const z = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  const today = () => iso(new Date());
  const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };
  const nowStamp = () => { const d = new Date(); return `${iso(d)}T${z(d.getHours())}:${z(d.getMinutes())}`; };

  const titleOf = (b) => b.event || b.selection || (b.kind === "combo" ? (b.legs.length ? `Combiné, ${plural(b.legs.length, "sélection")}` : "Combiné") : "Pari sans titre");

  /* ---------- Filtres ---------- */
  const filters = { period: "all", from: "", to: "", bankrollId: "", sport: "", bookmaker: "" };
  const view = { status: "all", search: "", limit: 50, dim: "sport", month: today().slice(0, 7), day: null };

  function bounds() {
    const p = filters.period;
    if (p === "custom") return [filters.from, filters.to];
    if (p === "month") return [today().slice(0, 7) + "-01", ""];
    if (p === "year") return [today().slice(0, 4) + "-01-01", ""];
    return p === "all" ? ["", ""] : [daysAgo(Number(p) - 1), ""];
  }
  function filtered(ignorePeriod) {
    const [from, to] = ignorePeriod ? ["", ""] : bounds();
    return state.bets.filter((b) => {
      const d = b.date.slice(0, 10);
      return (!from || d >= from) && (!to || d <= to) && ["bankrollId", "sport", "bookmaker"].every((k) => !filters[k] || b[k] === filters[k]);
    });
  }
  const values = (key) => [...new Set(state.bets.map((b) => b[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));

  function select(label, entries, value, onchange, attrs = {}) {
    return h("select", { "aria-label": label, ...attrs, onchange: (e) => onchange(e.target.value) },
      entries.map(([v, t]) => h("option", { value: v, selected: String(v) === String(value) }, t)));
  }
  function filterBar(noPeriod) {
    const set = (k) => (v) => { filters[k] = v; view.limit = 50; render(); };
    const many = (k, label, all, entries) => entries.length > 1 || filters[k]
      ? select(label, [["", all], ...entries], filters[k], set(k), { class: filters[k] ? "on" : null }) : null;
    return h("div", { class: "filters", role: "group", "aria-label": "Filtres" },
      noPeriod ? null : select("Période", ["all", "7", "30", "90", "month", "year", "custom"].map((k) => [k, PERIODS[k]]), filters.period, set("period"), { class: filters.period !== "all" ? "on" : null }),
      !noPeriod && filters.period === "custom" ? [
        h("input", { type: "date", "aria-label": "Du", value: filters.from, onchange: (e) => set("from")(e.target.value) }),
        h("input", { type: "date", "aria-label": "Au", value: filters.to, onchange: (e) => set("to")(e.target.value) }),
      ] : null,
      many("bankrollId", "Bankroll", "Toutes les bankrolls", state.bankrolls.map((b) => [b.id, b.name])),
      many("sport", "Sport", "Tous les sports", values("sport").map((v) => [v, v])),
      many("bookmaker", "Bookmaker", "Tous les bookmakers", values("bookmaker").map((v) => [v, v])),
    );
  }

  /* ---------- Vues ---------- */
  const seg = (label, entries, value, pick) => h("div", { class: "seg", role: "group", "aria-label": label },
    entries.map(([v, t]) => h("button", { type: "button", "aria-pressed": String(v === value), onclick: () => pick(v) }, t)));
  const empty = (title, text, ...actions) => h("div", { class: "card empty" }, h("h2", {}, title), h("p", { class: "muted" }, text), h("div", { class: "acts" }, actions));
  const addButton = () => h("button", { class: "btn main", onclick: () => betForm() }, icon("plus"), "Ajouter un pari");

  function dashboard() {
    const bets = filtered(), s = C.summarize(bets), days = C.dailySeries(bets), months = C.monthlySeries(bets).slice(-24);
    const banks = state.bankrolls.filter((b) => !filters.bankrollId || b.id === filters.bankrollId);
    const bal = banks.reduce((t, b) => t + C.balance(b, state.bets).total, 0);
    const mname = (m, o) => fdate(m + "-01", o);
    const pending = bets.filter((b) => !C.settled(b)).sort((a, b) => (a.date < b.date ? -1 : 1));
    const line1 = (k, v, cls) => h("div", {}, h("dt", {}, k), h("dd", { class: "num " + (cls || "") }, v));
    const tile = (k, v, note, cls) => h("div", {}, h("dt", {}, k), h("dd", { class: cls }, v), h("dd", {}, note));
    return [
      h("div", { class: "head" }, h("h1", {}, "Tableau de bord")),
      filterBar(),
      !state.bets.length ? empty("Aucun pari enregistré", "Ajoute ton premier pari : les statistiques apparaîtront ici.", addButton()) :
      !bets.length ? empty("Aucun pari ne correspond", "Élargis la période ou retire un filtre.") : [
        h("section", { class: "card hero pitch" },
          h("div", {},
            h("p", { class: "muted" }, "Profit net"),
            h("p", { class: "big " + tone(s.profit) }, signed(s.profit)),
            h("p", { class: "muted" }, `${plural(s.count, "pari")} réglé${s.count > 1 ? "s" : ""}, ${money(s.staked)} misés`),
            h("dl", {},
              line1("Solde actuel", money(bal)),
              line1("Mises en jeu", money(s.atRisk)),
              line1("Plus forte baisse", s.drawdown ? signed(-s.drawdown) : money(0)),
              line1("Série en cours", s.streak ? `${Math.abs(s.streak)} ${s.streak > 0 ? "gagné" : "perdu"}${Math.abs(s.streak) > 1 ? "s" : ""}` : "–"))),
          h("div", {}, h("h2", {}, "Profit cumulé"),
            days.length ? line(days, { fmt: signed, axis, date: (d) => fdate(d), label: `Profit cumulé, du ${fdate(days[0].day)} au ${fdate(days.at(-1).day)} : ${signed(s.profit)}` })
              : h("p", { class: "muted" }, "La courbe démarre dès qu'un pari est réglé."))),
        h("dl", { class: "tiles" },
          tile("ROI", pct(s.roi, true), "profit / mises"),
          tile("Réussite", pct(s.hitRate), `${s.wins} gagnés, ${s.losses} perdus`),
          tile("Cote moyenne", odd(s.avgOdds), "paris réglés"),
          tile("Mise moyenne", s.avgStake == null ? "–" : money(s.avgStake), "hors freebets")),
        h("div", { class: "two" },
          h("section", { class: "card" }, h("div", { class: "head" }, h("h2", {}, "Profit par mois")),
            months.length ? [
              columns(months.map((m) => ({ name: mname(m.month, { month: "long", year: "numeric" }), short: mname(m.month, { month: "short" }), value: m.profit, note: plural(m.count, "pari") })), { fmt: signed, axis, label: "Profit par mois" }),
              h("details", {}, h("summary", {}, "Voir les chiffres"), h("div", { class: "scroll" }, h("table", {},
                h("thead", {}, h("tr", {}, ["Mois", "Paris", "Misé", "Profit", "Cumul"].map((t) => h("th", { scope: "col" }, t)))),
                h("tbody", {}, [...months].reverse().map((m) => h("tr", {}, h("td", {}, mname(m.month, { month: "short", year: "numeric" })), h("td", {}, m.count), h("td", {}, money(m.staked)), h("td", { class: tone(m.profit) }, signed(m.profit)), h("td", {}, signed(m.total)))))))),
            ] : h("p", { class: "muted" }, "Aucun pari réglé sur cette période.")),
          h("section", {}, h("div", { class: "head" }, h("h2", {}, pending.length ? `À régler (${pending.length})` : "À régler"), h("a", { class: "btn", href: "#paris" }, "Tous les paris")),
            h("div", { class: "tickets", style: "margin-top:8px" }, pending.length ? pending.slice(0, 3).map(ticket) : h("p", { class: "card muted" }, "Aucun pari en attente."))),
        ),
      ],
    ];
  }

  function settle(b, status) {
    commit((s) => {
      const t = s.bets.find((x) => x.id === b.id);
      t.status = status;
      if (status === "won") t.legs.forEach((l) => { if (l.status === "pending") l.status = "won"; });
      if (status === "void") t.legs.forEach((l) => { l.status = "void"; });
    }, `Pari réglé : ${C.STATUS[status].toLowerCase()}`, true);
  }

  function ticket(b) {
    const p = C.profit(b), open = !C.settled(b);
    const sub = [b.event && b.selection, b.sport, b.competition, b.bookmaker, b.tipster && `par ${b.tipster}`, b.live && "live", b.freebet && "freebet"].filter(Boolean).join(" · ");
    return h("article", { class: "ticket" },
      h("button", { class: "body", type: "button", onclick: () => betForm(b) },
        emblem(b),
        h("div", { class: "txt" }, h("span", { class: "sr" }, "Modifier : "),
        h("div", { class: "title" }, titleOf(b)),
        sub && h("div", { class: "sub" }, sub),
        b.legs.length ? h("ol", {}, b.legs.map((l) => h("li", {}, h("span", { class: "tag " + l.status }, h("span", { class: "sr" }, C.STATUS[l.status])), h("span", {}, [l.event, l.selection].filter(Boolean).join(" : ") || "Sélection"), h("span", { class: "num muted" }, odd(l.odds)))) ) : null)),
      h("div", { class: "stub" },
        h("span", { class: "tag " + b.status }, C.STATUS[b.status]),
        h("strong", { class: "num " + (open ? "" : tone(p)) }, open ? money(b.stake) : signed(p)),
        h("span", { class: "small muted num" }, open ? `cote ${odd(b.odds)}` : `${money(b.stake)} à ${odd(b.odds)}`)),
      open && h("div", { class: "settle" },
        h("button", { class: "btn", onclick: () => settle(b, "won") }, "Gagné"),
        h("button", { class: "btn", onclick: () => settle(b, "lost") }, "Perdu"),
        h("button", { class: "btn", onclick: () => settle(b, "void") }, "Remboursé"),
        h("button", { class: "btn", onclick: () => betForm(b) }, "Autre…")),
    );
  }

  function ticketsByDay(bets) {
    const out = [];
    let day = null, box;
    for (const b of bets) {
      const d = b.date.slice(0, 10);
      if (d !== day) {
        day = d;
        const p = C.summarize(bets.filter((x) => x.date.slice(0, 10) === d));
        out.push(h("h2", { class: "day" }, h("span", {}, fdate(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" })), p.count ? h("span", { class: "num " + tone(p.profit) }, signed(p.profit)) : null));
        out.push((box = h("div", { class: "tickets" })));
      }
      box.append(ticket(b));
    }
    return out;
  }

  function betsView() {
    const list = h("div", {});
    const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const draw = () => {
      const q = fold(view.search.trim());
      const bets = filtered().filter((b) => {
        const o = C.outcome(b);
        if (view.status === "pending" && C.settled(b)) return false;
        if (view.status === "won" && o <= 0) return false;
        if (view.status === "lost" && o >= 0) return false;
        return !q || fold([b.event, b.selection, b.sport, b.competition, b.market, b.bookmaker, b.tipster, b.note, ...b.legs.flatMap((l) => [l.event, l.selection, l.competition])].join(" ")).includes(q);
      }).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
      list.replaceChildren(...(bets.length ? [
        h("p", { class: "muted small", role: "status" }, plural(bets.length, "pari")),
        ...ticketsByDay(bets.slice(0, view.limit)),
        ...(bets.length > view.limit ? [h("button", { class: "btn", style: "margin-top:14px", onclick: () => { view.limit += 50; draw(); } }, `Afficher plus (${bets.length - view.limit} restants)`)] : []),
      ] : [state.bets.length ? empty("Aucun pari ne correspond", "Change la recherche ou les filtres.") : empty("Aucun pari enregistré", "Ajoute ton premier pari, ou importe un fichier CSV depuis l'onglet Bankrolls.", addButton())]));
    };
    draw();
    return [
      h("div", { class: "head" }, h("h1", {}, "Paris"), seg("Statut", [["all", "Tous"], ["pending", "En attente"], ["won", "Gagnés"], ["lost", "Perdus"]], view.status, (v) => { view.status = v; view.limit = 50; render(); })),
      h("input", { type: "search", "aria-label": "Rechercher un pari", placeholder: "Équipe, joueur, tipster, note…", value: view.search, oninput: (e) => { view.search = e.target.value; view.limit = 50; draw(); } }),
      filterBar(), list,
    ];
  }

  function analysis() {
    const rows = C.breakdown(filtered(), view.dim);
    const lo = Math.min(0, ...rows.map((r) => r.profit)), hi = Math.max(0, ...rows.map((r) => r.profit)), span = hi - lo || 1;
    const zero = (-lo / span) * 100;
    return [
      h("div", { class: "head" }, h("h1", {}, "Analyses")),
      filterBar(),
      seg("Répartition par", Object.entries(C.DIMENSIONS).map(([k, d]) => [k, d.label]), view.dim, (v) => { view.dim = v; render(); }),
      rows.length ? h("section", { class: "card" },
        h("div", { class: "rows" },
          h("div", { class: "row cap" }, h("span", {}, C.DIMENSIONS[view.dim].label), h("span"), h("span", {}, "Profit"), h("span", {}, "ROI")),
          rows.map((r) => h("div", { class: "row" },
            h("div", { class: "named" }, view.dim === "sport" ? ball(r.name) : null, h("div", {}, h("b", {}, r.name), h("span", { class: "small muted" }, `${plural(r.count, "pari")} · ${pct(r.hitRate)} réussis · cote ${odd(r.avgOdds)}`))),
            h("div", { class: "dv", "aria-hidden": "true", style: `--zero:${zero}%` },
              r.profit ? h("i", { class: r.profit < 0 ? "n" : "p", style: r.profit < 0 ? `right:${100 - zero}%;width:${(-r.profit / span) * 100}%` : `left:${zero}%;width:${(r.profit / span) * 100}%` }) : null),
            h("span", { class: "num " + tone(r.profit) }, signed(r.profit)),
            h("span", { class: "num" }, pct(r.roi, true))))),
        rows.some((r) => r.count < 30) ? h("p", { class: "small muted", style: "margin-top:12px" }, "Sous une trentaine de paris, un ROI reflète surtout la chance.") : null)
        : empty("Rien à analyser", "Il faut au moins un pari réglé dans la sélection."),
    ];
  }

  function calendar() {
    const bets = filtered(true), days = new Map(C.dailySeries(bets).map((d) => [d.day, d]));
    const first = local(view.month + "-01"), count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const inMonth = [...days.values()].filter((d) => d.day.startsWith(view.month));
    const peak = Math.max(1, ...inMonth.map((d) => Math.abs(d.profit)));
    const total = C.round2(inMonth.reduce((s, d) => s + d.profit, 0));
    const move = (n) => { view.month = iso(new Date(first.getFullYear(), first.getMonth() + n, 1)).slice(0, 7); view.day = null; render(); };
    const cells = [];
    for (let d = 1; d <= count; d++) {
      const day = `${view.month}-${z(d)}`, e = days.get(day), any = bets.some((b) => b.date.startsWith(day));
      const level = e ? [18, 34, 52][Math.min(2, Math.floor((Math.abs(e.profit) / peak) * 3))] : 0;
      cells.push(h("button", {
        disabled: !any, class: `${e && e.profit ? (e.profit > 0 ? "p" : "n") : ""} ${day === today() ? "today" : ""}`, "aria-pressed": String(view.day === day),
        style: `--k:${level}%;${d === 1 ? `grid-column-start:${C.weekday(day) + 1}` : ""}`,
        "aria-label": fdate(day, { day: "numeric", month: "long" }) + (e ? ` : ${signed(e.profit)}, ${plural(e.count, "pari")}` : any ? " : pari en attente" : ""),
        onclick: () => { view.day = view.day === day ? null : day; render(); },
      }, h("span", {}, d), any ? h("span", { class: "v" }, e ? short(e.profit) : "…") : null));
    }
    return [
      h("div", { class: "head" }, h("h1", {}, "Calendrier"), h("span", { class: "num " + tone(total) }, h("strong", {}, signed(total)), h("span", { class: "muted" }, " sur le mois"))),
      filterBar(true),
      h("section", { class: "card" },
        h("div", { class: "head" },
          h("button", { class: "btn icon", "aria-label": "Mois précédent", onclick: () => move(-1) }, icon("left")),
          h("h2", {}, fdate(view.month + "-01", { month: "long", year: "numeric" })),
          h("button", { class: "btn icon", "aria-label": "Mois suivant", onclick: () => move(1) }, icon("right"))),
        h("div", { class: "cal" }, C.WEEKDAYS.map((w) => h("div", { class: "wd" }, w.slice(0, 3))), cells)),
      view.day ? h("section", {}, ticketsByDay(bets.filter((b) => b.date.startsWith(view.day)))) : null,
    ];
  }

  function banks() {
    const real = state.bets.length > 0;
    return [
      h("div", { class: "head" }, h("h1", {}, "Bankrolls"), h("button", { class: "btn", onclick: () => bankForm() }, icon("plus"), "Nouvelle bankroll")),
      h("div", { class: "two" }, state.bankrolls.map((b) => {
        const s = C.balance(b, state.bets), put = b.capital + b.moves.reduce((t, m) => t + Math.max(0, m.amount), 0);
        return h("section", { class: "card bk" },
          h("div", { class: "head" }, h("h2", {}, b.name), h("button", { class: "btn", onclick: () => bankForm(b) }, "Modifier")),
          h("div", {}, h("p", { class: "big" }, money(s.total)), h("p", { class: "muted" }, `${money(s.available)} disponibles, ${money(s.atRisk)} en jeu`)),
          h("p", {}, h("span", { class: tone(s.profit) }, signed(s.profit)), ` de profit, soit ${pct(put ? s.profit / put : null, true)} des ${money(put)} investis`),
          h("div", { class: "acts" }, h("button", { class: "btn", onclick: () => moveForm(b, 1) }, "Dépôt"), h("button", { class: "btn", onclick: () => moveForm(b, -1) }, "Retrait")),
          b.moves.length ? h("ul", { class: "moves" }, [...b.moves].sort((x, y) => (x.date < y.date ? 1 : -1)).map((m) => h("li", {},
            h("span", {}, m.amount > 0 ? "Dépôt" : "Retrait", h("span", { class: "muted" }, `, ${fdate(m.date)}`)), h("span", { class: "num", style: "margin-left:auto" }, signed(m.amount)),
            h("button", { class: "btn icon", "aria-label": "Supprimer ce mouvement", onclick: () => commit((st) => { const t = st.bankrolls.find((x) => x.id === b.id); t.moves = t.moves.filter((x) => x.id !== m.id); }, "Mouvement supprimé", true) }, icon("close"))))) : null);
      })),
      logoCard(),
      h("section", { class: "card bk" }, h("h2", {}, "Données"),
        h("p", { class: "muted" }, "Tes paris sont enregistrés uniquement dans ce navigateur. Télécharge régulièrement une sauvegarde, elle permet aussi de passer sur un autre appareil."),
        h("div", { class: "acts" },
          h("button", { class: "btn", onclick: () => download(`cotelog-${today()}.json`, JSON.stringify(state, null, 1), "application/json") }, "Télécharger la sauvegarde"),
          h("button", { class: "btn", onclick: () => pickFile(".json,application/json", restore) }, "Restaurer une sauvegarde")),
        h("div", { class: "acts" },
          h("button", { class: "btn", disabled: !real, onclick: () => download(`cotelog-${today()}.csv`, "\ufeff" + C.toCSV(state.bets), "text/csv") }, "Exporter en CSV (Excel)"),
          h("button", { class: "btn", onclick: () => pickFile(".csv,text/csv,text/plain", importCSV) }, "Importer un CSV")),
        h("label", { class: "f", style: "max-width:280px" }, h("span", {}, "Devise"), select("Devise", Object.entries(CURRENCIES), state.currency, (v) => commit((s) => { s.currency = v; }, "Devise modifiée (les montants ne sont pas convertis)"))),
        h("div", {}, h("button", { class: "btn danger", onclick: () => confirmBox("Tout effacer ?", "Toutes les bankrolls et tous les paris seront supprimés de cet appareil.", "Tout effacer", () => commit((s) => Object.assign(s, blank()), "Données effacées", true)) }, "Tout effacer"))),
      h("p", { class: "small muted" }, "Logos : TheSportsDB et football-logos.cc, propriété de leurs clubs. Joueurs : transfermarkt-datasets (CC0). Cotelog n'est affilié à aucun club ni championnat."),
      h("p", { class: "small muted" }, "Les jeux d'argent comportent des risques : endettement, dépendance, isolement. En France, Joueurs Info Service répond au 09 74 75 13 13 (appel non surtaxé)."),
    ];
  }

  /** Remplacer un blason par une image de son choix. */
  function logoCard() {
    const groups = Object.keys(T.TEAMS), known = (sport) => Object.keys(T.TEAMS).filter((g) => T.TEAMS[g][0].sport === sport).flatMap((g) => T.TEAMS[g].map((t) => t.name));
    const sports = [...new Set([...groups.map((g) => T.TEAMS[g][0].sport), ...SPORTS])];
    const list = h("datalist", { id: "dl-team" }), name = h("input", { list: "dl-team", placeholder: "Lyon" });
    const fill = (s) => list.replaceChildren(...known(s).map((n) => h("option", { value: n })));
    const sport = select("Sport", sports.map((s) => [s, s]), "Football", fill);
    fill("Football");
    const own = Object.entries(state.logos);
    return h("section", { class: "card bk" }, h("h2", {}, "Logos des équipes"),
      h("p", { class: "muted" }, "Une équipe n'a pas son logo, ou il a changé ? Ajoute l'image de ton choix."),
      h("div", { class: "fields" }, field("Sport", sport), field("Équipe", name)), list,
      h("div", {}, h("button", { class: "btn", onclick: () => {
        if (!name.value.trim()) return fail(name, "Indique l'équipe").focus();
        const key = logoKey(name.value, sport.value), label = name.value.trim();
        pickImage((data) => commit((s) => { s.logos[key] = data; }, `Logo ajouté : ${label}`, true));
      } }, "Choisir une image")),
      own.length ? h("ul", { class: "moves" }, own.map(([k, src]) => h("li", {}, h("img", { class: "crest", src, alt: "" }), h("span", { style: "flex:1;text-transform:capitalize" }, k.split("|")[1]),
        h("button", { class: "btn icon", "aria-label": `Retirer le logo ${k.split("|")[1]}`, onclick: () => commit((s) => { delete s.logos[k]; }, "Logo retiré", true) }, icon("close"))))) : null);
  }

  function welcome() {
    const name = h("input", { value: "Ma bankroll", maxlength: 40 }), capital = h("input", { inputmode: "decimal", placeholder: "500" });
    const err = h("em", { role: "alert" });
    return h("main", { class: "welcome pitch", id: "main" }, h("div", {},
      h("div", { class: "brand", style: "padding:0" }, h("img", { src: "./icon.svg", alt: "" }), "Cotelog"),
      h("div", { class: "balls" }, ["Football", "Tennis", "Basketball", "Rugby", "Volley-ball"].map(ball)),
      h("div", {}, h("h1", {}, "Suis tes paris, vois ce qui rapporte vraiment"), h("p", { class: "muted", style: "margin-top:10px" }, "Indique la somme que tu réserves aux paris. Tout reste sur ton appareil, sans compte à créer.")),
      corrupted ? h("p", { class: "banner" }, "Les données enregistrées étaient illisibles. Si tu as une sauvegarde, restaure-la ci-dessous.") : null,
      h("form", { class: "card bk", novalidate: true, onsubmit: (e) => {
        e.preventDefault();
        const c = C.parseNum(capital.value);
        if (!(c >= 0)) { err.textContent = "Indique un montant, par exemple 500."; capital.focus(); return; }
        commit((s) => s.bankrolls.push({ id: uid(), name: name.value.trim() || "Ma bankroll", capital: C.round2(c), moves: [] }));
      } },
        h("label", { class: "f" }, h("span", {}, "Nom de la bankroll"), name),
        h("label", { class: "f" }, h("span", {}, "Capital de départ"), capital, err),
        h("button", { class: "btn main" }, "Commencer")),
      h("div", { class: "acts" },
        h("button", { class: "btn", onclick: loadDemo }, "Essayer avec des données d'exemple"),
        h("button", { class: "btn", onclick: () => pickFile(".json,application/json", restore) }, "Restaurer une sauvegarde"))));
  }

  /* ---------- Fenêtres ---------- */
  const sheet = $("sheet");
  function openSheet(title, body, footer, onsubmit) {
    sheet.replaceChildren(h("form", { novalidate: true, onsubmit: (e) => { e.preventDefault(); onsubmit(); } },
      h("div", { class: "top" }, h("h2", { id: "sheet-title" }, title), h("button", { class: "btn icon", type: "button", "aria-label": "Fermer", onclick: () => sheet.close() }, icon("close"))),
      h("div", { class: "mid" }, body), h("div", { class: "foot" }, footer)));
    sheet.setAttribute("aria-labelledby", "sheet-title");
    if (!sheet.open) sheet.showModal();
  }
  function confirmBox(title, text, action, run) {
    openSheet(title, h("p", {}, text), [h("button", { class: "btn", type: "button", onclick: () => sheet.close() }, "Annuler"), h("button", { class: "btn danger" }, action)], () => { sheet.close(); run(); });
  }
  const field = (label, input, cls = "") => h("label", { class: "f " + cls }, h("span", {}, label), input);
  function fail(input, message) {
    const f = input.closest(".f");
    f.classList.add("bad");
    f.querySelector("em")?.remove();
    f.append(h("em", { role: "alert" }, message));
    input.addEventListener("input", () => { f.classList.remove("bad"); f.querySelector("em")?.remove(); }, { once: true });
    return input;
  }
  const dec = (v, ph, attrs = {}) => h("input", { inputmode: "decimal", autocomplete: "off", placeholder: ph, value: v == null || v === "" ? "" : String(v).replace(".", ","), ...attrs });
  const lists = (...defs) => defs.map(([id, items]) => h("datalist", { id }, [...new Set(items)].map((v) => h("option", { value: v }))));

  function betForm(bet) {
    const last = state.bets.at(-1);
    const base = bet || { kind: "single", status: "pending", date: nowStamp(), sport: SPORTS.includes(last?.sport) ? last.sport : "Football", bookmaker: last?.bookmaker || "", bankrollId: filters.bankrollId || last?.bankrollId || state.bankrolls[0].id, legs: [] };
    let kind = base.kind, manualOdds = false;
    const statuses = (omit) => Object.entries(C.STATUS).filter(([k]) => k !== omit);
    const sportSelect = (v) => { const all = v && !SPORTS.includes(v) ? [v, ...SPORTS] : SPORTS; return select("Sport", all.map((s) => [s, s]), v, () => {}); };

    const legRow = (l = {}) => {
     const r = {
      sport: sportSelect(l.sport || "Football"),
      competition: h("input", { value: l.competition || "", list: "dl-comp", placeholder: "Ligue 1" }),
      event: h("input", { value: l.event || "", placeholder: "Lyon - Nantes" }),
      selection: h("input", { value: l.selection || "", placeholder: "Lyon gagne" }),
      odds: dec(l.odds, "1,85", { oninput: () => recalc() }),
      status: select("Résultat", statuses("cashout"), l.status || "pending", () => { status.value = C.comboStatus(readLegs()); sync(); }),
     };
     r.zone = h("div", { class: "pickzone" });
     r.open = !bet && !l.event;
     r.sport.addEventListener("change", () => { r.group = null; drawPicker(r); });
     r.event.addEventListener("input", () => drawPicks(r));
     r.selection.addEventListener("input", () => drawPicks(r));
     r.teams = h("div", {}); r.picks = h("div", {});
     r.zone.append(r.teams, r.picks);
     drawPicker(r);
     return r;
    };
    /** Étape 1 : toucher les deux équipes. */
    function drawPicker(r) {
      const sport = r.sport.value, groups = Object.keys(T.TEAMS).filter((g) => T.TEAMS[g][0].sport === sport);
      if (!groups.length) r.teams.replaceChildren();
      else if (!r.open) r.teams.replaceChildren(h("button", { class: "btn", type: "button", onclick: () => { r.open = true; r.home = null; drawPicker(r); } }, r.event.value ? "Changer les équipes" : "Choisir les équipes"));
      else {
        r.group = groups.includes(r.group) ? r.group : groups[0];
        r.teams.replaceChildren(...[
          h("p", { class: "ask", "aria-live": "polite" }, r.home ? ["Contre qui joue ", h("strong", {}, r.home), " ?"] : "Touche l'équipe à domicile"),
          groups.length > 1 ? seg("Championnat", groups.map((g) => [g, g]), r.group, (g) => { const x = r.teams.querySelector(".seg").scrollLeft; r.group = g; drawPicker(r); r.teams.querySelector(".seg").scrollLeft = x; }) : null,
          h("div", { class: "crests" }, T.TEAMS[r.group].map((t) => h("button", { type: "button", "aria-pressed": String(r.home === t.name), onclick: () => {
            if (r.home === t.name) r.home = null;
            else if (!r.home) r.home = t.name;
            else { r.event.value = `${r.home} - ${t.name}`; r.selection.value = ""; r.home = null; r.open = false; r.player = null; r.competition.value = ["Europe", "Autres clubs", "Sélections"].includes(r.group) ? "" : r.group; }
            drawPicker(r);
            if (!r.open) r.picks.querySelector("button")?.focus({ preventScroll: true });
          } }, crest(t.name, sport), h("span", {}, t.name)))),
        ].filter(Boolean));
      }
      drawPicks(r);
    }
    /** Étape 2 : choisir le pari à partir des blasons. */
    function drawPicks(r) {
      const sport = r.sport.value, pair = !r.open && T.split(r.event.value);
      if (!pair) return r.picks.replaceChildren();
      const { main, more } = T.picks(...pair, sport);
      const button = (p) => h("button", { type: "button", "data-bet": true, "aria-pressed": String(r.selection.value === p.selection), onclick: () => {
        r.selection.value = p.selection;
        if (kind === "single") market.value = p.market;
        drawPicks(r);
        [...r.picks.querySelectorAll("button")].find((x) => x.getAttribute("aria-pressed") === "true")?.focus({ preventScroll: true });
      } }, p.side === 0 || p.side === 1 ? crest(pair[p.side], sport) : p.side === null ? h("b", { class: "nul" }, "N") : null, h("span", {}, p.label));
      r.picks.replaceChildren(h("p", { class: "ask" }, main.length > 2 ? "Ton pari" : "Qui gagne ?"),
        h("div", { class: "picks", style: `--n:${main.length}` }, main.map((p) => button(p))),
        ...(more.length ? [h("div", { class: "more" }, more.map((p) => button(p)))] : []),
        ...playerPicks(r, pair, sport));
    }
    const single = legRow(base);
    let legs = base.legs.length ? base.legs.map(legRow) : [legRow(base.kind === "combo" ? {} : base), legRow()];
    const importedCombo = base.kind === "combo" && !base.legs.length;
    if (importedCombo) legs = [];
    const readLeg = (r) => ({ sport: r.sport.value, competition: r.competition.value.trim(), event: r.event.value.trim(), selection: r.selection.value.trim(), odds: C.parseNum(r.odds.value), status: r.status.value });
    const readLegs = () => legs.map(readLeg);

    /** Paris sur un joueur : type de performance, puis joueur des deux équipes ou nom libre. */
    function playerPicks(r, pair, sport) {
      const types = T.PLAYER_BETS[sport];
      if (!types) return [];
      const head = [h("p", { class: "ask" }, "Ou un joueur"), h("div", { class: "more" }, types.map(([t]) => h("button", { type: "button", "aria-pressed": String(r.player === t), onclick: () => {
        r.player = r.player === t ? null : t;
        drawPicks(r);
        [...r.picks.querySelectorAll(".more button")].find((x) => x.textContent === t)?.focus({ preventScroll: true });
      } }, t)))];
      const type = types.find(([t]) => t === r.player);
      if (!type) return head;
      const choose = (name) => { r.selection.value = sport === "Basketball" ? `${name} : ${type[1]}` : `${name} ${type[1]}`; if (kind === "single") market.value = type[2]; r.picks.querySelectorAll("[data-bet]").forEach((b) => b.setAttribute("aria-pressed", "false")); fillList(); };
      const list = h("div", { class: "players" }), squads = pair.map((n) => T.squad(n, sport));
      const search = h("input", { type: "search", "aria-label": "Chercher un joueur", placeholder: squads.some(Boolean) ? "Chercher ou taper un nom" : "Nom du joueur", oninput: () => fillList() });
      search.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); list.querySelector("button")?.click(); } });
      const chip = (name, label = name) => h("button", { type: "button", "aria-pressed": String(r.selection.value.startsWith(name + " ") && r.selection.value.endsWith(type[1])), onclick: () => choose(name) }, label);
      function fillList() {
        const q = T.norm(search.value), top = list.scrollTop;
        const blocks = squads.map((s, i) => {
          const rows = (s || []).map((names, k) => [["Gardiens", "Défenseurs", "Milieux", "Attaquants"][k], names.filter((n) => T.norm(n).includes(q))]).reverse().filter(([, names]) => names.length);
          return rows.length ? h("div", {}, h("p", { class: "team" }, crest(pair[i], sport), pair[i]), rows.map(([label, names]) => [h("p", { class: "small muted" }, label), h("div", { class: "more" }, names.map((n) => chip(n)))])) : null;
        }).filter(Boolean);
        const typed = search.value.trim();
        list.replaceChildren(...blocks, ...(typed && !blocks.length ? [h("div", { class: "more" }, chip(typed, `Choisir « ${typed} »`))] : []));
        list.scrollTop = top;
        list.hidden = !list.childNodes.length;
      }
      fillList();
      return [...head, search, list, squads.some(Boolean) ? h("p", { class: "small muted" }, "Effectifs de la saison 2025-26 : si un joueur manque, tape son nom.") : ""].filter(Boolean);
    }

    const market = h("input", { value: base.market || "", list: "dl-market", placeholder: "Résultat (1N2)" });
    const stake = dec(base.stake, "10", { oninput: () => sync() });
    const odds = dec(base.odds, "Calculée", { oninput: () => { manualOdds = true; sync(); } });
    if (bet && base.legs.length) manualOdds = Math.abs(C.product(base.legs) - base.odds) > 0.011;
    const date = h("input", { type: "datetime-local", value: base.date });
    const status = select("Statut", statuses(), base.status, () => sync());
    const cash = dec(base.status === "cashout" ? base.cashout : "", "15");
    const cashField = field("Montant récupéré", cash);
    const book = h("input", { value: base.bookmaker || "", list: "dl-book", placeholder: "Betclic" });
    const tipster = h("input", { value: base.tipster || "", list: "dl-tip", placeholder: "Moi" });
    const bank = select("Bankroll", state.bankrolls.map((b) => [b.id, b.name]), base.bankrollId, () => sync());
    const free = h("input", { type: "checkbox", checked: !!base.freebet, onchange: () => sync() });
    const live = h("input", { type: "checkbox", checked: !!base.live });
    const note = h("textarea", { rows: 2 }); note.value = base.note || "";
    const info = h("p", { class: "small muted", "aria-live": "polite" });
    const top = h("div", { class: "leg-zone", style: "display:grid;gap:12px" });

    const totalOdds = () => (kind === "single" ? C.parseNum(single.odds.value) : C.parseNum(odds.value));
    function recalc() {
      if (kind === "combo" && !manualOdds && legs.length) {
        const list = legs.map((l) => C.parseNum(l.odds.value));
        odds.value = list.every((o) => o > 0) ? String(C.round2(list.reduce((a, b) => a * b, 1))).replace(".", ",") : "";
      }
      sync();
    }
    function sync() {
      cashField.hidden = status.value !== "cashout";
      cashField.style.display = cashField.hidden ? "none" : "";
      const s = C.parseNum(stake.value), o = totalOdds(), b = state.bankrolls.find((x) => x.id === bank.value);
      const total = C.balance(b, state.bets).total;
      info.textContent = !(s > 0) ? "" : [
        o > 0 ? `Gain net possible : ${signed(C.round2(s * (o - 1)))}` : null,
        !free.checked && total > 0 ? `mise = ${pct(s / total)} de la bankroll` : null,
      ].filter(Boolean).join(" · ");
    }
    function drawTop() {
      const legFields = (r, n) => h("div", { class: "fields" },
        h("div", { class: "wide" }, r.zone),
        field("Rencontre", r.event), field("Pari", r.selection),
        n == null ? null : field("Cote", r.odds), n == null ? null : field("Résultat", r.status),
        field("Sport", r.sport), field("Compétition", r.competition));
      top.replaceChildren(...(kind === "single"
        ? [legFields(single), h("div", { class: "fields three" }, field("Cote", single.odds), field("Mise", stake), field("Type de pari", market, "market"))]
        : [
          ...legs.map((r, i) => h("fieldset", { class: "leg", style: "margin:0;min-width:0" },
            h("legend", { class: "sr" }, `Sélection ${i + 1}`),
            h("div", { class: "head" }, h("strong", {}, `Sélection ${i + 1}`), legs.length > 2 ? h("button", { class: "btn icon", type: "button", "aria-label": `Retirer la sélection ${i + 1}`, onclick: () => { legs.splice(i, 1); drawTop(); recalc(); } }, icon("close")) : null),
            legFields(r, i))),
          ...(importedCombo ? [h("div", { class: "fields" }, field("Rencontres", single.event), field("Paris", single.selection))]
            : [h("div", {}, h("button", { class: "btn", type: "button", onclick: () => { legs.push(legRow()); drawTop(); recalc(); } }, icon("plus"), "Ajouter une sélection"))]),
          h("div", { class: "fields" }, field("Cote totale", odds), field("Mise", stake)),
        ]));
    }
    const kinds = h("div", {});
    const drawKinds = () => kinds.replaceChildren(seg("Format du pari", [["single", "Simple"], ["combo", "Combiné"]], kind, (v) => {
      if (v === "combo" && kind === "single" && legs[0]) for (const k of ["sport", "competition", "event", "selection", "odds"]) if (!legs[0][k].value || k === "sport") legs[0][k].value = single[k].value;
      if (v === "combo" && kind === "single" && legs[0]) { legs[0].open = single.open; drawPicker(legs[0]); }
      kind = v; drawKinds(); drawTop(); recalc();
    }));
    drawKinds(); drawTop(); sync();

    function submit() {
      const bad = [];
      const checkOdds = (i) => { if (!(C.parseNum(i.value) >= 1)) bad.push(fail(i, "Cote en décimal, 1 ou plus")); };
      if (kind === "single") checkOdds(single.odds); else { legs.forEach((l) => checkOdds(l.odds)); checkOdds(odds); }
      if (!(C.parseNum(stake.value) > 0)) bad.push(fail(stake, "Montant supérieur à 0"));
      if (!DATE.test(date.value)) bad.push(fail(date, "Date manquante"));
      if (status.value === "cashout" && !(C.parseNum(cash.value) >= 0)) bad.push(fail(cash, "Montant manquant"));
      if (bad.length) return bad[0].focus();
      const list = kind === "combo" ? readLegs() : [];
      // Le statut global fait foi : on aligne les sélections encore ouvertes.
      if (status.value === "won") list.forEach((l) => { if (l.status === "pending" || l.status === "lost") l.status = "won"; });
      if (status.value === "void") list.forEach((l) => { l.status = "void"; });
      const same = (k) => (new Set(list.map((l) => l[k])).size === 1 ? list[0][k] : null);
      const one = readLeg(single);
      const own = kind === "single" || !list.length;
      const data = {
        kind, date: date.value, stake: C.round2(C.parseNum(stake.value)), odds: totalOdds(), status: status.value,
        cashout: status.value === "cashout" ? C.round2(C.parseNum(cash.value)) : 0,
        sport: own ? one.sport : same("sport") ?? "Multisport",
        competition: own ? one.competition : same("competition") ?? "Plusieurs compétitions",
        event: own ? one.event : "", selection: own ? one.selection : "", market: kind === "single" ? market.value.trim() : "",
        bookmaker: book.value.trim(), tipster: tipster.value.trim(), bankrollId: bank.value, freebet: free.checked, live: live.checked, note: note.value.trim(), legs: list,
      };
      sheet.close();
      commit((s) => {
        if (bet) Object.assign(s.bets.find((b) => b.id === bet.id), data);
        else s.bets.push({ id: uid(), ...data });
      }, bet ? "Pari modifié" : "Pari ajouté", true);
    }

    openSheet(bet ? "Modifier le pari" : "Nouveau pari", [
      kinds, top, info,
      h("div", { class: "fields" }, field("Statut", status), cashField, field("Date", date), field("Bookmaker", book), field("Tipster", tipster), state.bankrolls.length > 1 ? field("Bankroll", bank) : null, field("Note", note, "wide")),
      h("div", {}, h("label", { class: "check" }, free, "Freebet"), h("label", { class: "check" }, live, "Pari en direct")),
      lists(["dl-comp", ["Ligue 1", "Ligue des champions", "Premier League", "Liga", "Serie A", "Bundesliga", "NBA", "Top 14", "Roland-Garros", ...values("competition")]], ["dl-market", [...MARKETS, ...values("market")]],
        ["dl-book", ["Betclic", "Winamax", "Unibet", "Parions Sport", "PMU", "Bwin", "Zebet", ...values("bookmaker")]], ["dl-tip", values("tipster")]),
    ], [
      bet ? h("div", { class: "acts" },
        h("button", { class: "btn danger", type: "button", onclick: () => { sheet.close(); commit((s) => { s.bets = s.bets.filter((b) => b.id !== bet.id); }, "Pari supprimé", true); } }, "Supprimer"),
      ) : h("button", { class: "btn", type: "button", onclick: () => sheet.close() }, "Annuler"),
      h("button", { class: "btn main" }, bet ? "Enregistrer" : "Ajouter le pari"),
    ], submit);
    if (!bet) sheet.querySelector(".crests button, .pickzone button, input")?.focus({ preventScroll: true });
  }

  function bankForm(b) {
    const name = h("input", { value: b?.name || "", maxlength: 40, placeholder: "Tennis" }), capital = dec(b?.capital, "500");
    const n = b ? state.bets.filter((x) => x.bankrollId === b.id).length : 0;
    openSheet(b ? "Modifier la bankroll" : "Nouvelle bankroll", h("div", { class: "fields" }, field("Nom", name), field("Capital de départ", capital)), [
      b ? h("button", { class: "btn danger", type: "button", onclick: () => confirmBox(`Supprimer « ${b.name} » ?`, n ? `Ses ${plural(n, "pari")} seront aussi supprimés.` : "Elle ne contient aucun pari.", "Supprimer", () => {
        if (filters.bankrollId === b.id) filters.bankrollId = "";
        commit((s) => { s.bankrolls = s.bankrolls.filter((x) => x.id !== b.id); s.bets = s.bets.filter((x) => x.bankrollId !== b.id); }, "Bankroll supprimée", true);
      }) }, "Supprimer") : h("button", { class: "btn", type: "button", onclick: () => sheet.close() }, "Annuler"),
      h("button", { class: "btn main" }, b ? "Enregistrer" : "Créer la bankroll"),
    ], () => {
      const c = C.parseNum(capital.value);
      if (!name.value.trim()) return fail(name, "Donne-lui un nom").focus();
      if (!(c >= 0)) return fail(capital, "Montant manquant").focus();
      sheet.close();
      commit((s) => {
        const data = { name: name.value.trim(), capital: C.round2(c) };
        if (b) Object.assign(s.bankrolls.find((x) => x.id === b.id), data); else s.bankrolls.push({ id: uid(), moves: [], ...data });
      }, b ? "Bankroll modifiée" : "Bankroll créée");
    });
  }

  function moveForm(b, sign) {
    const amount = dec("", "100"), date = h("input", { type: "date", value: today() });
    const word = sign > 0 ? "dépôt" : "retrait";
    openSheet(`${sign > 0 ? "Dépôt sur" : "Retrait de"} « ${b.name} »`, h("div", { class: "fields" }, field("Montant", amount), field("Date", date)), [
      h("button", { class: "btn", type: "button", onclick: () => sheet.close() }, "Annuler"), h("button", { class: "btn main" }, `Enregistrer le ${word}`),
    ], () => {
      const a = C.parseNum(amount.value);
      if (!(a > 0)) return fail(amount, "Montant supérieur à 0").focus();
      if (!date.value) return fail(date, "Date manquante").focus();
      sheet.close();
      commit((s) => s.bankrolls.find((x) => x.id === b.id).moves.push({ id: uid(), date: date.value, amount: sign * C.round2(a) }), sign > 0 ? "Dépôt enregistré" : "Retrait enregistré", true);
    });
  }

  /* ---------- Fichiers ---------- */
  function download(name, text, type) {
    const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" })), download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  function pickFile(accept, use) {
    const input = h("input", { type: "file", accept });
    input.addEventListener("change", async () => {
      const buf = await input.files[0].arrayBuffer();
      let text;
      try { text = new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch { text = new TextDecoder("windows-1252").decode(buf); }
      try { use(text); } catch (e) { toast(e instanceof SyntaxError ? "Fichier illisible." : e.message); }
    });
    input.click();
  }
  /** Image réduite à 96 px : légère à stocker, et réencodée donc sans contenu actif. */
  function pickImage(use) {
    const input = h("input", { type: "file", accept: "image/*" });
    input.addEventListener("change", () => {
      const img = new Image(), src = URL.createObjectURL(input.files[0]);
      img.onload = () => {
        const c = h("canvas", { width: 96, height: 96 }), w = img.naturalWidth || 96, ht = img.naturalHeight || 96, k = Math.min(96 / w, 96 / ht);
        c.getContext("2d").drawImage(img, (96 - w * k) / 2, (96 - ht * k) / 2, w * k, ht * k);
        URL.revokeObjectURL(src);
        use(c.toDataURL("image/png"));
      };
      img.onerror = () => { URL.revokeObjectURL(src); toast("Cette image ne peut pas être lue."); };
      img.src = src;
    });
    input.click();
  }
  function restore(text) {
    const next = clean(JSON.parse(text));
    const go = () => { Object.assign(filters, { period: "all", bankrollId: "", sport: "", bookmaker: "" }); commit((s) => Object.assign(s, next), `Sauvegarde restaurée : ${plural(next.bets.length, "pari")}`, true); };
    if (!state.bankrolls.length) return go();
    confirmBox("Restaurer cette sauvegarde ?", `Elle contient ${plural(next.bets.length, "pari")} et remplacera les ${state.bets.length} enregistrés ici.`, "Remplacer", go);
  }
  function importCSV(text) {
    const { bets, errors } = C.fromCSV(text);
    const known = new Set(state.bets.map(C.fingerprint)), fresh = bets.filter((b) => !known.has(C.fingerprint(b))), dup = bets.length - fresh.length;
    const bank = select("Bankroll", state.bankrolls.map((b) => [b.id, b.name]), filters.bankrollId || state.bankrolls[0].id, () => {});
    openSheet("Importer des paris", [
      h("p", {}, h("strong", {}, `${plural(fresh.length, "pari")} à importer`), dup ? `. ${dup} déjà présent${dup > 1 ? "s" : ""}, ignoré${dup > 1 ? "s" : ""}.` : "."),
      errors.length ? h("div", {}, h("p", {}, `${plural(errors.length, "ligne")} illisible${errors.length > 1 ? "s" : ""} :`), h("ul", { class: "small muted" }, errors.slice(0, 8).map((e) => h("li", {}, `Ligne ${e.line} : ${e.reason}`)), errors.length > 8 ? h("li", {}, `et ${errors.length - 8} autres`) : null)) : null,
      field("Dans la bankroll", bank),
    ], [h("button", { class: "btn", type: "button", onclick: () => sheet.close() }, "Annuler"), h("button", { class: "btn main", disabled: !fresh.length }, "Importer")], () => {
      sheet.close();
      commit((s) => s.bets.push(...fresh.map((b) => ({ id: uid(), bankrollId: bank.value, cashout: 0, ...b }))), `${plural(fresh.length, "pari")} importé${fresh.length > 1 ? "s" : ""}`, true);
    });
  }

  /* ---------- Exemple ---------- */
  function loadDemo() {
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const games = [
      ["Football", "Ligue 1", [["Lyon", "Nantes"], ["Lille", "Rennes"], ["Monaco", "Nice"], ["Lens", "Toulouse"]]],
      ["Football", "Premier League", [["Arsenal", "Everton"], ["Liverpool", "Fulham"], ["Chelsea", "Brentford"]]],
      ["Tennis", "ATP", [["Joueur A", "Joueur B"], ["Joueur C", "Joueur D"]]],
      ["Basketball", "NBA", [["Lakers", "Suns"], ["Celtics", "Heat"], ["Nuggets", "Jazz"]]],
      ["Rugby", "Top 14", [["Toulouse", "La Rochelle"], ["Bordeaux", "Clermont"]]],
    ];
    const edge = { Football: 1.02, Tennis: 1.14, Basketball: 0.9, Rugby: 1.04 };
    const bankrollId = uid(), bets = [];
    const game = () => { const [sport, competition, m] = pick(games), [a, b] = pick(m), market = pick(["Vainqueur", "Plus / moins", "Handicap"]); return { sport, competition, event: `${a} - ${b}`, selection: market === "Vainqueur" ? `${a} gagne` : market === "Handicap" ? `${a} -1,5` : "Plus de 2,5", market, odds: C.round2(1.35 + rnd() * rnd() * 2.6) }; };
    for (let i = 0; i < 170; i++) {
      const n = i > 166 ? 0 : 166 - i, g = game(), combo = rnd() < 0.13;
      const common = { id: uid(), bankrollId, date: `${daysAgo(Math.round(n * 1.25))}T${z(13 + Math.floor(rnd() * 9))}:${pick(["00", "30", "45"])}`, stake: pick([10, 10, 15, 20, 25]), bookmaker: pick(["Betclic", "Winamax", "Winamax", "Unibet"]), tipster: pick(["Moi", "Moi", "Moi", "Un ami"]), live: rnd() < 0.18, freebet: rnd() < 0.04, note: "", cashout: 0 };
      const settle = (x) => (i > 166 ? "pending" : rnd() < 0.03 ? "void" : rnd() < (0.97 * edge[x.sport]) / x.odds ? "won" : "lost");
      if (combo) {
        const legs = [g, game()].map(({ market, ...l }) => ({ ...l, status: settle(l) }));
        const same = (k) => (legs[0][k] === legs[1][k] ? legs[0][k] : null);
        bets.push({ ...common, kind: "combo", legs, odds: C.round2(C.product(legs)), status: C.comboStatus(legs), sport: same("sport") || "Multisport", competition: same("competition") || "Plusieurs compétitions", event: "", selection: "", market: "" });
      } else {
        const status = settle(g), co = status === "lost" && rnd() < 0.06;
        bets.push({ ...common, ...g, kind: "single", legs: [], status: co ? "cashout" : status, cashout: co ? common.stake * 0.6 : 0 });
      }
    }
    commit((s) => { s.bankrolls.push({ id: bankrollId, name: "Exemple", capital: 500, demo: true, moves: [] }); s.bets.push(...bets); });
  }
  const demoBanner = () => {
    const demo = state.bankrolls.filter((b) => b.demo).map((b) => b.id);
    return demo.length ? h("div", { class: "banner" }, h("span", {}, "La bankroll « Exemple » contient des paris fictifs."),
      h("button", { class: "btn", onclick: () => { if (demo.includes(filters.bankrollId)) filters.bankrollId = ""; commit((s) => { s.bankrolls = s.bankrolls.filter((b) => !b.demo); s.bets = s.bets.filter((b) => !demo.includes(b.bankrollId)); }, "Exemple retiré", true); } }, "Retirer l'exemple")) : null;
  };

  /* ---------- Message et rendu ---------- */
  let timer;
  function toast(text, undo) {
    const t = $("toast");
    t.replaceChildren(h("span", {}, text), undo ? h("button", { onclick: () => { t.className = ""; undo(); } }, "Annuler") : "");
    t.className = "on";
    clearTimeout(timer);
    timer = setTimeout(() => { t.className = ""; }, undo ? 7000 : 5000);
  }

  const ROUTES = { bord: ["Tableau", "home", dashboard], paris: ["Paris", "bets", betsView], analyses: ["Analyses", "stats", analysis], calendrier: ["Calendrier", "cal", calendar], bankrolls: ["Bankrolls", "wallet", banks] };
  let shown;
  function render() {
    hideTip();
    const app = $("app");
    if (!state.bankrolls.length) { shown = null; return app.replaceChildren(welcome()); }
    const hash = location.hash.slice(1), route = ROUTES[hash] ? hash : "bord";
    // Redessiner ne doit pas faire perdre le focus clavier.
    const ref = document.activeElement, key = ref && app.contains(ref) && (ref.getAttribute("aria-label") || ref.textContent);
    app.replaceChildren(h("div", { class: "shell" },
      h("header", { class: "side pitch" },
        h("div", { class: "brand" }, h("img", { src: "./icon.svg", alt: "" }), "Cotelog"),
        addButton(),
        h("nav", { class: "nav", "aria-label": "Navigation" }, Object.entries(ROUTES).map(([k, [t, i]]) => h("a", { href: "#" + k, "aria-current": k === route ? "page" : null }, icon(i), t))),
        h("p", { class: "help small muted" }, "Données stockées sur cet appareil.")),
      h("main", { id: "main", tabindex: -1 }, demoBanner(), ROUTES[route][2]()),
      h("button", { class: "fab", "aria-label": "Ajouter un pari", onclick: () => betForm() }, icon("plus"))));
    // Garde visible le choix actif quand une rangée de boutons défile (mobile).
    app.querySelectorAll(".seg").forEach((s) => { const on = s.querySelector("[aria-pressed=true]"); if (on) s.scrollLeft = on.offsetLeft - s.offsetLeft - (s.clientWidth - on.offsetWidth) / 2; });
    if (shown !== route) scrollTo(0, 0);
    else if (key) [...app.querySelectorAll(ref.tagName)].find((e) => (e.getAttribute("aria-label") || e.textContent) === key)?.focus({ preventScroll: true });
    shown = route;
  }

  addEventListener("hashchange", () => { render(); $("main")?.focus({ preventScroll: true }); });
  addEventListener("storage", (e) => { if (e.key === KEY) { load(); if (sheet.open) sheet.close(); render(); } });
  addEventListener("scroll", hideTip, { passive: true });
  sheet.addEventListener("close", () => sheet.replaceChildren());
  load();
  render();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(() => {});
})();
