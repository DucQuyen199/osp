# OSP Suite

**Langue :** [Tiếng Việt](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [日本語](README.ja.md) · [Français](README.fr.md) · [Index de la documentation](docs/i18n/README.md)

Suite modulaire de gestion d’entreprise pour l’ERP, le CRM, la comptabilité, les RH, le stock, le POS, le commerce en ligne et plus encore, dans **22 secteurs**. Chaque contexte délimité possède son propre code et ses limites dans un monolithe modulaire Rust. L’ensemble fonctionne comme une seule application sur un PostgreSQL partagé ; les flux intermodules sont coordonnés par des événements au sein de la même transaction.

| | |
|---|---|
| Modules | 51 (cœur, ventes, chaîne logistique, finance, RH, opérations, plateforme, secteurs) |
| Types de données · événements | 210 · 963 |
| Flux intermodules | Handlers Rust dans les contextes délimités ; le catalogue ne contient plus de règles métier JSON |
| Packs sectoriels | 22 |
| Vérifications build/catalogue | `npm run check` ; la CI exécute aussi `npm test`, `npm run e2e` et `npm run test:container` |

La couche web utilise Axum, Tower HTTP et Governor pour le routage, le streaming de fichiers, gzip, la revalidation du cache, les traces et les quotas de requêtes. Le choix des bibliothèques est consigné dans [ADR-0008](docs/adr/0008-rust-web-libraries.md). `npm run test:container` met à l’épreuve l’image Linux et la sauvegarde/restauration avec des ressources Docker temporaires séparées ; consultez le [guide de déploiement](docs/i18n/fr/DEPLOYMENT.md).

> **État : v0.2 — les 22 packs sectoriels couvrent désormais leur périmètre configuré d’onboarding, de workflows, de workbenches et de tableaux de bord initiaux.** La création d’un tenant sectoriel applique les modules, termes, champs d’extension et rôles du pack, puis crée le tableau de bord correspondant. Les workbenches couvrent les workflows inclus dans chaque pack. Le rapprochement bancaire prend en charge Casso/SePay au Vietnam et Plaid/Salt Edge lorsque les fournisseurs proposent l’accès ; comptes/credentials et marchés compatibles doivent être configurés. SePay eInvoice API v1 est asynchrone et requiert un mapping de compte par tenant et des données de facture complètes. OSP ne fournit toujours pas de déclarations comptables/fiscales vietnamiennes vérifiées, d’adaptateurs certifiés VNPT/Viettel/MISA, d’API directes pour chaque banque ni de Zalo. Consultez la [feuille de route](docs/ROADMAP.md) pour les intégrations restantes.

L’architecture du monolithe modulaire Rust est décrite dans [l’architecture modulaire Rust](docs/RUST-MODULAR-ARCHITECTURE.md), le [guide de structure des modules](docs/MODULE-ARCHITECTURE.md) et [ADR-0007](docs/adr/0007-rust-bounded-contexts.md). Le runtime métier et les API utilisent Rust ; les catalogues de modules et de secteurs sont en JSON. Le client Vite/React est entièrement en TypeScript (`client/src/**/*.ts{,x}`, `allowJs: false`) ; le reste du dépôt hors de `client/` reste en JavaScript/Rust sans TypeScript. L’interface comprend la connexion, les données ERP, tous les onglets de paramètres du tenant et les workbenches des 22 packs sectoriels. La création d’un tenant sectoriel applique la configuration du pack, crée un tableau de bord initial et ouvre le workbench correspondant ; la mise en service nécessite encore les données métier, comptes et services fournisseur nécessaires à ce tenant.

## Exécuter avec Docker (recommandé)

Docker Engine et Docker Compose sont requis.

```bash
sh deploy/create-env.sh
docker compose up --build -d
# vérification interne : http://127.0.0.1:3000
```

Compose lance deux conteneurs : `osp` (API Rust et client React compilé) et `postgres` (PostgreSQL 17) ; les données PostgreSQL résident dans le volume `osp-postgres`. Le script crée deux mots de passe distincts dans `.env`. Avant la première inscription, configurez SMTP ou un fournisseur de messagerie HTTPS, ainsi que `OSP_PUBLIC_URL` ; l’inscription est bloquée si l’e-mail de vérification ne peut pas être envoyé. L’inscription est activée temporairement pour créer le premier tenant/admin, puis désactivée selon le [guide de déploiement](docs/i18n/fr/DEPLOYMENT.md). L’application écoute uniquement sur loopback et doit être placée derrière un proxy inverse HTTPS.

La page d’accueil permet de **se connecter**, de **créer une entreprise par secteur** ou d’**essayer la démo** lorsque `OSP_DEMO=1`.

Pour exécuter directement le binaire Rust hors de Docker, `DATABASE_URL` doit pointer vers PostgreSQL avec un rôle sans `SUPERUSER` ni `BYPASSRLS` :

```bash
# développement avec PostgreSQL intégré
npm run dev

# exécution release avec PostgreSQL externe
npm start
```

### Exécuter Rust avec un ensemble de modules choisi

```bash
npm run build
OSP_DEFS=definitions OSP_PUBLIC=client-dist OSP_MODULES=crm,sales,accounting cargo run --manifest-path server/Cargo.toml
```

### Vérifications de qualité

```bash
npm run check          # check-no-typescript + CSP + translations + tsc + fmt + cargo check + lint du catalogue + vite build
npm test               # tests unitaires/intégration Rust
npm run e2e            # interface dans Chrome réel + accessibilité (Chrome/Edge requis)
npm run backup         # sauvegarde à chaud ; chiffrée si OSP_BACKUP_ENCRYPTION_KEY est défini
npm run test:backup-crypto # vérifie le chiffrement et détecte une archive modifiée
```

## Structure du dépôt

```text
server/src/        Serveur Rust, kernel, API HTTP, migrations PostgreSQL + RLS
client/src/        Interface React + TypeScript
client/public/app/ Ressources statiques empaquetées avec le client
definitions/modules/<id>.json   Schéma de catalogue, état, intégrations et seeds chargés directement par Rust
definitions/verticals/<id>.json Configuration du pack sectoriel
tools/             lint, génération de docs, création de modules, sauvegardes
tests/e2e/         Tests d’interface
docs/              Documentation
```

## Documentation

Index complet : **[docs/README.md](docs/README.md)**

| | |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) · [ADR](docs/adr) | Relations entre les modules et raisons des choix de conception |
| [Architecture Rust des contextes délimités](docs/RUST-MODULAR-ARCHITECTURE.md) · [ADR-0007](docs/adr/0007-rust-bounded-contexts.md) | Limites des modules, règles de dépendance, ordre de migration |
| [Guide de structure des modules](docs/MODULE-ARCHITECTURE.md) | Responsabilités des couches, règles transaction/tenant et exemple de module BI |
| [Système de design](docs/DESIGN-SYSTEM.md) | Tokens, composants, motifs d’écran, accessibilité et ton |
| [Architecture frontend React](docs/FRONTEND-ARCHITECTURE.md) | Routes, shell, composants partagés, styles et conventions |
| [API](docs/API.md) · [OpenAPI](docs/openapi.json) | Intégration |
| [Créer des modules / secteurs](docs/MODULE-AUTHORING.md) | Ajouter un module ou un secteur |
| [Déploiement](docs/i18n/fr/DEPLOYMENT.md) | Mise en production, sauvegardes et dimensionnement |
| [Sécurité](docs/SECURITY.md) | Contrôles présents et manquants, liste de contrôle |
| [Feuille de route](docs/ROADMAP.md) | Travail restant et priorités |
| [Catalogue des modules](docs/MODULE-CATALOG.md) · [Carte des intégrations](docs/INTEGRATION-MAP.md) · [22 secteurs](docs/VERTICALS.md) | Références générées |

## Contribuer

Consultez [CONTRIBUTING.md](docs/CONTRIBUTING.md). Historique des modifications : [CHANGELOG.md](CHANGELOG.md).
