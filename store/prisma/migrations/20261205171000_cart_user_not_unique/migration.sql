-- Satu pengguna bisa punya banyak keranjang sepanjang waktu; yang unik hanya
-- keranjang berstatus ACTIVE (partial index carts_one_active_per_user).
ALTER TABLE "carts" DROP CONSTRAINT IF EXISTS "carts_user_id_key";
DROP INDEX IF EXISTS "carts_user_id_key";
