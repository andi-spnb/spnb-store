import "dotenv/config";
import { prisma } from "../src/lib/prisma";

// Atur peran pengguna: npm run role -- email@contoh.com OWNER
// Dipakai sekali untuk menetapkan OWNER pertama; setelah itu lewat /admin/pengguna.

async function main() {
  const [email, role] = process.argv.slice(2);
  if (!email || !["CUSTOMER", "STAFF", "OWNER"].includes(role ?? "")) {
    console.error("Pemakaian: npm run role -- email@contoh.com CUSTOMER|STAFF|OWNER");
    process.exitCode = 1;
    return;
  }
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    console.error(`Pengguna ${email} tidak ditemukan.`);
    process.exitCode = 1;
    return;
  }
  await prisma.user.update({ where: { id: user.id }, data: { role: role as "CUSTOMER" | "STAFF" | "OWNER" } });
  await prisma.auditLog.create({
    data: { action: "USER_ROLE", entityType: "user", entityId: user.id, after: { role, via: "cli" } },
  });
  console.log(`${email} sekarang ${role}.`);
  await prisma.$disconnect();
}

main();
