// Envoi manuel d'un message WhatsApp de test (workflow « Automatisation », case « whatsapp_test »).
// Jamais lancé automatiquement. N'utilise ni Firebase ni l'état des alertes.
import * as whatsapp from "./whatsapp.mjs";
const cfg = whatsapp.config();
if (!cfg.enabled) { console.log("::warning::WhatsApp : secrets CALLMEBOT_PHONE / CALLMEBOT_APIKEY absents, test non envoyé"); process.exit(0); }
const st = await whatsapp.sendAll([whatsapp.testMessage("https://stapsous.github.io/Replays-CS2/")], cfg);
console.log("::notice::WhatsApp test · envoyés " + st.sent + " · échecs " + st.failed);
