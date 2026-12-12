# Alertes WhatsApp (CallMeBot)

Copie des alertes push sur WhatsApp, pour le seul propriétaire du site. Mêmes textes, même moment, mêmes
suppressions anti-spoiler que les notifications Firebase. Sans les secrets ci-dessous, rien n'est envoyé.

## Activer CallMeBot

1. Ajouter à ses contacts le numéro du bot indiqué sur https://www.callmebot.com/blog/free-api-whatsapp-messages/
2. Lui envoyer sur WhatsApp exactement : `I allow callmebot to send me messages`
3. Noter l'APIKEY reçue en réponse.

## Configurer GitHub (Settings > Secrets and variables > Actions)

Onglet **Secrets** :
- `CALLMEBOT_PHONE` : numéro WhatsApp au format international, ex. `+33612345678`
- `CALLMEBOT_APIKEY` : la clé reçue du bot

Onglet **Variables** (facultatives) :
- `CALLMEBOT_TEAMS` : slugs des équipes, séparés par des virgules (ceux de `data/teams.json`). Défaut : `vitality`
- `CALLMEBOT_TYPES` : types d'alerte parmi `link,maps,m15,started,prev,soon`. Défaut : les 6

## Tester

Actions > Automatisation > Run workflow, cocher `whatsapp_test`. Un seul message, marqué `[TEST]`, sans lien avec un match.

Tests du code, sans envoi réel : `node --test .github/notify/whatsapp.test.mjs`.
Simulation complète sans réseau CallMeBot : variable d'environnement `CALLMEBOT_DRY_RUN=true`.
