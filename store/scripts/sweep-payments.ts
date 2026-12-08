import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { queryAndMaybeMarkPaid } from "../src/modules/orders/payment";
import { sweepExpiredHolds } from "../src/modules/stock/holds";

// Sapu pembayaran (D-42, docs/03 bagian 6.6). Dijalankan berkala:
//   npm run pay:sweep
//
// Untuk setiap pembayaran PENDING yang (a) sudah lewat masa bayar atau
// (b) belum ditanya ke penyedia lebih dari 55 detik, jalankan satu query status.
// Query ini yang menyelamatkan pembayaran "dibayar lalu tab ditutup": tanpa itu
// pesanan bisa ditandai kedaluwarsa padahal uangnya sudah masuk.
// Pembayaran yang memang belum dibayar lalu kedaluwarsa ditutup di fungsi yang
// sama (Cancel QRIS + PAYMENT_EXPIRED + stok dilepas).

const QUERY_EVERY_MS = 55_000;

async function main() {
  const now = Date.now();

  const due = await prisma.payment.findMany({
    where: {
      status: "PENDING",
      OR: [
        { expiresAt: { lt: new Date(now) } },
        { lastQueryAt: null },
        { lastQueryAt: { lt: new Date(now - QUERY_EVERY_MS) } },
      ],
    },
    include: { order: { select: { orderNo: true } } },
    orderBy: { createdAt: "asc" },
    take: 200,
  });

  let paid = 0;
  let expired = 0;
  let mismatch = 0;
  let pending = 0;

  for (const payment of due) {
    try {
      const result = await queryAndMaybeMarkPaid(payment.order.orderNo);
      if (result.paymentStatus === "PAID") paid += 1;
      else if (result.paymentStatus === "EXPIRED") expired += 1;
      else if (result.paymentStatus === "MISMATCH") mismatch += 1;
      else pending += 1;
    } catch (error) {
      console.error(`gagal memeriksa ${payment.order.orderNo}:`, (error as Error).message);
    }
  }

  console.log(`pembayaran diperiksa: ${due.length} (lunas ${paid}, kedaluwarsa ${expired}, nominal tidak cocok ${mismatch}, masih menunggu ${pending})`);

  const holds = await sweepExpiredHolds();
  console.log(`tahanan stok kedaluwarsa dilepas: ${holds}`);
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
