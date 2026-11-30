# Déploiement et exploitation

**Langue :** [Tiếng Việt](../../DEPLOYMENT.md) · [English](../en/DEPLOYMENT.md) · [简体中文](../zh-CN/DEPLOYMENT.md) · [Español](../es/DEPLOYMENT.md) · [日本語](../ja/DEPLOYMENT.md) · [Français](DEPLOYMENT.md) · [Index de la documentation](../README.md)

## 1. Prérequis et Docker Compose

Il faut Docker Engine/Compose, un volume PostgreSQL persistant et un **proxy inverse HTTPS** devant l’application (Caddy/nginx/Traefik). L’application ne termine pas TLS elle-même.

Depuis la racine du dépôt Linux, générez la configuration secrète :

```bash
sh deploy/create-env.sh
```

Le script crée `.env` avec des mots de passe aléatoires distincts pour le superutilisateur PostgreSQL et le rôle applicatif. Le fichier est en mode `600`, ignoré par Git, exclu de l’image et jamais écrasé s’il existe. `OSP_SIGNUP=1` ne sert qu’à créer le premier tenant/administrateur. Limitez cette étape à un tunnel SSH et gardez proxy/pare-feu fermés jusqu’à sa fin. Conservez les secrets dans un gestionnaire de mots de passe ; n’envoyez ni ne committez `.env`.

Pointez DNS et proxy HTTPS vers `127.0.0.1:3000`, puis exécutez :

```bash
docker compose config --quiet
docker compose up --build -d
docker compose ps
curl --fail http://127.0.0.1:3000/api/health
```

`osp` est l’API Rust, `osp-worker` exécute le scheduler et les files webhook/notifications/factures électroniques, et `postgres` est PostgreSQL 17. Les deux processus applicatifs exécutent les migrations sous verrou PostgreSQL au démarrage. L’API écoute uniquement sur loopback ; le worker n’ouvre aucun port HTTP ; PostgreSQL n’expose pas de port à l’hôte. `DATABASE_URL` utilise le rôle non superutilisateur `osp_app` ; la démo est désactivée par défaut. Après avoir créé le premier tenant/administrateur via SSH, mettez `OSP_SIGNUP=0` et exécutez `docker compose up -d --force-recreate osp` avant d’ouvrir le proxy. L’inscription exige aussi que `OSP_PUBLIC_URL` soit l’origine HTTPS réelle et que SMTP ou `OSP_COMM_EMAIL_ENDPOINT` soit configuré ; UI et API refusent l’inscription sans transport de courrier.

Les workers se dimensionnent indépendamment :

```bash
docker compose up -d --scale osp-worker=3
docker compose ps
```

Les workers prennent les tâches avec des verrous PostgreSQL (`SKIP LOCKED`) et des leases. Plusieurs workers et schedulers peuvent tourner ; les jobs sont verrouillés et revérifiés avant tout changement d’état. Choisissez leur nombre selon la charge et les limites de connexions PostgreSQL ; des essais de charge en infrastructure de production restent nécessaires.

## 2. Courriel, MFA, supervision et factures électroniques

### Courriel, vérification et réinitialisation du mot de passe

Le courriel est obligatoire avant la première inscription ; les autres messages restent en file tant que le transport de leur canal n’est pas configuré. Utilisez `OSP_COMM_EMAIL_ENDPOINT` ou SMTP. SMTP exige `OSP_COMM_SMTP_HOST`, `OSP_COMM_EMAIL_FROM`, éventuellement `OSP_COMM_SMTP_USERNAME`/`OSP_COMM_SMTP_PASSWORD`, et `OSP_COMM_SMTP_MODE=implicit_tls` (port par défaut 465) ou `starttls` (587). Les deux modes imposent TLS ; SMTP en clair n’est pas pris en charge. `OSP_COMM_SMTP_PORT` remplace le port par défaut. Si l’hôte SMTP est défini, SMTP envoie les courriels tandis que HTTPS reste disponible pour les SMS ; sans SMTP, le fournisseur de courriel HTTPS existant est utilisé. Les tokens du fournisseur HTTP utilisent Bearer ; les valeurs `*_FROM` facultatives entrent dans le JSON. Le fournisseur accepte `POST application/json` avec `channel`, `to`, `from`, `subject`, `text`, `tenantId`, `messageId` et renvoie 2xx après acceptation ; utilisez `messageId` comme clé d’idempotence. Les pièces jointes ajoutent `attachment: { filename, contentType, content }`, où `content` est en UTF-8 ; le fournisseur doit prendre en charge cette propriété pour envoyer des rapports. Les erreurs réseau/429/5xx sont réessayées avec backoff exponentiel jusqu’à 8 fois ; les rejets définitifs et l’absence de contact tenant deviennent des échecs. `OSP_COMM_INTERVAL_SEC` règle l’intervalle du worker.

Vérification et réinitialisation utilisent le même worker. `OSP_COMM_CONCURRENCY` permet 1–64 envois simultanés par worker (défaut 4) ; respectez la limite du fournisseur. `OSP_PUBLIC_URL` doit être l’origine HTTPS publique (localhost HTTP est permis en développement local). L’inscription met en file un lien de vérification à usage unique valable 24 heures et n’émet aucun token de connexion utilisable avant vérification. Les réponses aux demandes de réinitialisation sont identiques pour les comptes connus/inconnus ; une demande valide met en file un token à usage unique de 30 minutes, au maximum 3 messages par compte et par heure. Les liens expirés ne sont pas envoyés. Une réinitialisation réussie modifie le mot de passe Argon2id, consomme les tokens de réinitialisation et révoque les sessions navigateur et tokens API actifs de l’utilisateur.

### MFA facultative

Avant d’activer TOTP, définissez `OSP_TOTP_ENCRYPTION_KEY` avec le Base64 de 32 octets aléatoires (`openssl rand -base64 32`). Gardez la même valeur dans le gestionnaire de secrets et toutes les répliques ; ne la commitez pas et ne la faites pas tourner lors d’un déploiement ordinaire. La clé chiffre les secrets d’authentificateur avec AES-256-GCM. Si elle manque ou change, les utilisateurs MFA ne peuvent plus se connecter avant qu’un administrateur réinitialise leur MFA. Un administrateur tenant peut la réinitialiser dans **Settings → Users** avec un motif enregistré ; cela révoque sessions et tokens API. Chaque utilisateur active MFA depuis le menu de compte, confirme un code TOTP actuel et sauvegarde les codes de récupération à usage unique. Les défis de connexion expirent après 5 minutes et autorisent 5 tentatives.

### Métriques Prometheus et traces facultatives

Définissez `OSP_METRICS_TOKEN` comme secret aléatoire d’au moins 32 caractères pour activer `GET /metrics` ; sinon l’endpoint renvoie 404. Les scrapes exigent `Authorization: Bearer <token>`. Les métriques comprennent les requêtes HTTP agrégées par classe de statut, l’histogramme de latence et les totaux des échecs ouverts workflow/job et des livraisons dead-letter, sans étiquette ni identifiant tenant. Utilisez [`prometheus-alerts.yml`](../../prometheus-alerts.yml) comme base, adaptez `job="osp"`, configurez un destinataire Alertmanager et ajustez seuil/`for` ; gardez les scrapes sur réseau privé ou HTTPS via proxy et stockez le token dans le gestionnaire de secrets.

Pour les traces, lancez un OpenTelemetry Collector ou récepteur OTLP/HTTP. Définissez `OTEL_EXPORTER_OTLP_ENDPOINT` à l’URL de base (p. ex. `http://otel-collector:4318`) ou `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` à l’URL complète (p. ex. `http://otel-collector:4318/v1/traces`). Sans l’une des deux, le tracing reste désactivé. Cette version envoie des lots HTTP/protobuf et accepte les headers/timeouts OTLP standards. Le W3C `traceparent` est propagé ; seuls les spans de requêtes HTTP avec méthode et request ID sont exportés. Les chemins URL et événements worker sont exclus pour éviter les identifiants de tenant/enregistrement. Gardez le collector privé ou utilisez HTTPS, stockez les credentials dans le gestionnaire de secrets ; les lots sont vidés à l’arrêt gracieux.

### Adaptateurs de facturation électronique et SePay

Le worker Rust émet les factures comptables validées et traite les demandes d’annulation via des adaptateurs `EInvoiceProvider` enregistrés. `OSP_EINVOICE_ENDPOINT` enregistre l’adaptateur HTTPS REST par défaut. `OSP_EINVOICE_PROVIDER` vaut `rest` par défaut ; `OSP_EINVOICE_TOKEN` est le Bearer facultatif ; `OSP_EINVOICE_TIMEOUT_SEC` accepte 1–120 secondes ; `OSP_EINVOICE_CONCURRENCY` 1–16 (défaut 2) ; `OSP_EINVOICE_INTERVAL_SEC=0` désactive le worker. Les erreurs réseau et HTTP 408/425/429/5xx sont réessayées jusqu’à 8 fois, avec délai exponentiel de 1 à 64 minutes ; les rejets définitifs restent en échec à examiner. Un retry manuel remet le compteur à zéro. Sans adaptateur configuré, les demandes restent en attente.

Les déploiements peuvent enregistrer plusieurs adaptateurs compilés dans `EInvoiceProviderRegistry` et démarrer avec `spawn_einvoice_worker_with_registry`. Le paramètre tenant `einvoiceProvider` choisit l’adaptateur pour les nouvelles demandes et est figé dans la demande ; les changements ultérieurs ne reroutent pas le travail déjà en file. Sans dérogation tenant, la valeur par défaut du registry s’applique. L’adaptateur doit résoudre ses credentials depuis l’environnement ou le gestionnaire de secrets ; ne placez jamais tokens, certificats ni mots de passe fournisseur dans les paramètres tenant. REST envoie `X-OSP-Tenant-ID` et `Idempotency-Key` propre au tenant ; le récepteur doit les respecter pour la reprise après redémarrage. **Settings → E-invoicing** liste les adaptateurs enregistrés et l’état du mapping de compte ; `PATCH /settings` refuse les choix non enregistrés/non mappés. Pour SePay, gardez `providerAccountId`, `templateCode`, `invoiceSeries` dans la table tenant côté serveur ; l’écran ne stocke que le code adaptateur.

L’adaptateur intégré SePay eInvoice v1 s’active avec `OSP_SEPAY_EINVOICE_CLIENT_ID`. Configurez `OSP_SEPAY_EINVOICE_CLIENT_SECRET`, `OSP_SEPAY_EINVOICE_BASE_URL` (défaut `https://einvoice-api.sepay.vn`, sandbox `https://einvoice-api-sandbox.sepay.vn`), `OSP_SEPAY_EINVOICE_PAYMENT_METHOD` et `OSP_SEPAY_EINVOICE_TENANT_CONFIG`. Cette dernière variable est une map JSON côté serveur indexée par ID tenant OSP, dont chaque valeur contient `providerAccountId`, `templateCode` et `invoiceSeries`. Chaque tenant SePay doit avoir une entrée explicite ; sinon l’adaptateur échoue de manière fermée. Le réglage tenant reste `{ "einvoiceProvider": "sepay" }` ; credentials et IDs de compte ne sont jamais enregistrés dans ses paramètres. `OSP_SEPAY_EINVOICE_TIMEOUT_SEC` est facultatif (1–120 s).

Émission, remplacement et ajustement SePay sont asynchrones. La demande durable conserve le code de suivi et le worker le consulte lors d’une prise ultérieure ; `Pending` ne devient jamais `issued`. Les résultats inconnus de création/correction sont rapprochés par référence stable et jamais renvoyés. L’émission exige nom acheteur, devise (`VND`, `USD`, `CAD`), date ISO et noms, unités, quantités, prix et taux de taxe explicites des lignes. Le remplacement envoie les données complètes corrigées via l’[API de remplacement](https://developer.sepay.vn/vi/einvoice-api/v1/xuat-hoa-don-thay-the), référence le code SePay source et utilise `-TT1`, `-TT2`, etc. La source reste `issued` jusqu’à confirmation. L’ajustement envoie des lignes delta signées ou des données acheteur corrigées pour une correction informative via l’[API d’ajustement](https://developer.sepay.vn/vi/einvoice-api/v1/xuat-hoa-don-dieu-chinh), référence l’émission d’origine et utilise `-DC1`, `-DC2`, etc. La source ne devient `adjusted` qu’après confirmation. La première méthode de correction interdit ensuite de basculer entre ajustement et remplacement. Les POST d’ajustement exigent une clé d’idempotence ; un résultat incertain ne peut pas être renvoyé. Une correction échouée est modifiable uniquement si le fournisseur a clairement refusé de l’accepter. SePay n’a pas d’API d’annulation pour les factures émises ; utilisez ajustement ou remplacement selon ses règles.

L’adaptateur REST respecte le contrat JSON OSP mais n’est certifié ni pour VNPT, Viettel, MISA, ni un autre fournisseur. Un adaptateur de production exige la spécification actuelle du fournisseur, un sandbox, des credentials, le certificat de signature s’il y a lieu, et des essais sandbox réussis d’émission/annulation avant activation en production.

## 3. Modules et variables d’environnement

Pour la première configuration locale, créez un tunnel SSH avec `ssh -L 3000:127.0.0.1:3000`, ouvrez `http://127.0.0.1:3000`, créez l’entreprise et l’administrateur, puis fermez le tunnel. Ne pointez domaine/proxy vers l’application qu’après désactivation de signup et vérification health positive. Changer les mots de passe dans `.env` ne modifie pas les rôles d’un volume existant : PostgreSQL ne lit ces variables qu’à la création initiale du volume. Modifier le mot de passe d’un rôle actif exige une opération SQL planifiée et la mise à jour simultanée de la configuration applicative.

Installer seulement une sélection de modules (dépendances et modules cœur chargés automatiquement) :

```bash
OSP_MODULES=crm,sales,accounting npm run dev
# ou : OSP_MODULES=crm,sales,accounting
# Depuis la racine du dépôt ; Rust charge les dépendances.
```

Les nouvelles entreprises ne peuvent choisir que les modules installés ; les modules absents sont ignorés avec un avertissement.

| Variable / option | Défaut | Signification |
|---|---|---|
| `OSP_PORT` / `PORT` / `--port=` | `3000` | Port d’écoute |
| `OSP_PROCESS_ROLE` | `all` | `api` HTTP seulement, `worker` tâches de fond, `all` les deux ; Compose fixe le rôle par service |
| `OSP_RATE_LIMIT` | `600` | Quota API effectif par IP/minute ; compteurs en mémoire par processus |
| `OSP_TRUSTED_PROXIES` | vide | IP/CIDR de proxy de confiance séparées par virgule. Seul un pair direct listé autorise l’analyse de `X-Forwarded-For` de droite à gauche et l’exclusion des hops de confiance. Exemple `127.0.0.1/32,10.0.0.0/8` ; ne pas inclure IP client ou Internet. |
| `DATABASE_URL` | — | URL PostgreSQL requise ; `sslmode` : `prefer`, `require`, `disable` |
| `OSP_MODULES` / `--modules=` | tous | Modules à installer |
| `OSP_JOBS_INTERVAL_SEC` | `60` | Cycle scheduler ; `0` désactive jobs et calendriers bancaires, qui partagent le tick worker |
| `OSP_COMM_CONCURRENCY` | `4` | Envois communication par worker (1–64) |
| `OSP_EINVOICE_CONCURRENCY` | `2` | Requêtes facture électronique par worker (1–16) |
| `OSP_DEMO` | `1` dev · `0` production | Active `POST /api/demo` et « Essayer la démo » |
| `OSP_SIGNUP` | `0` Compose ; script initial met `1` | Désactiver après premier tenant/admin |
| `OSP_TOTP_ENCRYPTION_KEY` | vide | Clé Base64 TOTP de 32 octets ; définir avant activation MFA |
| `OSP_METRICS_TOKEN` | vide | Active `/metrics` avec secret aléatoire de 32+ caractères ; réseau de supervision privé |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | vide | URL de base de trace OTLP/HTTP ; ajoute `/v1/traces` |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | vide | URL complète ; prioritaire sur l’endpoint général |
| `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | vide | Headers auth/routage exporter ; tokens dans gestionnaire de secrets |
| `OSP_OUTBOX_INTERVAL_SEC` | `2` | Intervalle outbox webhook ; `0` met le worker en pause |
| `NODE_ENV=production` | — | Désactive la démo par défaut ; logs JSON (heure, request ID, méthode, statut, durée) |

Le serveur s’arrête proprement sur `SIGINT`/`SIGTERM` et ferme la DB. Rustls vérifie chaîne et nom d’hôte selon les CA système. `sslmode=prefer` est le défaut et ne revient en clair que si le serveur ne propose pas TLS. Pour PostgreSQL managé/réseau non fiable, utiliser `require`. Installez une CA privée dans le trust store système ou pointez `SSL_CERT_FILE` vers son PEM. Utilisez `disable` uniquement sur réseau isolé maîtrisé.

## 4. PostgreSQL, sauvegarde, restauration et mise à niveau

PostgreSQL stocke toutes les données métier, tenants, utilisateurs (hashs de mots de passe et secrets MFA chiffrés), sessions (tokens hashés), journaux d’événements et d’audit. Chaque table métier a une tenant key et RLS obligatoire. Tables principales : `osp_tenants`, `osp_users`, `osp_sessions`, `osp_events`, `osp_audit`, `osp_failures`, `osp_outbox`, `osp_schema`, `osp_schema_version` ; les données métier sont dans `<module>__<entity>`.

```bash
umask 077
export OSP_BACKUP_ENCRYPTION_KEY="$(openssl rand -hex 32)"
npm run backup -- "data/backup/osp-$(date +%F).dump.enc"
```

La sauvegarde est vérifiée par `pg_restore --list`. Avec `OSP_BACKUP_ENCRYPTION_KEY` (32 octets, 64 caractères hex ou base64), elle utilise AES-256-GCM ; sans clé, l’outil prévient et écrit un dump en clair. Conservez la clé séparément dans un gestionnaire de secrets, gardez celle correspondant à chaque génération et testez régulièrement les restaurations ; une clé perdue ne peut pas être récupérée. Déchiffrez/restaurez dans un répertoire temporaire protégé :

```bash
node tools/decrypt-backup.mjs data/backup/osp-YYYY-MM-DD.dump.enc /secure-temp/osp.dump
pg_restore --exit-on-error --dbname "$DATABASE_URL" /secure-temp/osp.dump
rm -f /secure-temp/osp.dump
```

Gardez des copies hors hôte Docker ; chiffrer l’archive ne remplace pas le chiffrement du disque/volume PostgreSQL actif. Un dump de tous les tenants exige un administrateur backup avec lecture RLS ; ne pas utiliser `osp_app` sans `BYPASSRLS`. L’exemple emploie un compte administrateur distinct du conteneur PostgreSQL ; ne placez pas ses credentials dans `DATABASE_URL` de l’application. Recommandation : tâche cron/Task Scheduler quotidienne, au moins 7 copies, copie hors serveur et essais réguliers de restauration. Pour restaurer, arrêter l’application, reconstruire la DB dans l’environnement choisi, déchiffrer si besoin, exécuter `pg_restore`, puis redémarrer. Tester d’abord en staging ; ne jamais écraser la production sans plan et sauvegarde vérifiée. Les migrations versionnées s’exécutent dans une transaction au démarrage. **Sauvegarder avant chaque mise à niveau ; retour arrière non pris en charge.**

## 5. Proxy, vérification et exploitation

**Caddy :**

```
osp.congty.vn {
  encode gzip
  reverse_proxy 127.0.0.1:3000
  header Strict-Transport-Security "max-age=31536000; includeSubDomains"
}
```

**nginx :**

```nginx
server {
  listen 443 ssl http2;
  server_name osp.congty.vn;
  # ssl_certificate ...; ssl_certificate_key ...;
  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
  client_max_body_size 6m;                    # CSV import up to 5 MB
  limit_req_zone $binary_remote_addr zone=osp:10m rate=20r/s;
  location / {
    limit_req zone=osp burst=40 nodelay;
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header X-Request-Id $request_id;
    proxy_read_timeout 35s;
  }
}
```

L’application voit l’IP du proxy ; **la limitation par IP doit donc être configurée sur le proxy** (voir le [guide sécurité](../../SECURITY.md)). [`Dockerfile`](../../../Dockerfile) compile Rust en plusieurs étapes et utilise un utilisateur non privilégié ; [`docker-compose.yml`](../../../docker-compose.yml) fournit PostgreSQL/volume. Lancez `docker compose up --build -d` et vérifiez avec `docker compose ps` que `osp` et `postgres` sont healthy.

La mesure de référence `flows.rs` utilise le kernel et un vrai PostgreSQL : `cargo test --manifest-path server/Cargo.toml --test flows -- --nocapture`. C’est un debug build, sans réseau, pas une mesure de charge HTTP de production ; les chiffres de l’ancien runtime ont été retirés. PostgreSQL accepte plusieurs processus/containers ; les écritures d’un tenant utilisent des verrous transactionnels consultatifs. Filtrage/tri/pagination s’exécutent dans PostgreSQL ; adaptez les index aux usages réels. CRUD charge jusqu’à 25 lignes par page ; le rapprochement peut en charger plusieurs, donc évaluez mémoire DB/navigateur pour les grands tenants. Les répliques partagent DB et verrous tenant, mais Governor compte par processus ; limitez le total au proxy.

Vérification Linux isolée, restauration d’une vraie DB comprise :

```bash
docker build -t osp-suite:rust-web-verification .
npm run test:container
```

L’outil vérifie health, API ventes, RLS du rôle applicatif, `pg_dump`/`pg_restore`, redémarrage et données/sessions restaurées. Il utilise projet, credentials et volume temporaires distincts ; il ne déploie pas sur une production existante.

| Tâche quotidienne | Procédure |
|---|---|
| Disponibilité | `GET /api/health` → `{status:"ok", modules, tenants}` |
| Enquêter sur une erreur | Reprendre `requestId` de la réponse et chercher dans les logs d’accès |
| Examiner les actions | Settings → Audit log ou `GET /api/t/:tid/audit` |
| Automatisation en échec | Settings → Event stream ; `✕ <module>: <reason>` |
| Révocation urgente | Verrouiller l’utilisateur (révoque sessions/tokens) ou révoquer un token |
| Supprimer une entreprise | Settings → Data → Danger zone ; exporter d’abord |

Checklist de production : réussir la [liste sécurité](../../SECURITY.md#9-checklist-triển-khai-production) ; `npm run check` et `npm run e2e` réussissent ; sauvegardes automatiques et au moins un test de restauration réussi ; HTTPS/HSTS/limites proxy activés ; décisions prises pour `OSP_SIGNUP`/`OSP_DEMO` ; responsable des alertes de panne désigné.

## 6. SSO OIDC facultatif

Un fournisseur OpenID Connect peut servir tous les comptes tenant. Définissez `OSP_OIDC_ISSUER_URL`, `OSP_OIDC_CLIENT_ID`, `OSP_OIDC_CLIENT_SECRET` et `OSP_OIDC_REDIRECT_URI` vers le callback public (habituellement `https://your-host/oidc-callback.html`). Enregistrez exactement cette URI chez le fournisseur et gardez `OSP_PUBLIC_URL` sur la même origine HTTPS. Le fournisseur doit renvoyer un ID token avec claim email vérifié ; le bouton de connexion apparaît si les paramètres sont valides. Le flux authorization code utilise PKCE, state, nonce, découverte TLS et cookie HttpOnly chiffré de courte durée. La première connexion associe uniquement un compte existant et actif du tenant saisi avec email vérifié strictement identique ; elle ne crée ni compte ni rôle. Les suivantes utilisent issuer/subject. La MFA existante reste exigée. Le secret client doit faire au moins 32 octets et chiffre aussi le cookie ; gardez-le stable entre répliques et déploiements.

## 7. Flux de relevés bancaires et webhooks

Integration Hub prend en charge `casso_bank_feed` (Casso Flow v3), `sepay_bank_feed` (SePay), `plaid_bank_feed` (Plaid) et `salt_edge_bank_feed` (Salt Edge). Ces adaptateurs récupèrent/reçoivent des opérations pour rapprochement, sans initier de paiements. Les imports CSV, CAMT.053 et OFX/QFX restent disponibles. Au Vietnam, configurez Casso Flow v3 ou SePay et associez chaque compte bancaire à son compte grand livre. Couverture/délai dépendent du mode provider, banque, type de compte et abonnement : Casso documente API officielle et connexions planifiées/RPA ; SePay documente API bancaire et flux SMS. À l’international, disponibilité selon établissement/produit. Les marchés de données bancaires Plaid comprennent États-Unis, Canada, Royaume-Uni et pays européens listés ; pas le Vietnam. Vérifiez la couverture Salt Edge actuelle pour pays/banque et ne présumez pas la couverture vietnamienne. La couverture évolue indépendamment d’OSP. Références : [couverture Casso](https://casso.vn/api-ngan-hang/), [Casso Flow v3](https://flow.casso.vn/docs/), [guide bancaire SePay](https://docs.sepay.vn/them-tai-khoan-ngan-hang.html), [pays Plaid](https://support.plaid.com/hc/en-us/articles/27895826947735-What-Plaid-products-are-supported-in-each-country-and-region), [couverture Salt Edge](https://www.saltedge.com/products/account_information/coverage), [API Salt Edge](https://docs.saltedge.com/v6/api_reference/).

Exposez `POST /api/hooks/bank-feed/{tenantId}/{connectorId}` en HTTPS ; le proxy doit préserver le corps JSON original et les headers provider. Définissez un secret runtime par connecteur actif via `OSP_BANK_WEBHOOK_SECRET_<UPPERCASE_NAME>` ; la configuration du connecteur ne stocke que le nom de variable et le mapping de compte. SePay exige HMAC-SHA256, JSON et `webhook_account_number` correspondant ; le webhook Casso legacy utilise le header provider `secure-token` et `webhook_account_id` correspondant. Ne mettez jamais la valeur secrète dans le JSON connector ou le contrôle de version. Casso V2 est désactivé : son payload publié n’identifie ni le sens signé de l’opération ni le sous-compte Casso nécessaire à un mapping sûr.

## 8. Déploiement K3s via GitHub Actions

Le dépôt contient un bundle Kustomize pour K3s ; le workflow déploie après publication d’une image depuis `main`. Configurez le **secret** GitHub Actions `KUBECONFIG` avec un kubeconfig autorisé à accéder au cluster et la **variable** `K3S_HOST` avec le vrai hostname DNS HTTPS en minuscules. Si l’image GHCR est privée, ajoutez le **secret** `GHCR_PULL_TOKEN` avec l’accès `read:packages` ; `GHCR_PULL_USERNAME` est facultatif et vaut par défaut l’acteur du workflow. Le namespace `osp` doit déjà contenir un Secret `osp-tls` de type `kubernetes.io/tls` avec certificat et clé privée valides pour ce `K3S_HOST` exact ; CI contrôle le type et le hostname du certificat avant d’appliquer les manifests. Sans `KUBECONFIG`, le déploiement est ignoré. Consultez le [guide du bundle K3s](../../../deploy/k3s/README.md) pour le StorageClass persistant, les secrets, la configuration et l’exploitation.
