const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const T = require("../teams.js");

test("affiche découpée sans casser les noms composés", () => {
  assert.deepEqual(T.split("Saint-Étienne - Paris SG"), ["Saint-Étienne", "Paris SG"]);
  assert.deepEqual(T.split("Lakers vs Suns"), ["Lakers", "Suns"]);
  assert.equal(T.split("Vainqueur du Tour"), null);
  assert.equal(T.split("Lyon - "), null);
});

test("équipe retrouvée par son sport, sans accents, ou par un autre nom", () => {
  assert.equal(T.find("Paris Saint-Germain", "Football").name, "Paris SG");
  assert.equal(T.find("seville", "Football").name, "Séville");
  assert.equal(T.find("Toulouse", "Rugby").code, "ST");
  assert.equal(T.find("Toulouse", "Football").code, "TFC");
  assert.equal(T.find("Inconnue", "Football"), null);
});

test("données des équipes valides", () => {
  for (const t of Object.values(T.TEAMS).flat()) {
    assert.ok(t.code.length <= 5 && t.colors.length >= 2, t.name);
    if (t.logo) assert.ok(fs.existsSync(`${__dirname}/../logos/${t.logo}`), t.logo);
    for (const c of t.colors) assert.match(c, /^#([0-9a-f]{3}|[0-9a-f]{6})$/, t.name);
  }
});

test("propositions : nul et buts seulement au football", () => {
  assert.equal(T.picks("A", "B", "Football").main.length, 3);
  assert.equal(T.picks("A", "B", "Basketball").main.length, 2);
});

test("effectifs : rattachés à une équipe connue, quatre lignes de joueurs", () => {
  for (const [name, lines] of Object.entries(require("../players-data.js"))) {
    assert.ok(T.find(name, "Football"), name);
    assert.equal(lines.length, 4, name);
    assert.ok(lines.flat().length >= 11, name);
  }
  assert.ok(T.squad("Real Madrid", "Football")[3].includes("Kylian Mbappé"));
  assert.equal(T.squad("Lakers", "Basketball"), null);
});
