import "dotenv/config";
import { createPaymentAdapter } from "@/modules/payment-doku";

// Diagnosa kredensial DOKU tanpa menyentuh uang.
//   npx tsx scripts/doku-check.ts            -> cek token B2B saja
//   npx tsx scripts/doku-check.ts --qr 1000  -> buat QR nyata Rp1.000 lalu batalkan (Cancel QRIS)
//
// Tanpa --qr, tidak ada QR yang dibuat, jadi tidak ada kode yang bisa dibayar
// orang lain. Dengan --qr, QR benar-benar terbit di akun DOKU (bila base URL
// produksi) dan langsung di-expire di akhir skrip.

const mode = process.env.PAYMENT_MODE ?? "mock";
const baseUrl = process.env.DOKU_BASE_URL ?? "(kosong)";

function mask(value?: string) {
  if (!value) return "(kosong)";
  return value.length <= 8 ? "***" : `${value.slice(0, 6)}…${value.slice(-3)}`;
}

async function main() {
  console.log(`PAYMENT_MODE         : ${mode}`);
  console.log(`DOKU_BASE_URL        : ${baseUrl}`);
  console.log(`DOKU_CLIENT_ID       : ${mask(process.env.DOKU_CLIENT_ID)}`);
  console.log(`DOKU_SECRET_KEY      : ${mask(process.env.DOKU_SECRET_KEY)}`);
  console.log(`DOKU_MERCHANT_ID     : ${process.env.DOKU_MERCHANT_ID ?? "(kosong)"}`);
  console.log(`DOKU_TERMINAL_ID     : ${process.env.DOKU_TERMINAL_ID ?? "(kosong)"}`);
  console.log(`DOKU_POSTAL_CODE     : ${process.env.DOKU_POSTAL_CODE ?? "(default 10110)"}`);
  console.log(`DOKU_PRIVATE_KEY_PATH: ${process.env.DOKU_PRIVATE_KEY_PATH ?? "(kosong)"}`);

  if (mode !== "doku") {
    console.log("\nCatatan: PAYMENT_MODE bukan doku, jadi yang dipakai adalah adapter mock.");
  }

  const adapter = createPaymentAdapter();

  try {
    const ok = adapter.ping ? await adapter.ping() : false;
    console.log(`\nToken B2B            : ${ok ? "OK, kredensial dan private key cocok" : "GAGAL"}`);
  } catch (error) {
    console.log(`\nToken B2B            : GAGAL -> ${(error as Error).message}`);
    console.log("Petunjuk: periksa client id/secret, berkas private key, dan apakah server ini diizinkan DOKU.");
    return;
  }

  const qrIndex = process.argv.indexOf("--qr");
  if (qrIndex === -1) {
    console.log("\nSelesai tanpa membuat QR. Tambahkan --qr <nominal> untuk uji generate + cancel.");
    return;
  }

  const amount = Number(process.argv[qrIndex + 1]);
  if (!Number.isFinite(amount) || amount < 1) {
    console.log("Nominal tidak valid. Contoh: --qr 1000");
    return;
  }

  const partnerReferenceNo = `CHECK${Date.now().toString().slice(-10)}`;
  const validity = new Date(Date.now() + 5 * 60_000);

  try {
    const qr = await adapter.generateQr({ partnerReferenceNo, amountIdr: Math.round(amount), validityPeriod: validity });
    console.log(`\nGenerate QRIS        : OK`);
    console.log(`  partnerReferenceNo : ${partnerReferenceNo}`);
    console.log(`  referenceNo        : ${qr.referenceNo}`);
    console.log(`  nama merchant      : ${(qr as { merchantName?: string }).merchantName ?? "(tidak dikirim)"}`);
    console.log(`  masa berlaku       : ${qr.expiresAt.toISOString()}`);
    console.log(`  qrContent          : ${qr.qrContent.slice(0, 60)}… (${qr.qrContent.length} karakter)`);

    const status = await adapter.queryQr(partnerReferenceNo, qr.referenceNo);
    console.log(`  query setelah buat : ${status.status}`);

    await adapter.cancelQr(partnerReferenceNo, qr.referenceNo);
    console.log(`  cancel             : OK, QR tidak bisa dibayar lagi`);
  } catch (error) {
    console.log(`\nGenerate QRIS        : GAGAL -> ${(error as Error).message}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
