import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { setBannerStatus } from "../actions";

export const metadata = { title: "Banner" };

export default async function AdminBanner() {
  await requireAdmin();

  const banners = await prisma.banner.findMany({ orderBy: [{ sort: "asc" }, { createdAt: "asc" }] });
  const active = banners.filter((b) => b.status === "ACTIVE").length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[30px] font-bold tracking-tight">Banner</h1>
          <p className="mt-1.5 text-sm text-muted">
            {banners.length} banner, {active} tayang di beranda. Urutan kecil tampil lebih dahulu.
          </p>
        </div>
        <Link href="/admin/banner/baru" className="btn-primary h-10 px-4 text-[13px]">
          Banner baru
        </Link>
      </div>

      {banners.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed border-line px-6 py-12 text-center">
          <p className="text-[14.5px] font-semibold">Belum ada banner.</p>
          <p className="mt-1.5 text-[13px] text-muted">Tambahkan banner pertama untuk beranda toko.</p>
          <Link href="/admin/banner/baru" className="btn-primary mt-5 inline-flex h-10 items-center px-5 text-[13px]">
            Buat banner
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {banners.map((b) => {
            const jadwal =
              b.startsAt || b.endsAt
                ? `${b.startsAt ? `mulai ${b.startsAt.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}` : "mulai sekarang"}${
                    b.endsAt ? ` · selesai ${b.endsAt.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}` : ""
                  }`
                : "tanpa jadwal";
            return (
              <div key={b.id} className="glass flex flex-wrap items-center gap-4 rounded-2xl p-4">
                <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-xl border border-line">
                  {b.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={b.imageUrl} alt="" aria-hidden="true" className="h-full w-full object-cover" />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="h-full w-full"
                      style={{
                        background:
                          "radial-gradient(120% 90% at 85% 10%, rgba(147,211,247,0.55) 0%, rgba(147,211,247,0) 55%), linear-gradient(130deg, #062b3d 0%, #0a4f68 48%, #0b6f92 100%)",
                      }}
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        b.status === "ACTIVE" ? "bg-tone-ok-bg text-ok" : "bg-surface-2 text-muted"
                      }`}
                    >
                      {b.status === "ACTIVE" ? "Tayang" : "Draf"}
                    </span>
                    {b.badge ? <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">{b.badge}</span> : null}
                    <span className="text-[11.5px] text-faint">urutan {b.sort}</span>
                  </div>
                  <p className="mt-1.5 truncate text-[14.5px] font-bold">{b.title}</p>
                  <p className="mt-0.5 truncate text-[12px] text-muted">{b.subtitle || "Tanpa subjudul"}</p>
                  <p className="mt-1 text-[11.5px] text-faint">{jadwal}</p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Link href={`/admin/banner/${b.id}`} className="btn-ghost h-9 px-3.5 text-[12.5px]">
                    Edit
                  </Link>
                  <form action={setBannerStatus}>
                    <input suppressHydrationWarning type="hidden" name="bannerId" value={b.id} />
                    <input suppressHydrationWarning type="hidden" name="status" value={b.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"} />
                    <button suppressHydrationWarning type="submit" className="btn-ghost h-9 px-3.5 text-[12.5px]">
                      {b.status === "ACTIVE" ? "Nonaktifkan" : "Tayangkan"}
                    </button>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-6 text-[12px] text-faint">
        Banner tayang bila status aktif, berada di dalam jadwal, dan beranda sudah dimuat ulang pelanggan.
      </p>
    </div>
  );
}
