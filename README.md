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
| SMS | Journalisés (console + `/admin/sms`) ; en dev, le code de connexion s'affiche à l'écran | `src/lib/notify.ts` : appeler Brevo/Twilio, passer `SMS_MOCK` à `false` |
| E-mail | Console | `src/lib/notify.ts` : Brevo ou Resend |
| Paiement | Page `/paiement-test` tant que `STRIPE_SECRET_KEY` est vide | Clés Stripe + webhook `checkout.session.completed` → `/api/stripe/webhook` |
| Réponse STOP | `POST /api/sms/inbound?key=SMS_WEBHOOK_SECRET` avec `{ from, text }` | Adapter au format du fournisseur |

## Base de données

Supabase (Paris), schéma dans `supabase/migrations/`. Tout l'accès passe par le serveur avec la clé secrète ; RLS est activée sans politique, donc la clé publique n'ouvre rien.
La réservation des places est atomique (`reserve_seats` verrouille la ligne de la vente) : une commande en attente non expirée *est* la réservation, aucune tâche de nettoyage n'est nécessaire.
