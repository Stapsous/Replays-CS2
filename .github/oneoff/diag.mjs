// Diagnostic sans spoiler : chaînes du match et chaîne de la VOD retenue (aucun score, nom ni statut)
const PS = process.env.PANDASCORE_TOKEN;
const ps = async (p) => (await fetch("https://api.pandascore.co" + p, { headers: { Authorization: "Bearer " + PS } })).json();
const tok = (await (await fetch("https://id.twitch.tv/oauth2/token?client_id=" + process.env.TWITCH_CLIENT_ID + "&client_secret=" + process.env.TWITCH_CLIENT_SECRET + "&grant_type=client_credentials", { method: "POST" })).json()).access_token;
const tw = async (p) => (await fetch("https://api.twitch.tv/helix" + p, { headers: { "Client-Id": process.env.TWITCH_CLIENT_ID, Authorization: "Bearer " + tok } })).json();
const out = (s) => console.log("::notice::" + s);
for (const id of [1817145, 1817156]) {
  const [m] = await ps("/csgo/matches?filter[id]=" + id);
  out(id + " sched " + m.scheduled_at + " streams " + (m.streams_list || []).map((s) => s.raw_url + " main=" + s.main + " off=" + s.official + " " + s.language).join(" | "));
}
const v = (await tw("/videos?id=2947703041")).data[0];
out("vod 2947703041 chaine " + v.user_login + " debut " + v.created_at);
for (const login of ["pgl", "pgl_cs2", "pgl2", "pglcs2", "pgl_cs", "pgl_cs2_2"]) {
  const u = (await tw("/users?login=" + login)).data[0];
  if (!u) continue;
  const vids = (await tw("/videos?user_id=" + u.id + "&type=archive&first=4")).data;
  out(login + " : " + vids.map((x) => x.id + " " + x.created_at).join(" | "));
}
