# OSP Suite

**Idioma:** [Tiếng Việt](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [日本語](README.ja.md) · [Français](README.fr.md) · [Índice de documentación](docs/i18n/README.md)

Suite modular de gestión empresarial para ERP, CRM, contabilidad, RR. HH., inventario, POS, comercio electrónico y más, para **22 sectores**. Cada contexto delimitado tiene código y límites propios dentro de un monolito modular Rust. Todo se ejecuta como una aplicación sobre PostgreSQL compartido; los flujos entre módulos se coordinan mediante eventos dentro de la misma transacción.

| | |
|---|---|
| Módulos | 51 (núcleo, ventas, cadena de suministro, finanzas, RR. HH., operaciones, plataforma y sectores) |
| Tipos de datos · eventos | 210 · 963 |
| Flujos entre módulos | Handlers Rust en contextos delimitados; el catálogo ya no contiene reglas de negocio JSON |
| Paquetes sectoriales | 22 |
| Comprobaciones de compilación/catálogo | `npm run check`; CI también ejecuta `npm test`, `npm run e2e` y `npm run test:container` |

La capa web usa Axum, Tower HTTP y Governor para enrutamiento, streaming de archivos, gzip, revalidación de caché, trazas y cuotas de solicitudes. La decisión sobre bibliotecas está documentada en [ADR-0008](docs/adr/0008-rust-web-libraries.md). `npm run test:container` ensaya la imagen Linux y la copia/restauración con recursos Docker temporales separados; consulta la [guía de despliegue](docs/i18n/es/DEPLOYMENT.md).

> **Estado: v0.2 — los 22 paquetes sectoriales ya incluyen el onboarding, los flujos, los workbenches y los paneles iniciales configurados para su alcance.** Al crear un tenant por sector, se aplican sus módulos, terminología, campos de extensión y roles, y se genera el panel sectorial correspondiente. Los workbenches cubren los flujos incluidos en cada paquete. La conciliación bancaria admite Casso/SePay en Vietnam y Plaid/Salt Edge donde los proveedores ofrecen acceso; hay que configurar cuentas/credenciales y mercados compatibles. SePay eInvoice API v1 es asíncrona y requiere asignación de cuenta por tenant y datos completos de factura. OSP aún no ofrece declaraciones contables/fiscales vietnamitas verificadas, adaptadores certificados VNPT/Viettel/MISA, API directas de cada banco ni Zalo. Consulta la [hoja de ruta](docs/ROADMAP.md) para las integraciones pendientes.

La arquitectura del monolito modular Rust se describe en [arquitectura modular Rust](docs/RUST-MODULAR-ARCHITECTURE.md), [guía de estructura de módulos](docs/MODULE-ARCHITECTURE.md) y [ADR-0007](docs/adr/0007-rust-bounded-contexts.md). El runtime empresarial y las API usan Rust; los catálogos de módulos y sectores son JSON. El cliente Vite/React es 100 % TypeScript (`client/src/**/*.ts{,x}`, `allowJs: false`); el resto del repositorio fuera de `client/` permanece en JavaScript/Rust sin TypeScript. La interfaz presenta inicio de sesión, datos ERP, todas las pestañas de configuración del tenant y workbenches para los 22 paquetes sectoriales. Al crear un tenant sectorial se aplica la configuración del paquete, se genera un panel inicial y se abre el workbench sectorial; la puesta en marcha aún requiere los datos empresariales, las cuentas y los servicios de proveedor necesarios para ese tenant.

## Ejecutar con Docker (recomendado)

Requiere Docker Engine y Docker Compose.

```bash
sh deploy/create-env.sh
docker compose up --build -d
# comprobación interna: http://127.0.0.1:3000
```

Compose ejecuta dos contenedores: `osp` (API Rust y cliente React compilado) y `postgres` (PostgreSQL 17); los datos de PostgreSQL se guardan en el volumen `osp-postgres`. El script crea dos contraseñas distintas en `.env`. Antes del primer registro, configura SMTP o un proveedor de correo HTTPS y `OSP_PUBLIC_URL`; el registro se bloquea si no se puede enviar el correo de verificación. El registro se habilita temporalmente para crear el primer tenant/admin y luego se desactiva según la [guía de despliegue](docs/i18n/es/DEPLOYMENT.md). La aplicación solo escucha en loopback y debe estar detrás de un proxy inverso HTTPS.

La página inicial permite **iniciar sesión**, **crear una empresa por sector** o **probar la demo** cuando `OSP_DEMO=1`.

Para ejecutar directamente el binario Rust fuera de Docker, `DATABASE_URL` debe apuntar a PostgreSQL con un rol sin `SUPERUSER` ni `BYPASSRLS`:

```bash
# desarrollo con PostgreSQL integrado
npm run dev

# versión release con PostgreSQL externo
npm start
```

### Ejecutar Rust con un conjunto de módulos

```bash
npm run build
OSP_DEFS=definitions OSP_PUBLIC=client-dist OSP_MODULES=crm,sales,accounting cargo run --manifest-path server/Cargo.toml
```

### Comprobaciones de calidad

```bash
npm run check          # check-no-typescript + CSP + traducciones + tsc + fmt + cargo check + lint del catálogo + vite build
npm test               # pruebas unitarias/de integración de Rust
npm run e2e            # interfaz con Chrome real + accesibilidad (requiere Chrome/Edge)
npm run backup         # copia en caliente; cifrada si se define OSP_BACKUP_ENCRYPTION_KEY
npm run test:backup-crypto # comprueba el cifrado y detecta archivos modificados
```

## Estructura del repositorio

```text
server/src/        Servidor Rust, kernel, API HTTP, migraciones PostgreSQL + RLS
client/src/        Interfaz React + TypeScript
client/public/app/ Recursos estáticos incluidos con el cliente
definitions/modules/<id>.json   Esquema de catálogo, estado, integraciones y seeds cargados directamente por Rust
definitions/verticals/<id>.json Configuración de paquete sectorial
tools/             Lint, generación de documentación, creación de módulos, copias
tests/e2e/         Pruebas de interfaz
docs/              Documentación
```

## Documentación

Índice completo: **[docs/README.md](docs/README.md)**

| | |
|---|---|
| [Arquitectura](docs/ARCHITECTURE.md) · [ADR](docs/adr) | Cómo se relacionan los módulos y por qué se diseñaron así |
| [Arquitectura Rust de contextos delimitados](docs/RUST-MODULAR-ARCHITECTURE.md) · [ADR-0007](docs/adr/0007-rust-bounded-contexts.md) | Límites, reglas de dependencias y orden de migración |
| [Guía de estructura de módulos](docs/MODULE-ARCHITECTURE.md) | Responsabilidades por capa, reglas de transacción/tenant y módulo BI de ejemplo |
| [Sistema de diseño](docs/DESIGN-SYSTEM.md) | Tokens, componentes, patrones de pantalla, accesibilidad y tono |
| [Arquitectura frontend React](docs/FRONTEND-ARCHITECTURE.md) | Rutas, shell de la aplicación, componentes compartidos, estilos y convenciones |
| [API](docs/API.md) · [OpenAPI](docs/openapi.json) | Integración |
| [Crear módulos / sectores](docs/MODULE-AUTHORING.md) | Añadir un módulo o sector |
| [Despliegue](docs/i18n/es/DEPLOYMENT.md) | Producción, copias y dimensionamiento |
| [Seguridad](docs/SECURITY.md) | Controles implementados y pendientes, lista de verificación |
| [Hoja de ruta](docs/ROADMAP.md) | Trabajo pendiente y prioridades |
| [Catálogo de módulos](docs/MODULE-CATALOG.md) · [Mapa de integraciones](docs/INTEGRATION-MAP.md) · [22 sectores](docs/VERTICALS.md) | Referencia generada |

## Contribuir

Consulta [CONTRIBUTING.md](docs/CONTRIBUTING.md). Historial de cambios: [CHANGELOG.md](CHANGELOG.md).
