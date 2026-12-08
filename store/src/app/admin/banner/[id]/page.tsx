import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { deleteBanner, setBannerStatus, updateBanner } from "../../actions";
import { BannerForm } from "../BannerForm";
import { ConfirmSubmit } from "../ConfirmSubmit";

export const metadata = { title: "Edit banner" };

/** Date -> nilai input datetime-local dalam WIB (tanpa DST). */
function toLocalInput(date: Date | null): string {
  if (!date) return "";
  return new Date(date.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 16);
}

export default async function AdminBannerEdit({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const { error, ok } = await searchParams;

  const banner = await prisma.banner.findUnique({ where: { id } });
  if (!banner) notFound();

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/admin/banner" className="text-[12.5px] text-muted hover:text-fg">
            ← Banner
          </Link>
          <h1 className="mt-1 text-[30px] font-bold tracking-tight">Edit banner</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted">
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                banner.status === "ACTIVE" ? "bg-tone-ok-bg text-ok" : "bg-surface-2 text-muted"
              }`}
            >
              {banner.status === "ACTIVE" ? "Tayang" : "Draf"}
            </span>
            <span>
              Terakhir diperbarui{" "}
              {banner.updatedAt.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form action={setBannerStatus}>
            <input suppressHydrationWarning type="hidden" name="bannerId" value={banner.id} />
            <input suppressHydrationWarning type="hidden" name="status" value={banner.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"} />
            <button suppressHydrationWarning type="submit" className="btn-ghost h-10 px-4 text-[13px]">
              {banner.status === "ACTIVE" ? "Nonaktifkan" : "Tayangkan"}
            </button>
          </form>
          <form action={deleteBanner}>
            <input suppressHydrationWarning type="hidden" name="bannerId" value={banner.id} />
            <ConfirmSubmit
              message="Hapus banner ini? Tindakan tidak bisa dibatalkan."
              className="btn-ghost h-10 px-4 text-[13px] text-danger"
            >
              Hapus
            </ConfirmSubmit>
          </form>
        </div>
      </div>

      <div className="mt-6">
        <BannerForm
          action={updateBanner}
          bannerId={banner.id}
          submitLabel="Simpan perubahan"
          error={error}
          saved={ok === "1"}
          initial={{
            title: banner.title,
            subtitle: banner.subtitle,
            badge: banner.badge,
            imageUrl: banner.imageUrl ?? "",
            ctaLabel: banner.ctaLabel ?? "",
            ctaHref: banner.ctaHref ?? "",
            sort: String(banner.sort),
            startsAt: toLocalInput(banner.startsAt),
            endsAt: toLocalInput(banner.endsAt),
          }}
        />
      </div>
    </div>
  );
}
