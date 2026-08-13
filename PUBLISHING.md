# Publier Annota sur le Chrome Web Store

Tout ce qu'il faut copier-coller dans le Developer Dashboard au moment de la publication. Rien ici n'est exécuté par l'extension — c'est de la documentation pour toi.

## 1. Politique de confidentialité (obligatoire)

Voir `PRIVACY.md`. Il faut une **URL publique** :
- Le plus simple : push ce repo sur un GitHub public, et utilise l'URL du fichier rendu (`https://github.com/<toi>/web-annotator/blob/main/PRIVACY.md`) comme "Privacy policy URL" dans le dashboard.
- Alternative : coller le contenu sur une page de ton site perso si tu en as un.

⚠️ Avant de publier, remplace `[votre-email-à-renseigner]` / `[your-email-to-fill-in]` par une vraie adresse.

## 2. Justifications de permissions (obligatoire, champ texte par permission)

À coller dans le dashboard, section "Permissions justification" :

**`host_permissions: <all_urls>`**
> Annota est un outil d'annotation web générique : l'utilisateur doit pouvoir sélectionner du texte et voir un surlignage sur n'importe quel site qu'il visite de son propre chef. Aucune donnée de navigation n'est collectée ni transmise ; tout reste stocké localement.

**`storage`**
> Sauvegarde locale (chrome.storage.local) des annotations créées par l'utilisateur — texte sélectionné, note, catégorie, importance — pour qu'elles persistent entre les sessions. Ces données ne quittent jamais l'appareil.

**`downloads`**
> Permet à l'utilisateur de télécharger, sur action explicite (clic sur "Exporter"), un fichier JSON contenant ses propres annotations. Aucun téléchargement automatique.

**`sidePanel`**
> Affiche le panneau latéral où l'utilisateur consulte, modifie et exporte ses annotations pour la page active.

**`webNavigation`**
> Détecte les changements d'URL dans les applications à page unique (SPA) pour réafficher les bonnes annotations sans recharger la page. Aucun historique de navigation stocké ou transmis.

## 3. Fiche store

**Catégorie recommandée :** Productivité (public plus large, plus de volume de recherche). Alternative : Outils de développement, si tu préfères cibler spécifiquement les devs/agences plutôt que le grand public.

**Titre** (= `appName` dans `_locales`, déjà mis à jour) :
- FR : Annota – Annotation & Notes Web pour IA
- EN : Annota – Web Annotation & Notes for AI

**Description courte** (= `appDescription`, déjà mis à jour, <132 caractères) :
- FR : Surlignez et commentez n'importe quel site, puis exportez vos notes pour les donner à une IA. 100% local, rien n'est envoyé.
- EN : Highlight and comment on any website, then export your notes for AI-assisted fixes. 100% local — nothing leaves your device.

**Description longue** (champ séparé dans le dashboard, pas dans le code) :

> FR —
> Annota transforme n'importe quelle page web en espace de relecture : sélectionnez un texte, ajoutez une remarque, un type (contenu, bug visuel, suggestion, question) et une importance (mineur, important, bloquant), puis exportez tout en un clic.
>
> Conçu pour les développeurs, agences et équipes qui font relire un site (le leur ou celui d'un client) et veulent transformer les retours en tickets exploitables — notamment par un assistant IA (Claude, GPT...) capable de retrouver le texte concerné dans le vrai code source grâce au contexte exporté (sélecteur CSS + texte avant/après).
>
> - Surlignage qui ne modifie jamais la page visitée
> - Notes structurées : titre, type, description, remplacement suggéré, importance
> - Export JSON et Markdown, prêt à donner à une IA
> - Fonctionne en français et en anglais selon la langue de votre navigateur
> - 100% local : aucune donnée n'est envoyée à un serveur, aucun compte requis
>
> EN —
> Annota turns any web page into a review space: select some text, add a remark, a type (content, visual bug, suggestion, question) and an importance level (minor, important, blocking), then export everything in one click.
>
> Built for developers, agencies and teams reviewing a site (their own or a client's) who want to turn feedback into actionable tickets — especially for an AI assistant (Claude, GPT...) that can locate the referenced text in the real source code using the exported context (CSS selector + surrounding text).
>
> - Highlighting that never modifies the page you're visiting
> - Structured notes: title, type, description, suggested replacement, importance
> - JSON and Markdown export, ready to hand to an AI
> - Works in French and English based on your browser language
> - 100% local: no data ever sent to a server, no account required

## 4. Assets visuels à préparer

- Icône 128×128 : ✅ déjà fait (`icons/icon128.png`)
- 1 à 5 captures d'écran réelles, **1280×800** (ou 640×400) — montrer : sélection + popover, side panel avec plusieurs notes, export
- Tuile promo petite **440×280** (obligatoire)
- Tuile marquee **1400×560** (optionnelle, utile si Google met en avant l'extension)

## 5. Avant de soumettre

- [ ] Remplacer l'email placeholder dans `PRIVACY.md`
- [ ] Héberger `PRIVACY.md` à une URL publique
- [ ] Captures d'écran réelles (pas de mockup)
- [ ] Vérifier que le compte développeur Chrome Web Store est créé (frais unique ~5 USD)
- [ ] Une fois publié : demander à quelques premiers utilisateurs (ex. ta compagne) un avis 5 étoiles — ça compte beaucoup au lancement
