import makeWASocket, {
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  DisconnectReason,
} from "@whiskeysockets/baileys";
import QRCode from "qrcode";
import path from "node:path";

// Koneksi WhatsApp (Baileys, multi-device): satu nomor khusus SPNB DIGITAL.
// Sesi disimpan di folder (volume Docker) agar bertahan restart. Koneksi
// putus -> reconnect backoff; logout -> sesi dihapus agar bisa pairing ulang.

export type GatewayState = "starting" | "waiting-qr" | "connected" | "disconnected";

let sock: ReturnType<typeof makeWASocket> | null = null;
let state: GatewayState = "starting";
let qrDataUrl: string | null = null;
let reconnectAttempt = 0;
const BACKOFF_MS = [1_000, 3_000, 8_000, 15_000, 30_000];

const sessionPath = path.resolve(
  process.env.WA_SESSION_PATH ?? path.join(process.cwd(), "session"),
);

function suffix(target: string) {
  return target.slice(-4).replace(/\D/g, "*");
}

export function getState(): GatewayState {
  return state;
}

export function getQr(): string | null {
  return qrDataUrl;
}

export async function startGateway(): Promise<void> {
  const { state: auth, saveCreds } = await useMultiFileAuthState(sessionPath);
  const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }) as never);

  sock = makeWASocket({
    version,
    auth,
    printQRInTerminal: false,
    browser: ["SPNB DIGITAL", "Gateway", "1.0.0"],
    markOnlineOnConnect: false,
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      qrDataUrl = await QRCode.toDataURL(qr, { width: 512, margin: 1 });
      state = "waiting-qr";
      console.log("[wa] menunggu pemindaian QR (GET /qr)");
    }

    if (connection === "open") {
      reconnectAttempt = 0;
      qrDataUrl = null;
      state = "connected";
      console.log("[wa] terhubung ke WhatsApp");
    }

    if (connection === "close") {
      const code = (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
      if (code === DisconnectReason.loggedOut) {
        state = "disconnected";
        qrDataUrl = null;
        console.log("[wa] sesi logout dari perangkat. POST /logout lalu pairing ulang via /qr");
        return;
      }
      state = "disconnected";
      const delay = BACKOFF_MS[Math.min(reconnectAttempt, BACKOFF_MS.length - 1)];
      reconnectAttempt += 1;
      console.log(`[wa] koneksi terputus (kode ${code ?? "?"}); sambung ulang dalam ${delay / 1000}s`);
      setTimeout(() => void startGateway(), delay);
    }
  });
}

/** Kirim pesan teks; hanya saat terhubung. */
export async function sendText(target: string, message: string): Promise<{ id: string }> {
  if (state !== "connected" || !sock) throw new Error("not-connected");
  const jid = `${target.replace(/\D/g, "")}@s.whatsapp.net`;
  const result = await sock.sendMessage(jid, { text: message });
  return { id: result?.key?.id ?? "" };
}

/** Logout: putuskan sesi dan hapus kredensial agar bisa pairing ulang. */
export async function logout(): Promise<void> {
  try {
    await sock?.logout();
  } catch {
    // sesi mungkin sudah tidak valid; tetap bersihkan
  }
  sock?.end(undefined);
  sock = null;
  qrDataUrl = null;
  state = "disconnected";
  console.log(`[wa] sesi dihapus dari ${sessionPath}`);
  await startGateway();
}
