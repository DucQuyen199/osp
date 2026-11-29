# OSP Suite on K3s

This Kustomize bundle deploys OSP API replicas, background workers, PostgreSQL,
ClusterIP Services, and a Traefik HTTPS Ingress in namespace `osp`. It assumes
K3s Traefik is installed with the `websecure` entrypoint and the cluster has a
default StorageClass. PostgreSQL requests a 20 GiB `ReadWriteOnce` volume. Use a
durable StorageClass with backups for production; the default K3s local-path
volume is node-local.

## Configure the release and hostname

Build and push the repository's `Dockerfile` image to a registry accessible by
every K3s node. Update the `images` entry in `kustomization.yaml` to use that
registry and an immutable release tag. `osp-suite:latest` is the local-image
default. The CI workflow may override it with its published image tag. For a
private registry, configure an image pull Secret for the K3s service account or
the CI workflow's registry pull token; the base manifests do not reference a
possibly missing registry Secret.

Change `osp.example.com` in both `app.yaml` (`OSP_PUBLIC_URL`) and `ingress.yaml`
to the deployment's public HTTPS hostname. The bundle keeps `OSP_SIGNUP=0`.
Configure `OSP_PUBLIC_URL` and SMTP or `OSP_COMM_EMAIL_ENDPOINT` before enabling
first-user signup. For bootstrap, temporarily set `OSP_SIGNUP=1`, then return it
to `0` after creating the first tenant administrator. Set `OSP_TRUSTED_PROXIES`
to the actual Traefik proxy CIDR if the API should use forwarded client IPs for
rate limiting; do not trust arbitrary networks.

Create these Kubernetes Secrets in namespace `osp` before applying workloads:

- `osp-runtime`: required keys `DATABASE_URL`, `POSTGRES_PASSWORD`, and
  `OSP_DB_PASSWORD`. Optional provider credentials can use the environment
  variable names in `app.yaml`, such as `OSP_COMM_SMTP_PASSWORD`,
  `OSP_EINVOICE_TOKEN`, `OSP_OIDC_CLIENT_SECRET`, and
  `OSP_TOTP_ENCRYPTION_KEY`.
- `osp-tls`: a TLS certificate and private key issued for the Ingress hostname.

Point the hostname's DNS record to the external address of K3s Traefik, and
ensure the selected certificate covers that exact hostname.

No Secret values are stored in this bundle. The helper generates independent
random database passwords in a mode-0600 temporary file and streams the
required values to Kubernetes. It exits without changing anything if
`osp-runtime` already exists. Database credential rotation requires a separate
coordinated procedure that changes the PostgreSQL role password, updates the
Secret and application DSN, and rolls out the clients; do not rerun this helper
to rotate credentials. Use your secret manager or CI secret store for
production rotation and optional provider credentials.

```sh
kubectl apply -f deploy/k3s/namespace.yaml
sh deploy/k3s/create-secret.sh
kubectl create secret tls osp-tls -n osp \
  --cert=/secure/path/fullchain.pem --key=/secure/path/privkey.pem
kubectl apply -k deploy/k3s
kubectl rollout status deployment/osp-api -n osp
kubectl rollout status deployment/osp-worker -n osp
kubectl rollout status deployment/osp-postgres -n osp
```

The generated application DSN points to the in-cluster `postgres` Service and
uses `sslmode=disable` because the database is reachable only over the private
cluster network. Enable PostgreSQL TLS and use `sslmode=require` where that
network is not trusted. Keep PostgreSQL ClusterIP-only; the Ingress exposes the
API Service only.

## Runtime settings

API and worker containers run as UID 10001 with read-only root filesystems,
`/tmp` memory volumes, dropped Linux capabilities, no privilege escalation, and
RuntimeDefault seccomp. They do not mount service-account tokens. The API
readiness probe calls `/api/health` (which checks PostgreSQL); liveness checks
the HTTP listener so a database outage does not restart healthy API processes.
The worker has no HTTP health endpoint, so its probes verify that the expected
server process remains running using `/proc/1/comm` and shell built-ins only.
PostgreSQL uses a persistent claim and runs as
the non-root UID used by the repository's `postgres:17-alpine` image.

The API and worker start with two replicas; the worker uses the repo's durable
PostgreSQL job leases and may run concurrently. PostgreSQL runs as one replica.
Back up the PVC and test restores before production use.

## Local manifest validation

Render the bundle without connecting to a cluster:

```sh
kubectl kustomize deploy/k3s
```
