import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { drainNotifications } from "../src/modules/notifications/worker";

// Kirim notifikasi yang masuk antrean: npm run wa:drain
// (di produksi dijalankan worker terjadwal; di dev dipicu manual/otomatis.)

async function main() {
  const result = await drainNotifications();
  console.log(`notifikasi: ${result.sent} terkirim, ${result.failed} gagal, ${result.skipped} dilewati`);
  await prisma.$disconnect();
}

main();
