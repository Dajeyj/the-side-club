# The Side Club

Club privé de places de dernière minute. Les salariés des CE partenaires et les clients de l'agence s'inscrivent par un lien d'invitation et choisissent leurs sports et leurs villes. Quand des places premium se libèrent 24 à 72 h avant un événement, ils reçoivent un SMS et achètent en quelques minutes. L'agence reste le vendeur et émet les billets avec ses outils habituels.

Site : **https://theside.club**
Spécification : « Club dernière minute – MVP : produit et specs » (Claude Docs).

| Qui | Adresse | Accès |
| --- | --- | --- |
| Visiteur | https://theside.club | Page d'accueil publique |
| Futur membre | `https://theside.club/rejoindre/<code>` | Lien d'invitation propre à chaque CE ou fichier client |
| Membre | https://theside.club/connexion | Numéro de mobile + code reçu par SMS |
| Agence (opérateur) | https://theside.club/admin/connexion | E-mail + mot de passe |

---

## 1. Côté membre

### Rejoindre le club
1. Le membre reçoit de son CE (ou de l'agence) un lien du type `https://theside.club/rejoindre/9eHZJtTm`. Sans ce lien, on ne peut pas s'inscrire : le club est sur invitation.
2. Il saisit prénom, nom, mobile, e-mail (facultatif, pour les confirmations) et coche le consentement aux SMS. La case n'est jamais pré-cochée ; sans elle, l'inscription est refusée.
3. Il reçoit un code à 6 chiffres par SMS (valable 10 min, 5 essais, 3 codes maximum par quart d'heure).
4. Il arrive sur **Vos envies** : sports, villes, événements à venir. C'est ce qui décide des SMS qu'il recevra.

Le membre est rattaché au canal de son lien d'invitation : c'est ce qui permet de mesurer le pilote CE par CE.

### Se connecter
https://theside.club/connexion → numéro de mobile → code SMS. La session dure 30 jours. Seuls les numéros déjà membres reçoivent un code.

### Acheter
1. Le SMS contient un lien personnel (`https://theside.club/s/…`) : le clic est enregistré, puis le membre arrive sur la vente (après connexion si besoin). Il peut aussi passer par **Ventes en cours**.
2. La page de vente montre la date, le lieu, la catégorie, le prix, le compte à rebours et les places restantes, rafraîchies toutes les 5 s et dessinées comme une rangée de sièges.
3. Il choisit le nombre de places (4 maximum par membre et par vente, réglable) et, si les billets sont nominatifs, le nom de chaque porteur.
4. **Réserver et payer** bloque les places 10 min (réglable) et ouvre le paiement par carte Stripe.
5. Paiement accepté → commande confirmée, SMS + e-mail de confirmation. Les billets sont ensuite envoyés par l'agence.

Si le paiement arrive après l'expiration de la réservation et que les places sont parties entre-temps, la commande est annulée et **remboursée automatiquement**, avec un SMS d'excuse.

### Mon compte
https://theside.club/compte : historique des achats, modification des préférences, et **Ne plus recevoir d'alertes** (désinscription en un clic, réactivable). Répondre STOP à un SMS d'alerte désinscrit aussi (à valider en conditions réelles, voir la liste de la fin).

---

## 2. Côté agence (back-office)

### Accès
https://theside.club/admin/connexion. Après 5 mots de passe erronés en 15 minutes, l'adresse est bloquée 15 minutes.

Les opérateurs se gèrent dans l'onglet **Opérateurs** : ajouter un compte avec un mot de passe initial (à transmettre par un autre canal que l'e-mail), retirer un accès. On ne peut retirer ni son propre compte ni le dernier. Chacun change son propre mot de passe en bas de ce même onglet (ou en cliquant sur son e-mail en haut du back-office) : mot de passe actuel, puis le nouveau deux fois. Le tout premier compte, ou un mot de passe oublié, se règle en ligne de commande depuis le dossier du projet :

```powershell
node --env-file=.env.local scripts/create-operator.mjs prenom@agence.fr "un-mot-de-passe-de-10-caracteres-ou-plus"
```

La même commande réinitialise le mot de passe d'un compte existant.

### Menu

| Onglet | À quoi il sert |
| --- | --- |
| **Tableau de bord** | Le chiffre d'affaires et les indicateurs, par canal et par vente, sur 7 jours, 30 jours, 3 mois ou depuis le début (voir plus bas) |
| **Événements** | Les matchs et spectacles (nom, sport, lieu, ville, date, billets nominatifs ou non) ; chaque événement a sa fiche avec l'aperçu membre et ses ventes |
| **Ventes** | Créer une vente, la publier, envoyer l'alerte, suivre les commandes |
| **Canaux** | Un lien d'invitation par CE, entreprise ou fichier client, avec son audience, et le lien de sa vue relais |
| **SMS** | Le journal de tous les SMS envoyés et leur statut (envoyé, échec) |
| **Règles** | Places max par membre, durée de réservation, plafond de SMS par semaine, délai de la relance automatique |
| **Opérateurs** | Les comptes de l'agence qui ont accès au back-office |

### Déroulé d'une vente

```
 Créer l'événement ─► Créer la vente ─► Publier ─► Envoyer l'alerte SMS ─► Ventes en direct ─► Émettre les billets
   (Événements)        (brouillon)                  (ciblage automatique)    (suivi, export CSV)    (outil de l'agence)
```

1. **Inviter** (une fois par partenaire) : *Canaux* → nom du CE, type, audience (nombre de salariés qui recevront le lien). Le lien d'invitation s'affiche ; le CE le diffuse. Envoyez aussi au CE (à lui seul) le lien de sa **vue relais** : il y voit en direct le nombre de salariés inscrits, ceux des 30 derniers jours et le taux d'inscription, jamais leurs noms.
2. **Créer l'événement** : *Événements* → nom, sport, lieu, ville, date et heure (heure de Paris), billets nominatifs ou non.
3. **Créer la vente** : *Ventes* → événement, catégorie (ex. « Catégorie 1 tribune Sud »), prix membre par place, nombre de places, fin de vente, description, visuel (URL d'une image ; sans visuel, le terrain du sport est dessiné). La vente est créée **en brouillon**, invisible des membres. *Aperçu membre* permet de la voir. Cochez *Vente d'hospitalité* pour une loge ou un salon : elle est signalée en laiton aux membres (couleur réservée à l'hospitalité).
4. **Publier** : la vente apparaît dans *Ventes en cours* pour tous les membres.
5. **Envoyer l'alerte** : la page de la vente indique combien de membres sont ciblables. Le ciblage est automatique :
   - membres actifs ayant consenti aux SMS,
   - dont un sport, une ville ou un événement suivi correspond à la vente,
   - qui n'ont pas atteint le plafond hebdomadaire de SMS,
   - qui n'ont pas déjà été alertés pour cette vente,
   - optionnellement limités à certains canaux (aucun coché = tous).

   Le texte est modifiable. Il doit contenir `{lien}` (remplacé par le lien personnel de chaque membre) et `STOP au [STOP_CODE]` (remplacé par Brevo par son numéro de désinscription, obligatoire pour un SMS commercial). Au-delà de 160 caractères, le SMS est facturé double. L'envoi est **bloqué hors du lundi au samedi, 8 h–20 h, et les jours fériés nationaux**.
6. **Suivre** : places vendues, disponibles, chiffre d'affaires, clics, conversion, délai de vente, puis la liste des commandes payées avec les porteurs.
7. **Émettre les billets** : *Exporter (CSV)* donne une ligne par billet (porteur, acheteur, mobile, e-mail, montant), lisible directement dans Excel. Une fois les billets envoyés par l'outil de l'agence, *Marquer émis* sur chaque commande.
8. **Relance automatique** : si la vente a encore des places X heures avant sa fin (6 h par défaut, réglable dans *Règles*, 0 pour désactiver), un SMS « plus que N places » part une seule fois aux membres déjà alertés qui n'ont pas acheté, dans la limite du plafond hebdomadaire et des horaires d'envoi. Elle apparaît comme un envoi de la vente et compte dans ses indicateurs.
9. **Clôturer** : la vente se ferme seule à l'heure de fin ou quand tout est vendu ; *Clôturer maintenant* l'arrête plus tôt.

### Tableau de bord
En tête, le chiffre d'affaires récupéré et sa courbe cumulée (survol : chaque commande) ; sur une période, l'écart avec la période précédente de même durée. Puis :
- les six indicateurs du pilote (détail ci-dessous) ;
- **Ce que disent les chiffres** : des constats calculés, affichés seulement quand les données les soutiennent : rentabilité des SMS (coût estimé à 0,045 € le SMS), vitesse d'écoulement, meilleur créneau d'envoi, sport porteur et sport faible, canal le plus rentable par inscrit ;
- du SMS à l'achat, vitesse d'écoulement sur 12 h, créneaux d'envoi (jour × moment, les cases avec trop peu d'envois en gris), chiffre d'affaires par sport ;
- **En ce moment** : les ventes ouvertes, places restantes et fin de vente ;
- par CE et canal, puis par vente : tableaux triables d'un clic sur une colonne, en-tête fixe au défilement.

Chaque canal a son tableau de bord (*Canaux* → nom du canal) : son chiffre d'affaires, ses inscriptions dans le temps, l'engagement de ses membres comparé au club, leurs sports préférés, ses achats par vente, et ses deux liens (invitation et vue relais).

### Indicateurs du pilote

| Indicateur | Calcul |
| --- | --- |
| Taux d'inscription | Inscrits ÷ audience déclarée du canal |
| Clic SMS | Membres ayant cliqué ÷ SMS envoyés |
| Conversion des clics | Membres ayant payé après avoir cliqué le SMS ÷ membres ayant cliqué |
| Écoulement | Places vendues ÷ places proposées |
| Délai de vente | Du premier SMS à la dernière place vendue (ventes complètes seulement) |
| Revenu récupéré | Chiffre d'affaires des commandes payées |
| Désinscription à 48 h | Membres désinscrits dans les 48 h suivant un envoi ÷ SMS envoyés (indicateur de garde) |

Sur une période, le tableau ne garde que les ventes dont la fin tombe dans la période, les SMS envoyés et les commandes payées sur la période ; la colonne *Nouveaux* compte les inscriptions de chaque canal. L'audience et les désinscrits restent cumulés.

### Rembourser
- **Une commande** : dans la liste des commandes de la vente, *Rembourser* puis *Confirmer le remboursement*. La carte est remboursée via Stripe, l'acheteur est prévenu par SMS et e-mail.
- **Un événement annulé** : en bas de la page de la vente, *Événement annulé ?* Cocher la confirmation puis *Annuler la vente et rembourser*. La vente passe en « annulée » (elle ne peut plus être republiée), chaque commande payée est remboursée et chaque acheteur prévenu. Un paiement en cours à ce moment-là est remboursé automatiquement à son arrivée.

---

### Membres et CRM (lot 2 de la spec)
- **Membres** (F18) : statistiques de la sélection en haut, filtres à gauche (canal, sport, ville, événement suivi, statut, consentements, achats, réactivité, date d'inscription), liste triable au centre et fiche de chaque membre (préférences, consentements datés, alertes, achats). Un filtre s'enregistre comme **segment**, que l'on peut choisir au moment d'envoyer une alerte. *Exporter les chiffres* donne un CSV sans aucun nom. À la demande d'un membre, la fiche permet de le désinscrire ou de supprimer son compte.
- **Droits d'accès** : à la création d'un opérateur, choisir *Équipe du club* (tout, fiches comprises) ou *Agence partenaire* (statistiques, segments et export, jamais de liste nominative).
- **Demande** (F21, F22) : les rendez-vous attendus par les membres face aux places proposées, l'intérêt par sport et par ville, et le signal par entreprise (membres actifs, rendez-vous attendus, acheteurs, chiffre d'affaires). Toujours agrégé.
- **Côté membre** : double consentement à l'inscription (alertes, puis offres des partenaires officiels en case non cochée, liste sur `/partenaires`), chaque accord ou retrait horodaté (F16) ; dans *Mon compte*, consentements modifiables, téléchargement de ses données et suppression du compte (F17) ; page **À venir** pour se signaler sur un événement avant toute vente (F20).
- **Avant-premières** (F19) : à la création d'une vente, choisir *Avant-première* pour un package vendu à l'avance, réservé au club. Le texte d'alerte proposé s'adapte.
- **Partenaires officiels** : ils se gèrent dans *Règles*.
- **Purge des inactifs** (F23) : un membre sans clic, achat, connexion ni changement de consentement depuis 12 mois (réglable dans *Règles*, 0 pour jamais) est supprimé comme à sa demande, une fois par jour, sauf s'il a des billets pour un événement à venir. *Règles* indique combien seraient concernés au prochain passage.

---

## 3. Règles métier

- Premier arrivé, premier servi. Le stock affiché baisse en temps réel.
- Réservation atomique : deux membres ne peuvent jamais payer la même place, même s'ils cliquent à la même seconde.
- Places bloquées pendant le paiement (10 min), remises en vente automatiquement ensuite.
- 4 places maximum par membre et par vente.
- Aucun prix barré ni pourcentage de remise : le discours est « accès membres ».
- Billets nominatifs : le nom de chaque porteur est obligatoire quand l'événement l'exige.
- Pas de rétractation sur un événement daté ; remboursement si l'événement est annulé.
- Les SMS sont convertis à l'alphabet SMS standard (« – » devient « - », « ê » devient « e ») pour tenir en 160 caractères.

---

## 4. Services et comptes

| Service | Rôle | Où |
| --- | --- | --- |
| Hostinger (offre Business) | Héberge l'app Node.js, le domaine `theside.club`, ses DNS et la boîte `bonjour@theside.club` | hPanel |
| Supabase (projet `the-side-club`, Paris) | Base de données | supabase.com |
| Stripe (compte « The Side Club », **mode test**) | Paiement par carte, remboursements | dashboard.stripe.com |
| Brevo | SMS (codes, alertes, confirmations) et e-mails de confirmation depuis `bonjour@theside.club` | app.brevo.com |

Les clés de ces services sont dans `.env.local` (jamais dans git) et dans les variables d'environnement du site sur Hostinger.

**DNS de theside.club** : la zone contient à la fois les enregistrements e-mail de Hostinger (MX, SPF, DKIM `hostingermail-*`) et ceux de Brevo (`brevo-code`, DKIM `brevo1` et `brevo2`, DMARC). Si la configuration e-mail est modifiée dans hPanel, vérifier que les enregistrements Brevo sont toujours présents : sans eux, les e-mails de l'app partent non signés.

---

## 5. Technique

### Pile
Next.js 16 (App Router, actions serveur), Supabase (PostgreSQL), Stripe Checkout, Brevo, hébergement Node.js Hostinger.

### Démarrer en local
```powershell
npm install
npm run dev
```
Puis http://localhost:3000. `.env.local` doit contenir les variables listées dans `.env.example`. Sans clé Brevo, les SMS sont simulés et le code de connexion s'affiche à l'écran ; sans clé Stripe, le paiement est simulé (`/paiement-test`).

Pour tester un paiement Stripe en local, garder ouverte la redirection des webhooks :
```powershell
stripe.cmd listen --events checkout.session.completed --forward-to localhost:3000/api/stripe/webhook
```
Carte de test : `4242 4242 4242 4242`, date future, code au choix.

### Données de démo
Pour présenter le tableau de bord, un script crée 90 jours d'activité fictive : 5 canaux, environ 1 000 membres, 17 ventes, 4 000 SMS et 250 commandes. Les dates sont recalées sur le jour du lancement ; relancez-le la veille d'une démo.

```powershell
npm run demo:seed
```

```powershell
npm run demo:purge
```

`demo:seed` efface la démo précédente puis la recrée ; `demo:purge` l'efface seulement. Tout est marqué « démo » en base : ces membres ne reçoivent jamais de SMS, et aucune vraie donnée n'est touchée. **Ne pas lancer pendant le pilote** : les chiffres fictifs s'ajouteraient aux vrais.

### Tests
```powershell
npm test
```

### Déployer
L'app est construite par Hostinger à partir d'une archive du dépôt git (sans `node_modules` ni secrets) :
1. `git archive --format=zip -o theside-club.zip HEAD`
2. Envoyer l'archive dans `public_html` du site theside.club, puis lancer un build Node.js (Next.js, Node 24, `npm run build`, sortie `.next`). Ces deux étapes se font depuis hPanel ou par l'API Hostinger.

Le code est aussi sur GitHub (`Dajeyj/the-side-club`, branche `main`, privé). Une fois GitHub relié au site dans hPanel (*Sites web → theside.club → Gérer → Avancé → Git*), chaque `git push` sur `main` reconstruit le site, et l'archive n'est plus nécessaire.

Le build utilise webpack (`next build --webpack`) et une config en JavaScript (`next.config.mjs`) : le compilateur natif de Next.js ne fonctionne pas sur les serveurs Hostinger (glibc trop ancienne).

### Tâche planifiée (relances)
La relance automatique passe par `GET /api/cron/relances`, protégée par la variable `CRON_SECRET`. Sur Hostinger, une tâche planifiée l'appelle toutes les 15 minutes (hPanel → Avancé → Tâches Cron) :

```
curl -s -H "Authorization: Bearer <CRON_SECRET>" https://theside.club/api/cron/relances
```

La purge des membres inactifs passe par `GET /api/cron/purge`, avec le même secret, une fois par jour :

```
curl -s -H "Authorization: Bearer <CRON_SECRET>" https://theside.club/api/cron/purge
```

### Base de données
Schéma dans `supabase/migrations/`, à appliquer dans l'ordre. L'app accède à la base uniquement côté serveur, avec la clé secrète ; RLS est activée sans politique, donc la clé publique n'ouvre rien. Une commande en attente non expirée **est** la réservation : aucune tâche de nettoyage n'est nécessaire.

### Organisation du code
| Dossier | Contenu |
| --- | --- |
| `src/app/(club)/` | Pages membres : ventes, vente, paiement test, commande, compte, préférences |
| `src/app/admin/` | Back-office |
| `src/app/relais/` | Vue relais des CE (lien privé, chiffres seulement) |
| `src/app/actions/` | Actions serveur (connexion, achat, back-office) |
| `src/app/api/` | Stock en direct, webhook Stripe, webhook SMS (STOP), relances |
| `src/lib/` | Base, session, codes SMS, envois Brevo, paiement, formats |
| `src/components/` | Formulaires, page de vente en direct, terrains dessinés |
| `scripts/` | Création des comptes opérateurs |

---

## 6. Avant d'ouvrir le pilote

- [ ] Effacer la démo (`npm run demo:purge`) et les données de test (membres fictifs, commandes de test).
- [x] Créer les comptes opérateurs de l'agence et supprimer le compte de test.
- [ ] Passer Stripe en mode réel avec le compte de l'agence, puis recréer le webhook vers `https://theside.club/api/stripe/webhook`.
- [ ] Tester une réponse STOP réelle à un SMS d'alerte.
- [ ] Faire valider par un juriste les textes (consentement, SMS, conditions de vente de l'agence).
- [ ] Créer les canaux des CE pilotes et leur envoyer leur lien d'invitation.
