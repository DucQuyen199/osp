#!/bin/sh
set -eu

namespace=${OSP_K8S_NAMESPACE:-osp}
secret_name=${OSP_K8S_SECRET_NAME:-osp-runtime}

if ! command -v openssl >/dev/null 2>&1; then
  printf '%s\n' 'openssl is required to generate database passwords.' >&2
  exit 1
fi

if ! command -v kubectl >/dev/null 2>&1; then
  printf '%s\n' 'kubectl is required to create the Kubernetes Secret.' >&2
  exit 1
fi

if ! kubectl get namespace "$namespace" >/dev/null 2>&1; then
  printf 'Namespace %s does not exist; apply the Kustomize bundle first.\n' "$namespace" >&2
  exit 1
fi

if kubectl get secret "$secret_name" --namespace "$namespace" >/dev/null 2>&1; then
  printf 'Secret %s already exists in namespace %s; refusing to generate or rotate database credentials.\n' \
    "$secret_name" "$namespace" >&2
  printf '%s\n' 'Use the coordinated PostgreSQL credential-rotation procedure instead.' >&2
  exit 1
fi

admin_password=$(openssl rand -hex 32)
app_password=$(openssl rand -hex 32)
secret_file=$(mktemp)
trap 'rm -f "$secret_file"; unset admin_password app_password' EXIT HUP INT TERM
chmod 600 "$secret_file"

cat >"$secret_file" <<EOF
POSTGRES_PASSWORD=$admin_password
OSP_DB_PASSWORD=$app_password
DATABASE_URL=postgresql://osp_app:$app_password@postgres:5432/osp?sslmode=disable
EOF

kubectl create secret generic "$secret_name" \
  --namespace "$namespace" \
  --from-env-file="$secret_file"

printf 'Created Secret %s in namespace %s.\n' "$secret_name" "$namespace"
