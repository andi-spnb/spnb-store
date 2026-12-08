#!/bin/sh
# Cadangan harian: database, media produk, dan sesi WhatsApp.
# Pasang di crontab VPS: 0 3 * * * /srv/spnb-store/deploy/backup.sh
set -eu
DIR=${BACKUP_DIR:-/srv/backups}
STAMP=$(date +%Y%m%d-%H%M)
mkdir -p "$DIR"

cd "$(dirname "$0")"
docker compose exec -T db pg_dump -U "${POSTGRES_USER:-spnb}" "${POSTGRES_DB:-spnb_store}" \
  | gzip > "$DIR/db-$STAMP.sql.gz"

docker run --rm -v spnb_media:/data -v "$DIR":/backup alpine \
  tar czf "/backup/media-$STAMP.tar.gz" -C /data .

docker run --rm -v spnb_wa-session:/data -v "$DIR":/backup alpine \
  tar czf "/backup/wa-session-$STAMP.tar.gz" -C /data .

find "$DIR" -type f -mtime +14 -delete
echo "cadangan selesai: $DIR"
