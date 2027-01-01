const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../calc.js");

const bet = (o) => ({ kind: "single", date: "2026-05-01T20:00", odds: 2, stake: 10, status: "won", legs: [], bookmaker: "", event: "A - B", selection: "A", ...o });
const leg = (odds, status) => ({ odds, status, event: "E" + odds, selection: "S" });

test("profit selon le statut", () => {
  const p = (o) => C.profit(bet({ odds: 1.85, ...o }));
  assert.equal(p({}), 8.5);
  assert.equal(p({ status: "lost" }), -10);
  assert.equal(p({ status: "void" }), 0);
  assert.equal(p({ status: "pending" }), 0);
  assert.equal(p({ status: "halfwon" }), 4.25);
  assert.equal(p({ status: "halflost" }), -5);
  assert.equal(p({ status: "cashout", cashout: 7 }), -3);
});

test("freebet : aucune perte, mise non rendue, hors total misé", () => {
  assert.equal(C.profit(bet({ freebet: true, odds: 3 })), 20);
  assert.equal(C.profit(bet({ freebet: true, status: "lost" })), 0);
  assert.equal(C.profit(bet({ freebet: true, status: "cashout", cashout: 6 })), 6);
  const s = C.summarize([bet({ freebet: true, status: "lost" })]);
  assert.equal(s.staked, 0);
  assert.equal(s.roi, null);
  assert.equal(s.losses, 1);
});

test("combiné : sélection remboursée, demi-gain et cote boostée", () => {
  assert.equal(C.profit(bet({ kind: "combo", odds: 6, legs: [leg(2, "won"), leg(3, "void")] })), 10);
  assert.equal(C.profit(bet({ kind: "combo", odds: 6, legs: [leg(2, "halfwon"), leg(3, "won")] })), 35);
  assert.equal(C.profit(bet({ kind: "combo", odds: 6.6, legs: [leg(2, "won"), leg(3, "won")] })), 56);
  assert.equal(C.comboStatus([leg(2, "lost"), leg(3, "pending")]), "lost");
  assert.equal(C.comboStatus([leg(2, "won"), leg(3, "pending")]), "pending");
  assert.equal(C.comboStatus([leg(2, "void"), leg(3, "void")]), "void");
});

test("synthèse : ROI, réussite, drawdown, série", () => {
  const s = C.summarize([
    bet({ date: "2026-05-01T10:00" }),
    bet({ date: "2026-05-03T10:00", status: "lost" }),
    bet({ date: "2026-05-02T10:00", status: "lost" }),
    bet({ date: "2026-05-04T10:00", status: "void" }),
    bet({ date: "2026-05-05T10:00", status: "pending", stake: 15 }),
  ]);
  assert.equal(s.profit, -10);
  assert.equal(s.staked, 30);
  assert.ok(Math.abs(s.roi + 1 / 3) < 1e-9);
  assert.ok(Math.abs(s.hitRate - 1 / 3) < 1e-9);
  assert.equal(s.drawdown, 20);
  assert.equal(s.streak, -2);
  assert.equal(s.atRisk, 15);
});

test("solde : capital + mouvements + profit − mises en jeu", () => {
  const b = C.balance({ id: "x", capital: 100, moves: [{ amount: 50 }, { amount: -20 }] }, [
    bet({ bankrollId: "x" }), bet({ bankrollId: "x", status: "pending" }), bet({ bankrollId: "y" }),
  ]);
  assert.equal(b.total, 140);
  assert.equal(b.available, 130);
});

test("série mensuelle : mois vides inclus, passage d'année", () => {
  const m = C.monthlySeries([bet({ date: "2026-11-30T23:59" }), bet({ date: "2027-01-01T00:00", status: "lost" })]);
  assert.deepEqual(m.map((x) => [x.month, x.profit, x.total]), [["2026-11", 10, 10], ["2026-12", 0, 10], ["2027-01", -10, 0]]);
});

test("nombres saisis à la française ou à l'anglaise", () => {
  assert.equal(C.parseNum("1,85"), 1.85);
  assert.equal(C.parseNum("1 234,50 €"), 1234.5);
  assert.equal(C.parseNum("1,234.50"), 1234.5);
  assert.ok(Number.isNaN(C.parseNum("abc")));
  assert.ok(Number.isNaN(C.parseNum("")));
});

test("CSV : aller-retour sans perte de profit", () => {
  const list = [
    bet({ event: 'Le "choc"; retour', note: "ligne 1\nligne 2", odds: 1.85 }),
    bet({ status: "cashout", cashout: 12.5, freebet: true, event: "C" }),
    bet({ kind: "combo", odds: 6, legs: [leg(2, "won"), leg(3, "void")] }),
  ];
  const { bets, errors } = C.fromCSV("\ufeff" + C.toCSV(list));
  assert.equal(errors.length, 0);
  assert.deepEqual(bets.map(C.profit), list.map(C.profit));
  assert.deepEqual(bets.map(C.fingerprint), list.map(C.fingerprint));
  assert.equal(bets[0].note, "ligne 1\nligne 2");
});

test("CSV : lignes invalides signalées, colonnes obligatoires", () => {
  const r = C.fromCSV("Date,Odds,Stake,Result\n31/12/2026,1.9,10,won\n31/02/2026,1.9,10,won\n01/01/2026,1.9,10,peut-être");
  assert.equal(r.bets[0].date, "2026-12-31T00:00");
  assert.deepEqual(r.errors.map((e) => e.line), [3, 4]);
  assert.throws(() => C.fromCSV("Date;Sport\n"), /Cote, Mise/);
});

test("répartition par tranche de cote dans l'ordre", () => {
  const r = C.breakdown([bet({ odds: 6 }), bet({ odds: 1.5 }), bet({ odds: 1.49 })], "odds");
  assert.deepEqual(r.map((x) => x.name), ["Moins de 1,50", "1,50 – 1,79", "5,00 et plus"]);
});
