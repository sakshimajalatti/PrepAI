#!/usr/bin/env bash
# Creates the Grafana admin login (once). The password is random and is never
# printed or written to a file: it exists only in the Kubernetes Secret.
#
#   ./monitoring/create-secrets.sh
#   # read it when you need it:
#   kubectl -n monitoring get secret grafana-admin -o jsonpath='{.data.admin-password}' | base64 -d; echo
set -euo pipefail

kubectl get namespace monitoring >/dev/null 2>&1 || kubectl create namespace monitoring

if kubectl -n monitoring get secret grafana-admin >/dev/null 2>&1; then
  echo "secret/grafana-admin already exists (unchanged)"
  exit 0
fi

PASSWORD="$(openssl rand -base64 24 | tr -d '/+=' | cut -c1-24)"
kubectl -n monitoring create secret generic grafana-admin \
  --from-literal=admin-user=admin \
  --from-literal=admin-password="$PASSWORD"
unset PASSWORD
echo "keys: admin-user, admin-password"
