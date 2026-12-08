import "dotenv/config";
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { startGateway, getState, getQr, logout } from "./state.js";
import { enqueue } from "./queue.js";

// Gateway WhatsApp SPNB DIGITAL (docs/05-gateway-whatsapp.md).
// Endpoint: POST /send, GET /status, GET /qr, POST /logout.
// Autentikasi bearer; port hanya di jaringan internal/Docker.

const PORT = Number(process.env.WA_PORT ?? 8900);
const HOST = process.env.WA_HOST ?? "0.0.0.0";

// Token wajib; bila kosong, dibuat acak dan dicetak (aman by default).
let TOKEN = process.env.WA_API_TOKEN ?? "";
if (!TOKEN) {
  TOKEN = randomBytes(32).toString("base64url");
  console.log("[gateway] WA_API_TOKEN kosong; token sementara dibuat otomatis (set di .env):");
  console.log(`[gateway] WA_API_TOKEN=${TOKEN}`);
}

function authorized(req: import("node:http").IncomingMessage): boolean {
  const header = req.headers.authorization ?? "";
  return header === `Bearer ${TOKEN}`;
}

function readBody(req: import("node:http").IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 64_000) {
        reject(new Error("payload terlalu besar"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

function json(res: import("node:http").ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

const TARGET_RE = /^\+\d{8,15}$/;

const server = createServer(async (req, res) => {
  const url = (req.url ?? "").split("?")[0];

  if (!authorized(req)) {
    json(res, 401, { error: "token tidak valid" });
    return;
  }

  if (req.method === "POST" && url === "/send") {
    let body: { target?: string; message?: string };
    try {
      body = JSON.parse(await readBody(req));
    } catch {
      json(res, 400, { error: "body JSON tidak valid" });
      return;
    }
    const target = (body.target ?? "").trim();
    const message = (body.message ?? "").trim();
    if (!TARGET_RE.test(target)) {
      json(res, 400, { error: "target harus format E.164, contoh +6281234567890" });
      return;
    }
    if (!message || message.length > 4096) {
      json(res, 400, { error: "message wajib diisi, maksimum 4096 karakter" });
      return;
    }
    if (getState() !== "connected") {
      json(res, 503, { error: "gateway belum terhubung ke WhatsApp" });
      return;
    }
    json(res, 200, enqueue(target, message));
    return;
  }

  if (req.method === "GET" && url === "/status") {
    json(res, 200, { state: getState() });
    return;
  }

  if (req.method === "GET" && url === "/qr") {
    const qr = getQr();
    if (!qr) {
      json(res, 404, { error: getState() === "connected" ? "sudah terhubung, tidak perlu QR" : "QR belum tersedia" });
      return;
    }
    json(res, 200, { qr });
    return;
  }

  if (req.method === "POST" && url === "/logout") {
    await logout();
    json(res, 200, { ok: true });
    return;
  }

  json(res, 404, { error: "endpoint tidak ditemukan" });
});

server.listen(PORT, HOST, () => {
  console.log(`[gateway] listen di ${HOST}:${PORT} (internal only)`);
});

void startGateway();
