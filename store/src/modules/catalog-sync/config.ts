// Daftar blokir keputusan pemilik: produk supplier yang tidak dijual via toko
// (D-35). Disimpan per external_id agar tetap presisi walau nama berubah.
export const BLOCKED_SUPPLIER_IDS = new Set([
  "6ac810236598fac22704f454", // DANA Fresh
  "6972e23f86b1707c4ab420c4", // Email Fresh
  "68cb7df249b413be5b3ee624", // GSuite Payment
  "699fa04686b1707c4a3565d2", // Getcontact
]);

export const BLOCKED_REASON = "Diblokir keputusan pemilik: produk ini tidak dijual melalui toko.";

export const UNCATEGORIZED_SLUG = "lainnya";
