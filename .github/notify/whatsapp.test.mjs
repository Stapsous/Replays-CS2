// Tests du canal WhatsApp, sans aucun envoi réel (fetch simulé). Lancer : node --test .github/notify/
import test from "node:test";
import assert from "node:assert/strict";
import * as wa from "./whatsapp.mjs";

const CFG = { enabled: true, dryRun: false, phone: "+33600000000", apikey: "k", teams: ["vitality"], types: wa.ALL_TYPES.slice() };
const msg = (o = {}) => ({ type: "m15", body: "Un match Vitality commence dans 15 min", link: "https://x/", tag: "vitality-match-1", team: "vitality", key: "m15:1", ...o });
const noSleep = async () => {};
function mockFetch(responses) {
  const calls = [];
  const fn = async (url) => { calls.push(url); const r = responses[Math.min(calls.length - 1, responses.length - 1)]; if (r instanceof Error) throw r; return { ok: r.status < 300, status: r.status, text: async () => r.body || "Message queued" }; };
  fn.calls = calls; return fn;
}

test("secrets absents : canal désactivé", () => {
  assert.equal(wa.config({}).enabled, false);
  assert.equal(wa.config({ CALLMEBOT_PHONE: "+33" }).enabled, false);
  const c = wa.config({ CALLMEBOT_PHONE: "+33", CALLMEBOT_APIKEY: "k" });
  assert.equal(c.enabled, true); assert.deepEqual(c.teams, ["vitality"]); assert.deepEqual(c.types, wa.ALL_TYPES);
});

test("variables : équipes et types filtrés", () => {
  const c = wa.config({ CALLMEBOT_PHONE: "1", CALLMEBOT_APIKEY: "k", CALLMEBOT_TEAMS: "vitality, envy", CALLMEBOT_TYPES: "link,maps,bidon" });
  assert.deepEqual(c.teams, ["vitality", "envy"]); assert.deepEqual(c.types, ["link", "maps"]);
});

test("envoi réussi simulé : URL encodée, format titre / corps / lien", async () => {
  const f = mockFetch([{ status: 200 }]), logs = [];
  const st = await wa.sendAll([msg()], CFG, { fetch: f, sleep: noSleep, log: (l) => logs.push(l) });
  assert.deepEqual(st, { sent: 1, failed: 0 });
  const u = new URL(f.calls[0]);
  assert.equal(u.searchParams.get("text"), "*VitaCS Replays*\nUn match Vitality commence dans 15 min\nhttps://x/");
  assert.equal(u.searchParams.get("phone"), "+33600000000");
  assert.ok(logs.every((l) => !l.includes("33600000000") && !l.includes("apikey") && !l.includes("callmebot.com")));
});

test("erreur HTTP 500 : un seul nouvel essai", async () => {
  const f = mockFetch([{ status: 500 }, { status: 500 }]);
  const st = await wa.sendAll([msg()], CFG, { fetch: f, sleep: noSleep, log: () => {} });
  assert.deepEqual(st, { sent: 0, failed: 1 }); assert.equal(f.calls.length, 2);
});

test("erreur 400 ou réponse d'erreur en 200 : pas de nouvel essai", async () => {
  const f = mockFetch([{ status: 400 }]);
  assert.deepEqual(await wa.sendAll([msg()], CFG, { fetch: f, sleep: noSleep, log: () => {} }), { sent: 0, failed: 1 });
  assert.equal(f.calls.length, 1);
  const g = mockFetch([{ status: 200, body: "APIKey is invalid" }]);
  assert.deepEqual(await wa.sendAll([msg()], CFG, { fetch: g, sleep: noSleep, log: () => {} }), { sent: 0, failed: 1 });
  assert.equal(g.calls.length, 1);
});

test("délai dépassé ou coupure réseau : pas de nouvel essai (le message a pu partir)", async () => {
  const e = new Error("abort"); e.name = "AbortError";
  const f = mockFetch([e]);
  assert.deepEqual(await wa.sendAll([msg()], CFG, { fetch: f, sleep: noSleep, log: () => {} }), { sent: 0, failed: 1 });
  assert.equal(f.calls.length, 1);
});

test("doublon évité : clé whatsapp: déjà notée, ou même tag+type dans la file", () => {
  const q = [msg(), msg({ key: "m15:1-bis" })];
  assert.equal(wa.select(q, CFG, new Set(), {}).length, 1);
  assert.equal(wa.select([msg()], CFG, new Set(), { "whatsapp:m15:1": 123 }).length, 0);
});

test("ancienne alerte non renvoyée : seule la file du passage est lue, sans clé rien ne part", () => {
  // La file ne contient que les alertes nouvelles du passage (logique existante de notify.mjs) ;
  // une entrée sans clé d'état n'est jamais envoyée.
  assert.equal(wa.select([msg({ key: undefined })], CFG, new Set(), {}).length, 0);
});

test("filtres : équipe non suivie, type désactivé, fin d'un match suivi", () => {
  assert.equal(wa.select([msg({ team: "envy" })], CFG, new Set(), {}).length, 0);
  assert.equal(wa.select([msg()], { ...CFG, types: ["link"] }, new Set(), {}).length, 0);
  assert.equal(wa.select([msg({ type: "prev", prevPid: 42 })], CFG, new Set([42]), {}).length, 0);
  assert.equal(wa.select([msg({ type: "prev", prevPid: 42 })], CFG, new Set([7]), {}).length, 1);
  assert.equal(wa.select([msg({ type: "test", team: "*" })], CFG, new Set(), {}).length, 0);
});

test("vrai match et leurre traités à l'identique", async () => {
  // Les alertes d'un leurre sont produites par le même code que celles d'un vrai match : même forme, aucun champ en plus
  const real = msg({ tag: "vitality-match-1", key: "start:1", type: "started", body: "Un match Vitality a commencé" });
  const decoy = msg({ tag: "vitality-match-2", key: "start:2", type: "started", body: "Un match Vitality a commencé" });
  const sel = wa.select([real, decoy], CFG, new Set(), {});
  assert.equal(sel.length, 2);
  assert.equal(wa.format(sel[0]), wa.format(sel[1]));
  const f = mockFetch([{ status: 200 }]);
  assert.deepEqual(await wa.sendAll(sel, CFG, { fetch: f, sleep: noSleep, log: () => {} }), { sent: 2, failed: 0 });
});

test("dry-run : aucun appel réseau", async () => {
  const f = mockFetch([{ status: 200 }]);
  const c = wa.config({ CALLMEBOT_DRY_RUN: "true" });
  assert.equal(c.enabled, true);
  assert.deepEqual(await wa.sendAll([msg()], c, { fetch: f, sleep: noSleep, log: () => {} }), { sent: 1, failed: 0 });
  assert.equal(f.calls.length, 0);
});

test("aucune mention de leurre dans le code d'envoi", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("./whatsapp.mjs", import.meta.url), "utf8");
  assert.ok(!/decoy|leurre/i.test(src));
});
