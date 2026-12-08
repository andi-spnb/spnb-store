import { sendText, getState } from "./state.js";

// Antrean kirim in-process (docs/05 bagian 4): satu per satu dengan jeda acak
// 3-6 detik, menahan pengiriman saat koneksi terputus sampai tersambung lagi.

type Job = { target: string; message: string; jobId: string };

const queue: Job[] = [];
let draining = false;
let sequence = 0;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const suffix = (target: string) => target.slice(-4).replace(/\D/g, "*");

/** Masukkan ke antrean; balikan id antrean (respons HTTP 200 sesuai kontrak). */
export function enqueue(target: string, message: string): { id: string } {
  sequence += 1;
  const jobId = `q-${Date.now()}-${sequence}`;
  queue.push({ target, message, jobId });
  void drain();
  return { id: jobId };
}

async function drain(): Promise<void> {
  if (draining) return;
  draining = true;
  while (queue.length) {
    if (getState() !== "connected") {
      // Tahan sampai tersambung kembali (docs/05 bagian 4.3).
      await wait(2_000);
      continue;
    }
    const job = queue.shift()!;
    try {
      const result = await sendText(job.target, job.message);
      console.log(`[queue] ${job.jobId} terkirim (wa-id ${result.id}) ke ***${suffix(job.target)}`);
    } catch (error) {
      console.error(`[queue] ${job.jobId} gagal: ${error instanceof Error ? error.message : error} ke ***${suffix(job.target)}`);
    }
    await wait(3_000 + Math.random() * 3_000);
  }
  draining = false;
}
