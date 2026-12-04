// Diagnostic sans spoiler : programme du jour (adversaire de Vitality masqué, aucun score ni statut)
const PS = process.env.PANDASCORE_TOKEN;
const ps = async (p) => (await fetch("https://api.pandascore.co" + p, { headers: { Authorization: "Bearer " + PS } })).json();
const out = (s) => console.log("::notice::" + s);
const [m] = await ps("/csgo/matches?filter[id]=1817160");
const all = await ps("/csgo/matches?filter[tournament_id]=" + m.tournament_id + "&per_page=100");
const ch = (x) => ((x.streams_list || []).filter((s) => s.main).map((s) => s.raw_url.split("/").pop()).join(",")) || "?";
for (const x of all.filter((x) => (x.scheduled_at || "").startsWith("2026-12-04")).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))) {
  const vit = (x.opponents || []).some((o) => o.opponent.id === 3455);
  const name = vit ? "Vitality vs ?" : (x.opponents || []).map((o) => o.opponent.acronym || o.opponent.name).join(" vs ");
  out(x.id + " · " + name + " · prévu " + x.scheduled_at.slice(11, 16) + " · début " + (x.begin_at || "-").slice(11, 16) + " UTC · chaîne " + ch(x));
}
