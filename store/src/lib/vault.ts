import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Credential vault (docs/03 bagian 8): AES-256-GCM, nonce unik per catatan,
// key_id untuk rotasi. Kunci dari CREDENTIAL_KEYS="keyId:kunciBase64,keyId2:...".
// Kehilangan kunci = kehilangan seluruh kredensial; kunci dicadangkan terpisah
// dari backup database.

export class VaultError extends Error {}

export type EncryptedField = { keyId: string; nonce: string; ciphertext: string };

let keys: Map<string, Buffer> | null = null;

function loadKeys(): Map<string, Buffer> {
  if (keys) return keys;
  const raw = process.env.CREDENTIAL_KEYS;
  if (!raw) throw new VaultError("CREDENTIAL_KEYS wajib diisi (keyId:kunciBase64)");
  keys = new Map();
  for (const part of raw.split(",")) {
    const [id, b64] = part.trim().split(":");
    if (!id || !b64) throw new VaultError(`Entri CREDENTIAL_KEYS tidak valid: ${part.trim().slice(0, 12)}…`);
    const key = Buffer.from(b64, "base64");
    if (key.length !== 32) throw new VaultError(`Kunci ${id} harus 32 byte (base64)`);
    keys.set(id, key);
  }
  if (keys.size === 0) throw new VaultError("CREDENTIAL_KEYS kosong");
  return keys;
}

function activeKey(): [string, Buffer] {
  const k = loadKeys();
  const first = k.entries().next();
  if (!first.value) throw new VaultError("CREDENTIAL_KEYS kosong");
  return [first.value[0], first.value[1]];
}

/** Enkripsi teks menjadi komponen terpisah (untuk kolom ciphertext/nonce/key_id). */
export function encryptField(plaintext: string): EncryptedField {
  const [id, key] = activeKey();
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    keyId: id,
    nonce: nonce.toString("base64"),
    ciphertext: Buffer.concat([tag, enc]).toString("base64"),
  };
}

/** Dekripsi komponen; melempar VaultError bila kunci tidak dikenal atau data rusak. */
export function decryptField(field: EncryptedField): string {
  const key = loadKeys().get(field.keyId);
  if (!key || !field.nonce || !field.ciphertext) throw new VaultError("Format kredensial tidak valid");
  const data = Buffer.from(field.ciphertext, "base64");
  const tag = data.subarray(0, 16);
  const enc = data.subarray(16);
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(field.nonce, "base64"));
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
  } catch {
    throw new VaultError("Dekripsi gagal: data rusak atau kunci salah");
  }
}

/** Bentuk satu string "keyId:nonce:ciphertext" untuk kolom teks tunggal. */
export function encryptString(plaintext: string): string {
  const f = encryptField(plaintext);
  return `${f.keyId}:${f.nonce}:${f.ciphertext}`;
}

export function decryptString(payload: string): string {
  const [keyId, nonce, ciphertext] = payload.split(":");
  return decryptField({ keyId: keyId ?? "", nonce: nonce ?? "", ciphertext: ciphertext ?? "" });
}
