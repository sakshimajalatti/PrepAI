#!/usr/bin/env bash
# One-time setup for the in-cluster Gitea (safe to re-run). Prints no secrets.
#   1. admin user "proprep" with a random password (stored ONLY in a k8s Secret)
#   2. a READ-ONLY token for ArgoCD, registered as an ArgoCD repository credential
#
# Get the admin password later (e.g. for the Gitea web UI):
#   kubectl -n gitops get secret gitea-admin -o jsonpath='{.data.password}' | base64 -d
set -euo pipefail
NS=gitops
USER_NAME=proprep
REPO_URL="http://gitea.gitops.svc.cluster.local:3000/${USER_NAME}/proprep-deploy.git"
gitea() { kubectl -n "$NS" exec deploy/gitea -- gitea "$@"; }

# 1. admin password -> Secret (generated once)
if ! kubectl -n "$NS" get secret gitea-admin >/dev/null 2>&1; then
  kubectl -n "$NS" create secret generic gitea-admin \
    --from-literal=username="$USER_NAME" \
    --from-literal=password="$(head -c 24 /dev/urandom | base64 | tr -d '/+=')" >/dev/null
fi
PASS="$(kubectl -n "$NS" get secret gitea-admin -o jsonpath='{.data.password}' | base64 -d)"

# 2. the Gitea user (ignore "already exists")
gitea admin user create --username "$USER_NAME" --password "$PASS" --email proprep@example.local \
  --admin --must-change-password=false >/dev/null 2>&1 || true

# 3. read-only token for ArgoCD (scope read:repository: can clone, can't push)
if ! kubectl -n argocd get secret repo-proprep-deploy >/dev/null 2>&1; then
  TOKEN="$(gitea admin user generate-access-token --username "$USER_NAME" --token-name "argocd-$(date +%s)" \
    --scopes read:repository --raw 2>/dev/null | tr -d '\r\n')"
  # ArgoCD discovers repository credentials by this LABEL.
  kubectl -n argocd create secret generic repo-proprep-deploy \
    --from-literal=type=git --from-literal=url="$REPO_URL" \
    --from-literal=username="$USER_NAME" --from-literal=password="$TOKEN" \
    --dry-run=client -o yaml \
    | kubectl label --local -f - argocd.argoproj.io/secret-type=repository -o yaml \
    | kubectl apply -f - >/dev/null
fi
echo "Gitea user '$USER_NAME' ready; ArgoCD repository credential (read-only) ready."
