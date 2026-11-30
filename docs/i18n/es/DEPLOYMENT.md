# Despliegue y operaciones

**Idioma:** [Tiếng Việt](../../DEPLOYMENT.md) · [English](../en/DEPLOYMENT.md) · [简体中文](../zh-CN/DEPLOYMENT.md) · [Español](DEPLOYMENT.md) · [日本語](../ja/DEPLOYMENT.md) · [Français](../fr/DEPLOYMENT.md) · [Índice de documentación](../README.md)

## 1. Requisitos y Docker Compose

Se requieren Docker Engine/Compose, un volumen persistente de PostgreSQL y un **proxy inverso HTTPS** (Caddy/nginx/Traefik). La aplicación no termina TLS.

Desde la raíz del repositorio en Linux, genera la configuración secreta:

```bash
sh deploy/create-env.sh
```

El script crea `.env` con contraseñas aleatorias distintas para el superusuario de PostgreSQL y el rol de la aplicación. El archivo tiene modo `600`, Git lo ignora, no se incluye en la imagen y nunca se sobrescribe. `OSP_SIGNUP=1` se usa únicamente para crear el primer tenant/administrador. Restringe ese paso a un túnel SSH y mantén cerrado el proxy/firewall hasta terminar. Guarda los secretos en un gestor de contraseñas; no envíes ni confirmes `.env`.

Apunta DNS y el proxy HTTPS a `127.0.0.1:3000` y ejecuta:

```bash
docker compose config --quiet
docker compose up --build -d
docker compose ps
curl --fail http://127.0.0.1:3000/api/health
```

`osp` es la API Rust; `osp-worker` ejecuta el scheduler y las colas de webhook/notificaciones/factura electrónica; `postgres` es PostgreSQL 17. Ambos procesos de la aplicación ejecutan migraciones bajo un bloqueo PostgreSQL al iniciar. La API solo escucha en loopback, el worker no abre puerto HTTP y PostgreSQL no publica su puerto al host. `DATABASE_URL` usa el rol no superusuario `osp_app`; la demo está desactivada por defecto. Tras crear el primer tenant/administrador mediante SSH, pon `OSP_SIGNUP=0` y ejecuta `docker compose up -d --force-recreate osp` antes de abrir el proxy. El registro también requiere que `OSP_PUBLIC_URL` sea el origen HTTPS real y que haya SMTP o `OSP_COMM_EMAIL_ENDPOINT`; la UI y la API lo bloquean si falta transporte de correo.

Escala los workers por separado:

```bash
docker compose up -d --scale osp-worker=3
docker compose ps
```

Los workers reclaman colas con bloqueos PostgreSQL (`SKIP LOCKED`) y leases. Pueden ejecutarse varios workers y schedulers; los jobs se bloquean y vuelven a comprobar antes de cambiar de estado. Elige la cantidad según la carga y los límites de conexiones PostgreSQL; aún hace falta probar la carga en infraestructura de producción.

## 2. Correo, MFA, monitorización y facturas electrónicas

### Correo, verificación y restablecimiento de contraseña

El correo es obligatorio antes del primer registro; los demás mensajes quedan en cola hasta configurar el transporte de su canal. Usa `OSP_COMM_EMAIL_ENDPOINT` o SMTP. SMTP requiere `OSP_COMM_SMTP_HOST`, `OSP_COMM_EMAIL_FROM`, opcionalmente `OSP_COMM_SMTP_USERNAME`/`OSP_COMM_SMTP_PASSWORD`, y `OSP_COMM_SMTP_MODE=implicit_tls` (puerto predeterminado 465) o `starttls` (587). Ambos requieren TLS; no se admite SMTP sin cifrar. `OSP_COMM_SMTP_PORT` reemplaza el puerto predeterminado. Con SMTP configurado, SMTP envía el correo y HTTPS sigue disponible para SMS; sin SMTP se usa el proveedor HTTPS de correo. Los tokens del proveedor HTTP usan Bearer; los valores opcionales `*_FROM` se incluyen en JSON. El proveedor acepta `POST application/json` con `channel`, `to`, `from`, `subject`, `text`, `tenantId`, `messageId` y devuelve 2xx al aceptar; usa `messageId` como clave de idempotencia. Los adjuntos añaden `attachment: { filename, contentType, content }`, donde `content` es UTF-8; para enviar informes, el proveedor debe admitir este campo. Errores de red/429/5xx se reintentan exponencialmente hasta 8 veces; rechazos permanentes y contactos de tenant ausentes quedan como fallidos. `OSP_COMM_INTERVAL_SEC` controla el intervalo del worker.

La verificación y el restablecimiento usan el mismo worker. `OSP_COMM_CONCURRENCY` permite 1–64 entregas simultáneas por worker (predeterminado 4); respeta el límite del proveedor. `OSP_PUBLIC_URL` debe ser el origen HTTPS público (localhost HTTP se admite en desarrollo local). El registro encola un enlace de verificación de un solo uso durante 24 horas y no emite un token de inicio de sesión utilizable antes de verificar. La respuesta a solicitudes de restablecimiento es igual para cuentas existentes y desconocidas; las válidas encolan un token de 30 minutos, con máximo de 3 mensajes por cuenta y hora. No se envían enlaces vencidos. Un restablecimiento correcto cambia la contraseña Argon2id, consume los tokens y revoca las sesiones de navegador y tokens API activos del usuario.

### MFA opcional

Antes de habilitar TOTP, establece `OSP_TOTP_ENCRYPTION_KEY` con Base64 de 32 bytes aleatorios (`openssl rand -base64 32`). Mantén el mismo valor en el gestor de secretos y todas las réplicas; no lo confirmes ni lo rotes en un despliegue ordinario. Cifra los secretos del autenticador con AES-256-GCM. Si falta o cambia, los usuarios con MFA no podrán iniciar sesión hasta que un administrador restablezca MFA. Un administrador del tenant puede hacerlo en **Settings → Users** con un motivo registrado; revoca sesiones y tokens API. El usuario activa MFA en el menú de cuenta, confirma un código TOTP vigente y guarda los códigos de recuperación de un solo uso. Los retos de inicio de sesión vencen en 5 minutos y permiten 5 intentos.

### Métricas y trazas opcionales

Define `OSP_METRICS_TOKEN` como secreto aleatorio de al menos 32 caracteres para habilitar `GET /metrics`; sin él, responde 404. Las consultas requieren `Authorization: Bearer <token>`. Las métricas incluyen solicitudes HTTP agregadas por clase de estado, histograma de latencia y totales de fallos abiertos de workflows/jobs y entregas en dead-letter, sin etiquetas ni IDs de tenant. Usa [`prometheus-alerts.yml`](../../prometheus-alerts.yml) como base, cambia `job="osp"`, configura un receptor de Alertmanager y ajusta umbrales/`for`; restringe las consultas a red privada o HTTPS del proxy y guarda el token en el gestor de secretos.

Para trazas, ejecuta un OpenTelemetry Collector u otro receptor OTLP/HTTP. Define `OTEL_EXPORTER_OTLP_ENDPOINT` con la URL base (p. ej. `http://otel-collector:4318`) o `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` con la URL completa (p. ej. `http://otel-collector:4318/v1/traces`). Si no se define ninguna, las trazas quedan desactivadas. Esta compilación envía lotes HTTP/protobuf y admite headers/timeouts OTLP estándar. Propaga W3C `traceparent`; solo exporta spans de solicitudes HTTP con método e ID de solicitud. Excluye rutas URL y eventos de workers para evitar identificadores de tenant/registros. Mantén el collector privado o usa HTTPS y guarda credenciales en el gestor de secretos; los lotes se vacían al cerrar correctamente.

### Adaptadores de factura electrónica y SePay

El worker Rust emite facturas contables contabilizadas y procesa cancelaciones mediante adaptadores registrados `EInvoiceProvider`. Al definir `OSP_EINVOICE_ENDPOINT` se registra el adaptador HTTPS REST predeterminado. `OSP_EINVOICE_PROVIDER` vale `rest` por defecto; `OSP_EINVOICE_TOKEN` es el Bearer opcional; `OSP_EINVOICE_TIMEOUT_SEC` acepta 1–120 segundos; `OSP_EINVOICE_CONCURRENCY` 1–16 (predeterminado 2); `OSP_EINVOICE_INTERVAL_SEC=0` desactiva el worker. Los errores de red, HTTP 408/425/429 y 5xx se reintentan hasta 8 veces con espera exponencial de 1 a 64 minutos; los rechazos permanentes quedan fallidos para revisión. Reintentar manualmente reinicia el contador. Sin adaptador, las solicitudes quedan pendientes.

Los despliegues pueden registrar adaptadores compilados en `EInvoiceProviderRegistry` e iniciar con `spawn_einvoice_worker_with_registry`. La opción tenant `einvoiceProvider` elige el adaptador para nuevas solicitudes y se guarda en la solicitud, por lo que los cambios posteriores no redirigen lo ya encolado. Sin opción, se usa el valor predeterminado del registry. El adaptador debe obtener credenciales del entorno o del gestor de secretos; nunca guardes tokens, certificados o contraseñas en los ajustes del tenant. REST envía `X-OSP-Tenant-ID` y `Idempotency-Key` por tenant; el receptor debe respetarlo para recuperarse tras reinicios. **Settings → E-invoicing** muestra adaptadores registrados y estado del mapa de cuentas; `PATCH /settings` rechaza opciones no registradas/sin mapa. Para SePay, guarda `providerAccountId`, `templateCode` e `invoiceSeries` en el mapa de tenant del servidor; la página guarda solo el código del adaptador.

El adaptador incluido SePay eInvoice v1 se activa con `OSP_SEPAY_EINVOICE_CLIENT_ID`. Configura `OSP_SEPAY_EINVOICE_CLIENT_SECRET`, `OSP_SEPAY_EINVOICE_BASE_URL` (predeterminado `https://einvoice-api.sepay.vn`; sandbox `https://einvoice-api-sandbox.sepay.vn`), `OSP_SEPAY_EINVOICE_PAYMENT_METHOD` y `OSP_SEPAY_EINVOICE_TENANT_CONFIG`, mapa JSON server-side por ID de tenant OSP con `providerAccountId`, `templateCode` e `invoiceSeries`. Cada tenant SePay necesita una entrada explícita; sin ella, el adaptador falla de forma cerrada. El ajuste tenant sigue siendo `{ "einvoiceProvider": "sepay" }`; credenciales e IDs de cuenta nunca se guardan allí. `OSP_SEPAY_EINVOICE_TIMEOUT_SEC` es opcional (1–120 s).

La emisión, sustitución y ajuste con SePay son asíncronos. La solicitud durable guarda el código de seguimiento y el worker lo consulta después; `Pending` nunca cambia el estado a `issued`. Los resultados desconocidos de creación/corrección se concilian por referencia estable y nunca se reenvían. La emisión requiere nombre del comprador, moneda (`VND`, `USD`, `CAD`), fecha ISO y nombres, unidades, cantidades, precios e impuestos explícitos de las líneas. La sustitución envía todos los datos corregidos del comprador y líneas mediante la [API de sustitución](https://developer.sepay.vn/vi/einvoice-api/v1/xuat-hoa-don-thay-the), referencia el código SePay de origen y usa `-TT1`, `-TT2`, etc. La factura de origen permanece `issued` hasta confirmar éxito. El ajuste envía líneas delta firmadas o datos corregidos del comprador para correcciones solo informativas mediante la [API de ajuste](https://developer.sepay.vn/vi/einvoice-api/v1/xuat-hoa-don-dieu-chinh); referencia la emisión original y usa `-DC1`, `-DC2`, etc. El origen pasa a `adjusted` solo tras confirmar éxito. El primer método de corrección bloquea el cambio entre ajuste y sustitución. Los POST de ajuste requieren clave de idempotencia; resultados inciertos no se pueden reenviar. Solo puede editarse una corrección fallida si el proveedor confirmó que no la aceptó. SePay no ofrece API de cancelación de facturas emitidas; usa ajuste o sustitución según sus reglas.

El adaptador REST implementa el contrato JSON de OSP y no está certificado para VNPT, Viettel, MISA ni otras API de proveedor. Un adaptador de producción requiere especificación actual, sandbox, credenciales, certificado de firma cuando corresponda y pruebas sandbox satisfactorias de emisión/cancelación.

## 3. Módulos y variables de entorno

Para la primera configuración local, crea un túnel SSH con `ssh -L 3000:127.0.0.1:3000`, abre `http://127.0.0.1:3000`, crea empresa/admin y cierra el túnel. Apunta el dominio/proxy a la app solo cuando signup esté desactivado y health esté correcto. Cambiar contraseñas en `.env` no modifica roles en un volumen existente: PostgreSQL solo usa esos valores al crear el volumen por primera vez. Cambiar la contraseña de un rol activo requiere una operación SQL planificada y actualizar a la vez la configuración de la app.

Instala solo ciertos módulos (las dependencias y módulos principales se cargan automáticamente):

```bash
OSP_MODULES=crm,sales,accounting npm run dev
# o: OSP_MODULES=crm,sales,accounting
# Ejecutar desde la raíz del repo; Rust carga las dependencias.
```

Las empresas nuevas solo pueden elegir módulos instalados; los ausentes se omiten con una advertencia.

| Variable / opción | Predeterminado | Significado |
|---|---|---|
| `OSP_PORT` / `PORT` / `--port=` | `3000` | Puerto de escucha |
| `OSP_PROCESS_ROLE` | `all` | `api` solo HTTP, `worker` solo tareas de fondo, `all` ambos; Compose asigna roles por servicio |
| `OSP_RATE_LIMIT` | `600` | Límite efectivo de API por IP/minuto; contadores en memoria por proceso |
| `OSP_TRUSTED_PROXIES` | vacío | IP/CIDR de proxy de confianza separadas por comas. Solo con peer directo listado se interpreta `X-Forwarded-For` de derecha a izquierda y se omiten saltos confiables. Ejemplo `127.0.0.1/32,10.0.0.0/8`; nunca añadas IP de cliente ni Internet. |
| `DATABASE_URL` | — | URL PostgreSQL obligatoria; `sslmode`: `prefer`, `require`, `disable` |
| `OSP_MODULES` / `--modules=` | todos | Módulos que instalar |
| `OSP_JOBS_INTERVAL_SEC` | `60` | Ciclo scheduler; `0` desactiva jobs/calendarios bancarios; feeds comparten el ciclo worker |
| `OSP_COMM_CONCURRENCY` | `4` | Entregas de comunicación simultáneas por worker (1–64) |
| `OSP_EINVOICE_CONCURRENCY` | `2` | Solicitudes de factura electrónica simultáneas por worker (1–16) |
| `OSP_DEMO` | `1` dev · `0` producción | Activa `POST /api/demo` y “Probar demo” |
| `OSP_SIGNUP` | `0` en Compose; script inicial fija `1` | Desactivar tras primer tenant/admin |
| `OSP_TOTP_ENCRYPTION_KEY` | vacío | Clave TOTP Base64 de 32 bytes; configurar antes de habilitar MFA |
| `OSP_METRICS_TOKEN` | vacío | Activa `/metrics` con secreto aleatorio de 32+ caracteres; red privada de monitorización |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | vacío | URL base de trazas OTLP/HTTP; añade `/v1/traces` |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | vacío | URL completa; tiene prioridad sobre la general |
| `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | vacío | Headers de autenticación/ruta del exporter; guarda tokens en gestor de secretos |
| `OSP_OUTBOX_INTERVAL_SEC` | `2` | Intervalo del outbox webhook; `0` pausa el worker |
| `NODE_ENV=production` | — | Desactiva demo por defecto y activa logs JSON (hora, request ID, método, estado, duración) |

El servidor se cierra de forma ordenada con `SIGINT`/`SIGTERM` y cierra la DB. Rustls valida cadena/host con CA del sistema. `sslmode=prefer` es el predeterminado y solo usa texto claro si el servidor no admite TLS. Para PostgreSQL administrado/red no confiable usa `require`; instala CA privada en el trust store del sistema o apunta `SSL_CERT_FILE` a PEM. Usa `disable` solo en red aislada y controlada.

## 4. PostgreSQL, copias, restauración y actualización

PostgreSQL guarda todos los datos empresariales, tenants, usuarios (hashes de contraseña y secretos MFA cifrados), sesiones (tokens hash), eventos y auditoría. Cada tabla empresarial tiene tenant key y RLS obligatorio. Tablas principales: `osp_tenants`, `osp_users`, `osp_sessions`, `osp_events`, `osp_audit`, `osp_failures`, `osp_outbox`, `osp_schema`, `osp_schema_version`; datos empresariales en `<module>__<entity>`.

```bash
umask 077
export OSP_BACKUP_ENCRYPTION_KEY="$(openssl rand -hex 32)"
npm run backup -- "data/backup/osp-$(date +%F).dump.enc"
```

La copia se verifica con `pg_restore --list`. Con `OSP_BACKUP_ENCRYPTION_KEY` (32 bytes; 64 caracteres hex o base64), usa AES-256-GCM; sin clave, avisa y genera un dump en claro. Guarda la clave por separado en el gestor de secretos, conserva la correspondiente a cada generación y prueba restauraciones regularmente; si se pierde, no se puede recuperar. Descifra/restaura en un temporal restringido:

```bash
node tools/decrypt-backup.mjs data/backup/osp-YYYY-MM-DD.dump.enc /secure-temp/osp.dump
pg_restore --exit-on-error --dbname "$DATABASE_URL" /secure-temp/osp.dump
rm -f /secure-temp/osp.dump
```

Guarda copias fuera del host Docker; cifrar el archivo no sustituye el cifrado del disco/volumen activo. Un dump de todos los tenants requiere admin de backup con lectura RLS; no uses `osp_app` sin `BYPASSRLS`. El ejemplo usa admin separado del contenedor PostgreSQL; nunca pongas esas credenciales en `DATABASE_URL` de la app. Recomendación: tarea cron/Task Scheduler diaria, al menos 7 copias, copia fuera del servidor y simulacros de restauración. Para restaurar, detén la app, reconstruye DB en el entorno elegido, descifra si procede, ejecuta `pg_restore` y vuelve a iniciar. Prueba primero en staging; no sobrescribas producción sin plan y copia verificada. Las migraciones versionadas se ejecutan en transacción al iniciar. **Haz copia antes de actualizar; no se admiten downgrades.**

## 5. Proxy, verificación y operaciones

**Caddy:**

```
osp.congty.vn {
  encode gzip
  reverse_proxy 127.0.0.1:3000
  header Strict-Transport-Security "max-age=31536000; includeSubDomains"
}
```

**nginx:**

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

La aplicación ve la IP del proxy; por ello, **el límite por IP debe configurarse en el proxy** ([guía de seguridad](../../SECURITY.md)). [`Dockerfile`](../../../Dockerfile) compila Rust en varias etapas y usa usuario sin privilegios; [`docker-compose.yml`](../../../docker-compose.yml) ofrece PostgreSQL y volumen. Ejecuta `docker compose up --build -d`; `docker compose ps` debe mostrar `osp` y `postgres` healthy.

La medición de referencia de `flows.rs` usa kernel y PostgreSQL real: `cargo test --manifest-path server/Cargo.toml --test flows -- --nocapture`. Es debug build, no pasa por red y no mide carga HTTP de producción; se quitaron cifras del runtime anterior. PostgreSQL permite varios procesos/containers y bloquea escrituras por tenant con advisory transaction locks. Filtros/orden/paginación se ejecutan en PostgreSQL; ajusta índices según cargas reales. CRUD carga hasta 25 filas por página; conciliación puede cargar varias páginas, así que evalúa memoria de DB/navegador para tenants grandes. Réplicas comparten DB y locks, pero cuota Governor es por proceso; aplica límite agregado en proxy.

Verificación Linux aislada, incluida restauración de DB real:

```bash
docker build -t osp-suite:rust-web-verification .
npm run test:container
```

Comprueba health, API de ventas, RLS con rol de app, `pg_dump`/`pg_restore`, reinicio y datos/sesiones restaurados. Usa proyecto, credenciales y volumen temporales separados; no despliega sobre producción existente.

| Tarea diaria | Procedimiento |
|---|---|
| Estado | `GET /api/health` → `{status:"ok", modules, tenants}` |
| Investigar error | Usa `requestId` de respuesta y búscalo en access log |
| Revisar acciones | Settings → Audit log o `GET /api/t/:tid/audit` |
| Automatización fallida | Settings → Event stream; `✕ <module>: <reason>` |
| Revocar acceso urgente | Bloquea usuario (revoca sesiones/tokens) o un token |
| Eliminar empresa | Settings → Data → Danger zone; exporta primero |

Lista de producción: superar [checklist de seguridad](../../SECURITY.md#9-checklist-triển-khai-production); pasar `npm run check` y `npm run e2e`; copias automáticas y al menos una restauración probada; HTTPS/HSTS/límites en proxy; decidir `OSP_SIGNUP`/`OSP_DEMO`; asignar receptor de alertas de interrupción.

## 6. Inicio de sesión único OIDC opcional

Un proveedor OpenID Connect puede servir a todas las cuentas tenant. Define `OSP_OIDC_ISSUER_URL`, `OSP_OIDC_CLIENT_ID`, `OSP_OIDC_CLIENT_SECRET` y `OSP_OIDC_REDIRECT_URI` con la callback pública (normalmente `https://your-host/oidc-callback.html`). Registra esa URI exacta en el proveedor y mantén `OSP_PUBLIC_URL` en el mismo origen HTTPS. El proveedor debe devolver ID token con email verificado; el botón aparece si la configuración es válida. El flujo usa authorization code, PKCE, state, nonce, descubrimiento TLS y cookie HttpOnly cifrada de vida corta. El primer acceso solo enlaza una cuenta existente y activa del tenant indicado con email verificado exactamente igual; nunca crea cuentas ni asigna roles. Los siguientes usan issuer/subject. MFA existente sigue siendo obligatoria. El secreto cliente debe tener al menos 32 bytes, cifra la cookie de flujo y debe mantenerse estable entre réplicas/despliegues.

## 7. Extractos bancarios y webhooks

Integration Hub admite `casso_bank_feed` (Casso Flow v3), `sepay_bank_feed` (SePay), `plaid_bank_feed` (Plaid), `salt_edge_bank_feed` (Salt Edge). Recuperan/reciben operaciones para conciliar; no inician pagos. Siguen disponibles importaciones CSV, CAMT.053 y OFX/QFX. En Vietnam configura Casso Flow v3 o SePay y asigna cada cuenta bancaria a una cuenta contable. Cobertura/latencia dependen del método del proveedor, banco, tipo de cuenta y suscripción: Casso documenta API oficial y conexiones programadas/RPA; SePay documenta API bancaria y feeds SMS. La disponibilidad internacional depende de institución/producto. Los mercados de datos bancarios de Plaid incluyen EE. UU., Canadá, Reino Unido y países europeos listados; no incluye Vietnam. Comprueba la cobertura vigente de Salt Edge para país/banco; no supongas que admite Vietnam. La cobertura cambia independientemente de OSP. Referencias: [cobertura Casso](https://casso.vn/api-ngan-hang/), [Casso Flow v3](https://flow.casso.vn/docs/), [guía bancaria SePay](https://docs.sepay.vn/them-tai-khoan-ngan-hang.html), [países Plaid](https://support.plaid.com/hc/en-us/articles/27895826947735-What-Plaid-products-are-supported-in-each-country-and-region), [cobertura Salt Edge](https://www.saltedge.com/products/account_information/coverage), [API Salt Edge](https://docs.saltedge.com/v6/api_reference/).

Expón `POST /api/hooks/bank-feed/{tenantId}/{connectorId}` mediante HTTPS y conserva en el proxy el JSON original y los headers del proveedor. Define un secreto runtime por conector habilitado con prefijo `OSP_BANK_WEBHOOK_SECRET_<UPPERCASE_NAME>`; el conector solo guarda el nombre de variable y el mapeo de cuenta. SePay requiere HMAC-SHA256, JSON y `webhook_account_number` coincidente; Casso legacy usa header `secure-token` y `webhook_account_id` coincidente. Nunca guardes el valor secreto en JSON del conector ni en control de versiones. Casso V2 no está activado porque su payload publicado no identifica dirección firmada de transacción ni la subcuenta Casso necesaria para mapear con seguridad.

## 8. Despliegue en K3s mediante GitHub Actions

El repositorio incluye un bundle Kustomize para K3s; el workflow despliega tras publicar una imagen desde `main`. Configura el **secret** de GitHub Actions `KUBECONFIG` con un kubeconfig autorizado para el clúster y la **variable** `K3S_HOST` con el hostname DNS HTTPS real en minúsculas. Si la imagen GHCR es privada, añade el **secret** `GHCR_PULL_TOKEN` con permiso `read:packages`; `GHCR_PULL_USERNAME` es opcional y, si falta, se usa el actor del workflow. El namespace `osp` debe tener un Secret `osp-tls` de tipo `kubernetes.io/tls`, con certificado y clave privada válidos para ese `K3S_HOST` exacto; CI comprueba el tipo y el hostname del certificado antes de aplicar los manifests. Sin `KUBECONFIG`, se omite el despliegue. Consulta la [guía del bundle K3s](../../../deploy/k3s/README.md) para StorageClass persistente, secretos, configuración y operaciones.
