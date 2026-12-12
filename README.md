# The Side Club — MVP

Club privé de places de dernière minute : les membres, invités par leur CE ou l'agence, reçoivent un SMS quand une vente flash correspond à leurs préférences, et achètent en quelques minutes.

Spécification : « Club dernière minute – MVP : produit et specs » (Claude Docs).

## Démarrer

1. `npm install`
2. Renseigner `.env.local` (modèle : `.env.example`). Indispensable : `SUPABASE_SECRET_KEY`
   (Supabase > projet *the-side-club* > Project Settings > API Keys > Secret keys).
3. Créer un compte opérateur :
   `node --env-file=.env.local scripts/create-operator.mjs vous@agence.fr "mot-de-passe-long"`
4. `npm run dev` puis http://localhost:3000/admin/connexion

## Parcours

- **Opérateur** (`/admin`) : créer un canal (lien d'invitation), un événement, une vente ; publier ; envoyer l'alerte SMS ; suivre les commandes, marquer les billets émis, exporter en CSV ; tableau de bord du pilote ; règles (places max, durée de réservation, plafond SMS).
- **Membre** : `/rejoindre/<code>` → code SMS → préférences → `/ventes` → achat → confirmation ; `/compte` pour l'historique et la désinscription.

## Ce qui est simulé

| Brique | État | Pour brancher |
| --- | --- | --- |
| SMS | Brevo dès que `BREVO_API_KEY` est renseignée ; sinon journalisés (console + `/admin/sms`) et, en dev, code de connexion affiché à l'écran | Clé API Brevo + crédits SMS |
| E-mail | Brevo si `BREVO_API_KEY` et `BREVO_SENDER_EMAIL` (expéditeur validé) ; sinon console | Valider l'expéditeur dans Brevo |
| Paiement | Page `/paiement-test` tant que `STRIPE_SECRET_KEY` est vide | Clés Stripe + webhook `checkout.session.completed` → `/api/stripe/webhook` |
| Réponse STOP | Webhook Brevo envoyé à `/api/sms/inbound?key=SMS_WEBHOOK_SECRET` | `SMS_WEBHOOK_SECRET` + app déployée sur une URL publique |

Les SMS sont convertis à l'alphabet SMS standard (« – » → « - », « ê » → « e »…) pour rester à 160 caractères par SMS. Les alertes contiennent `STOP au [STOP_CODE]`, que Brevo remplace par son numéro de désinscription ; elles ne partent que du lundi au samedi, 8 h–20 h.

Tests : `npm test`.

## Base de données

Supabase (Paris), schéma dans `supabase/migrations/`. Tout l'accès passe par le serveur avec la clé secrète ; RLS est activée sans politique, donc la clé publique n'ouvre rien.
La réservation des places est atomique (`reserve_seats` verrouille la ligne de la vente) : une commande en attente non expirée *est* la réservation, aucune tâche de nettoyage n'est nécessaire.
