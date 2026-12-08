import { requireAdmin } from "@/lib/admin";
import { createBanner } from "../../actions";
import { BannerForm, EMPTY_BANNER } from "../BannerForm";

export const metadata = { title: "Banner baru" };

export default async function AdminBannerBaru({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const { error } = await searchParams;

  return (
    <div>
      <h1 className="text-[30px] font-bold tracking-tight">Banner baru</h1>
      <p className="mt-1.5 max-w-[620px] text-sm text-muted">
        Banner dibuat sebagai draf. Periksa pratinjau, simpan, lalu tayangkan dari halaman daftar banner.
      </p>
      <div className="mt-6">
        <BannerForm action={createBanner} initial={EMPTY_BANNER} submitLabel="Simpan draf" error={error} />
      </div>
    </div>
  );
}
