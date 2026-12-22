#!/usr/bin/env bash
# Creates/updates the "app-secrets" Secret from server/.env WITHOUT printing
# any value, and without writing secrets anywhere except a private temp file
# that is deleted on exit.
#
#   bash k8s/create-secrets.sh
#
# The S3 (RustFS) credentials are generated randomly on the first run and
# reused afterwards. They only matter inside the cluster.
set -euo pipefail

ENV_FILE="$(dirname "$0")/../server/.env"
NS=proprep
KEYS="JWT_SECRET JWT_REFRESH_SECRET GROQ_API_KEY GROQ_MODEL GROQ_API_BASE_URL SARVAM_API_KEY"

[ -f "$ENV_FILE" ] || { echo "server/.env not found" >&2; exit 1; }

umask 077
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT

for key in $KEYS; do
  # last KEY=VALUE line wins; strip CR (Windows line endings) and surrounding quotes
  line="$(grep -E "^[[:space:]]*${key}[[:space:]]*=" "$ENV_FILE" | tail -1 || true)"
  [ -z "$line" ] && continue
  value="${line#*=}"
  value="$(printf '%s' "$value" | tr -d '\r' | sed -E 's/^[[:space:]]+|[[:space:]]+$//g; s/^"(.*)"$/\1/; s/^'"'"'(.*)'"'"'$/\1/')"
  printf '%s=%s\n' "$key" "$value" >> "$TMP"
done

# Reuse existing S3 credentials if the Secret already exists, otherwise generate them.
existing() { kubectl -n "$NS" get secret app-secrets -o "jsonpath={.data.$1}" 2>/dev/null | base64 -d 2>/dev/null || true; }
S3_ACCESS="$(existing S3_ACCESS_KEY)"; S3_SECRET="$(existing S3_SECRET_KEY)"
[ -n "$S3_ACCESS" ] || S3_ACCESS="proprep"
[ -n "$S3_SECRET" ] || S3_SECRET="$(head -c 24 /dev/urandom | base64 | tr -d '/+=')"
printf 'S3_ACCESS_KEY=%s\nS3_SECRET_KEY=%s\n' "$S3_ACCESS" "$S3_SECRET" >> "$TMP"

# --dry-run=client -o yaml | apply  = create OR update (idempotent: safe to re-run)
kubectl -n "$NS" create secret generic app-secrets --from-env-file="$TMP" --dry-run=client -o yaml \
  | kubectl apply -f - >/dev/null

echo "Secret app-secrets updated with keys: $(cut -d= -f1 "$TMP" | tr '\n' ' ')"
