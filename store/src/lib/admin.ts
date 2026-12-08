import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { notFound } from "next/navigation";
import { auth } from "./auth";
import { prisma } from "./prisma";
import type { Session } from "better-auth";

// RBAC admin (docs/03 bagian 8): halaman /admin hanya STAFF/OWNER.
// Pengguna tanpa sesi diarahkan ke /masuk; CUSTOMER mendapat 404 agar
// keberadaan panel tidak terungkap.

export type AdminSession = Session & { user: { id: string; name: string; email: string; role: "STAFF" | "OWNER" } };

export async function requireAdmin(): Promise<AdminSession> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/masuk?next=/admin");
  const role = (session.user as { role?: string }).role;
  if (role !== "STAFF" && role !== "OWNER") notFound();
  return session as unknown as AdminSession;
}

/** Hanya OWNER: pengaturan pengguna, peran, top-up, status BLOCKED (docs/03 bagian 8). */
export async function requireOwner(): Promise<AdminSession> {
  const session = await requireAdmin();
  if (session.user.role !== "OWNER") notFound();
  return session;
}

/** Catat tindakan admin ke audit log (hanya tambah). */
export async function audit(
  actorId: string,
  action: string,
  entityType: string,
  entityId: string,
  before?: unknown,
  after?: unknown,
) {
  await prisma.auditLog.create({
    data: {
      actorId,
      action,
      entityType,
      entityId,
      before: (before ?? undefined) as object | undefined,
      after: (after ?? undefined) as object | undefined,
    },
  });
}
