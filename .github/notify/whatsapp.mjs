// Canal WhatsApp (CallMeBot), pour un seul destinataire : le propriétaire du site.
// Reçoit exactement les alertes de la file Firebase (mêmes textes, même moment, mêmes suppressions anti-fuite).
// Aucune information supplémentaire n'est ajoutée : le message reprend le titre, le corps et le lien de l'alerte.
// Ne logue jamais l'URL appelée, le numéro ni la clé.

export const ALL_TYPES = ["link", "maps", "m15", "started", "prev", "soon"];
export const TITLE = "VitaCS Replays";
const API = "https://api.callmebot.com/whatsapp.php";
const list = (s) => String(s || "").split(",").map((x) => x.trim()).filter(Boolean);

// Configuration depuis l'environnement (secrets CALLMEBOT_PHONE / CALLMEBOT_APIKEY, variables CALLMEBOT_TEAMS / CALLMEBOT_TYPES)
export function config(env = process.env) {
  const dryRun = env.CALLMEBOT_DRY_RUN === "true";
  const phone = String(env.CALLMEBOT_PHONE || "").trim(), apikey = String(env.CALLMEBOT_APIKEY || "").trim();
  const teams = list(env.CALLMEBOT_TEAMS); const types = list(env.CALLMEBOT_TYPES).filter((t) => ALL_TYPES.includes(t));
  return {
    enabled: dryRun || !!(phone && apikey),
    dryRun, phone, apikey,
    teams: teams.length ? teams : ["vitality"], // même valeur par défaut que les comptes du site
    types: types.length ? types : ALL_TYPES.slice()
  };
}

export const stateKey = (msg) => "whatsapp:" + msg.key;
export const format = (msg) => "*" + TITLE + "*\n" + msg.body + "\n" + msg.link;

// Alertes à envoyer sur WhatsApp, avec les mêmes règles que pour un compte Firebase qui suivrait cfg.teams :
// type activé, équipe suivie, pas de lien avec la fin d'un match suivi (followedPids), une seule fois par tag+type,
// jamais deux fois (clé d'état whatsapp:<clé de l'alerte>).
export function select(queue, cfg, followedPids, sent) {
  const out = [], done = new Set();
  for (const msg of queue) {
    if (!msg.key || !cfg.types.includes(msg.type)) continue;
    if (!cfg.teams.includes(msg.team)) continue;
    if (msg.prevPid && followedPids.has(msg.prevPid)) continue;
    if (done.has(msg.tag + msg.type)) continue;
    done.add(msg.tag + msg.type);
    if (sent[stateKey(msg)]) continue;
    out.push(msg);
  }
  return out;
}

// Un appel CallMeBot. Renvoie { ok, status, retry } sans jamais exposer l'URL.
async function call(text, cfg, fetchFn, timeoutMs) {
  const qs = new URLSearchParams({ phone: cfg.phone, text, apikey: cfg.apikey });
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetchFn(API + "?" + qs.toString(), { signal: ctl.signal });
    const body = await r.text().catch(() => "");
    // CallMeBot répond parfois 200 avec un message d'erreur (clé invalide, numéro non activé…)
    if (r.ok && !/error|invalid|not (allowed|activated)/i.test(body)) return { ok: true, status: r.status };
    return { ok: false, status: r.status, retry: r.status === 429 || r.status >= 500 };
  } catch (e) {
    // Délai dépassé ou coupure réseau : le message a pu partir, on ne réessaie pas (pas de doublon)
    return { ok: false, status: e.name === "AbortError" ? "délai dépassé" : "erreur réseau", retry: false };
  } finally { clearTimeout(timer); }
}

// Envoi séquentiel, avec un délai entre deux messages. Un seul nouvel essai, et seulement si CallMeBot
// a clairement refusé sans traiter (429 ou 5xx). Ne lève jamais d'exception.
export async function sendAll(msgs, cfg, opts = {}) {
  const fetchFn = opts.fetch || globalThis.fetch, sleep = opts.sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
  const log = opts.log || console.log, delayMs = opts.delayMs ?? 4000, timeoutMs = opts.timeoutMs ?? 10000;
  const stats = { sent: 0, failed: 0 };
  for (let i = 0; i < msgs.length; i++) {
    const msg = msgs[i];
    if (i) await sleep(delayMs);
    if (cfg.dryRun) { log("whatsapp " + msg.type + " : dry-run, non envoyé"); stats.sent++; continue; }
    let res;
    try {
      res = await call(format(msg), cfg, fetchFn, timeoutMs);
      if (!res.ok && res.retry) { await sleep(delayMs * 3); res = await call(format(msg), cfg, fetchFn, timeoutMs); }
    } catch (e) { res = { ok: false, status: "erreur" }; }
    if (res.ok) stats.sent++; else stats.failed++;
    log("whatsapp " + msg.type + " : " + (res.ok ? "envoyé" : "échec") + " (" + res.status + ")");
  }
  return stats;
}

export function testMessage(site) {
  return { type: "test", key: "test", body: "[TEST] Message de test WhatsApp, ce n'est pas une alerte de match", link: site };
}
