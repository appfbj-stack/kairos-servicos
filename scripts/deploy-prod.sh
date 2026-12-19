#!/usr/bin/env bash
# Deploy seguro e isolado do Kairós Serviços em produção (/opt/kairos-servicos).
# Fluxo:
#   1. Backup automático do PostgreSQL em /root/backups/kairos-servicos/
#   2. Snapshot (:rollback) das imagens Docker atuais
#   3. git pull --ff-only origin main
#   4. Build e subida controlada de api + web (sem afetar pg/minio nem outros apps)
#   5. Migrations Drizzle idempotentes
#   6. Smoke tests automáticos (local + HTTPS)

set -euo pipefail

APP_DIR="/opt/kairos-servicos"
BACKUP_DIR="/root/backups/kairos-servicos"
TS="$(date +%F-%H%M)"

cd "$APP_DIR"

echo "=== 1. BACKUP AUTOMÁTICO DO POSTGRESQL ==="
mkdir -p "$BACKUP_DIR"
docker exec kairos-servicos-pg pg_dump -U kairos_servicos kairos_servicos | gzip > "${BACKUP_DIR}/db-pre-${TS}.sql.gz"
chmod 600 "${BACKUP_DIR}/db-pre-${TS}.sql.gz"
ls -lh "${BACKUP_DIR}/db-pre-${TS}.sql.gz"

echo "=== 2. TAG DE ROLLBACK DAS IMAGENS ATUAIS ==="
docker image inspect kairos-servicos-api:latest >/dev/null 2>&1 && docker tag kairos-servicos-api:latest kairos-servicos-api:rollback || true
docker image inspect kairos-servicos-web:latest >/dev/null 2>&1 && docker tag kairos-servicos-web:latest kairos-servicos-web:rollback || true

echo "=== 3. ATUALIZANDO CÓDIGO (origin/main) ==="
git pull --ff-only origin main
git log --oneline -n 2

echo "=== 4. REBUILD & RESTART ISOLADO (api + web) ==="
docker compose -p kairos-servicos -f docker-compose.prod.yml --env-file .env up -d --build api web
sleep 10

echo "=== 5. APLICANDO MIGRATIONS DRIZZLE ==="
if [ -d "${APP_DIR}/server/drizzle" ]; then
  docker cp "${APP_DIR}/server/drizzle/." kairos-servicos-api:/app/drizzle/
  docker exec kairos-servicos-api npx --yes tsx src/db/migrate.ts
fi

echo "=== 6. SMOKE TESTS DE PRODUÇÃO ==="
curl -fsS http://127.0.0.1:3151/health
echo ""
curl -fsSI https://servicos.kairostecnologia.cloud | head -n 4
curl -fsS https://servicos.kairostecnologia.cloud/api/plans >/dev/null && echo "PLANS_API_OK"
WEBHOOK_CODE=$(curl -sS -o /dev/null -w "%{http_code}" -X POST -H "Content-Type: application/json" -d '{"event":"ping"}' https://servicos.kairostecnologia.cloud/api/webhooks/cakto)
echo "WEBHOOK_UNSIGNED_HTTP=${WEBHOOK_CODE}"
if [ "$WEBHOOK_CODE" != "401" ]; then
  echo "ERRO: webhook deveria retornar 401 sem assinatura!"
  exit 1
fi

echo "=== DEPLOY SEGURO CONCLUÍDO COM SUCESSO ==="
