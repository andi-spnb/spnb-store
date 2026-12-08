import Link from "next/link";
import type { Metadata } from "next";
import { IconShield } from "@/components/icons";

export const metadata: Metadata = {
  title: "Garansi produk",
  description:
    "Cara kerja garansi di SPNB STORE: masa berlaku per produk, kendala yang dicakup, dan langkah mengajukan klaim dari halaman pesanan.",
  alternates: { canonical: "/garansi" },
  keywords: ["garansi akun premium", "klaim garansi spnb", "garansi produk digital"],
};

export default function GaransiPage() {
  return (
    <div className="mx-auto max-w-[820px] px-5 py-10 md:py-14">
      <IconShield className="h-8 w-8 text-haze" />
      <h1 className="mt-4 text-[34px] font-bold tracking-tight">Garansi &amp; Klaim</h1>
      <p className="mt-3 text-[14.5px] leading-relaxed text-soft">
        Setiap pembelian dilindungi garansi tertulis yang tercantum pada halaman produk. Bila akun bermasalah
        selama masa garansi, ajukan klaim langsung dari halaman pesanan dan tim kami menindaklanjuti lewat
        WhatsApp sampai tuntas.
      </p>

      <div className="glass mt-8 space-y-5 rounded-3xl p-6 md:p-8">
        {[
          ["Masa berlaku", "Garansi dihitung sejak pembayaran terverifikasi. Masa garansi tiap produk tercantum di halaman produk dan diulang pada halaman pesanan Anda."],
          ["Kendala yang dicakup", "Akun tidak dapat diakses sejak awal, akun berubah kata sandi atau data profil tanpa sebab yang jelas, dan kendala akses lain yang timbul selama masa garansi."],
          ["Di luar cakupan", "Perubahan data akun oleh pembeli, pelanggaran aturan penggunaan layanan, dan kendala yang muncul setelah masa garansi berakhir."],
          ["Cara mengajukan", "Buka detail pesanan, pilih item yang bermasalah, tekan Ajukan klaim garansi, lalu jelaskan kendala yang Anda alami. Tim kami menindaklanjuti lewat WhatsApp."],
          ["Hasil klaim", "Klaim yang disetujui diganti dengan akun sesuai varian, atau dikembalikan dananya sesuai kebijakan. Setiap keputusan beserta alasannya tercatat di sistem."],
        ].map(([t, d]) => (
          <div key={t}>
            <h2 className="text-[15.5px] font-bold">{t}</h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-soft">{d}</p>
          </div>
        ))}
      </div>

      <p className="mt-6 text-[13px] text-muted">
        Rincian lengkap tersedia di{" "}
        <a href="https://snk.spnbdigital.id/" className="font-semibold text-haze underline underline-offset-2">
          snk.spnbdigital.id
        </a>
        .
      </p>
      <Link href="/katalog" className="btn-primary mt-6 inline-flex h-11 items-center px-6 text-sm">
        Lihat katalog
      </Link>
    </div>
  );
}
