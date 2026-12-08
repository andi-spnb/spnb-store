#!/bin/sh
# Pekerja terjadwal (docs: DEPLOY.md bagian 6): sinkron katalog supplier,
# sapu status pembayaran, dan kirim antrean notifikasi WhatsApp tiap 60 detik.
set -u
echo "[jobs] mulai; interval 60 detik"
while true; do
  npm run sync --silent || echo "[jobs] sync gagal"
  npm run pay:sweep --silent || echo "[jobs] pay:sweep gagal"
  npm run wa:drain --silent || echo "[jobs] wa:drain gagal"
  sleep 60
done
