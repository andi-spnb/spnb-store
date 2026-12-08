"use client";

import { useMemo, useState } from "react";
import type { StoreProduct, StoreVariant } from "@/lib/catalog";
import { rupiah } from "@/lib/format";
import { useCart } from "./CartProvider";
import { useRouter } from "next/navigation";
import { badgeFor } from "@/lib/badges";

export default function VariantPicker({ product }: { product: StoreProduct }) {
  const { add } = useCart();
  const router = useRouter();
  const variants = useMemo(() => [...product.variants].sort((a, b) => a.price - b.price), [product]);
  const firstAvailable = variants.find((v) => v.stock > 0) ?? variants[0];
  const [variantId, setVariantId] = useState(firstAvailable?.id ?? "");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [addError, setAddError] = useState("");

  const variant: StoreVariant | undefined = variants.find((v) => v.id === variantId);
  const badge = variant ? badgeFor(variant.stock) : null;
  const habis = !variant || variant.stock <= 0;
  const maxQty = Math.max(1, Math.min(variant?.stock ?? 1, 10));
  const total = useMemo(() => (variant ? variant.price * qty : 0), [variant, qty]);

  const addToCart = async () => {
    if (!variant || habis) return;
    setAddError("");
    const result = await add(variant.id, qty);
    if (!result.ok) {
      setAddError(result.error ?? "Gagal menambah ke keranjang");
      return;
    }
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-3 text-sm font-bold">Pilih varian</p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {variants.map((v) => {
            const active = v.id === variantId;
            const out = v.stock <= 0;
            return (
              <button suppressHydrationWarning
                key={v.id}
                type="button"
                disabled={out}
                onClick={() => {
                  setVariantId(v.id);
                  setQty(1);
                }}
                className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                  active ? "border-haze/70 bg-cyan/15" : out ? "border-line bg-surface opacity-45" : "border-line bg-surface hover:border-line-strong"
                }`}
              >
                <span>
                  <span className="block text-[13.5px] font-semibold">{v.label}</span>
                  <span className="block text-[12px] text-muted">
                    {out ? "Habis" : v.stock < 20 ? `Sisa ${v.stock}` : `Stok ${v.stock}`}
                  </span>
                </span>
                <span className="shrink-0 text-[12.5px] text-soft">{rupiah(v.price)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="flex h-11 items-center rounded-full border border-line bg-surface">
          <button suppressHydrationWarning type="button" aria-label="Kurangi" onClick={() => setQty((q) => Math.max(1, q - 1))} className="grid h-11 w-11 place-items-center rounded-l-full text-lg text-fg hover:text-fg">
            −
          </button>
          <span className="w-9 text-center text-sm font-bold">{qty}</span>
          <button suppressHydrationWarning type="button" aria-label="Tambah" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={qty >= maxQty} className="grid h-11 w-11 place-items-center rounded-full text-lg text-fg hover:text-fg disabled:text-faint">
            +
          </button>
        </div>
        <div className="text-right">
          <p className="text-[26px] font-bold leading-none tracking-tight">{rupiah(total)}</p>
          {badge ? <p className="mt-1 text-[11.5px] text-muted">per akun · termasuk biaya QRIS</p> : null}
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        {addError ? <p className="text-[12.5px] text-danger">{addError}</p> : null}
        <button suppressHydrationWarning type="button" onClick={() => void addToCart()} disabled={habis} className="btn-primary h-[50px] w-full text-[14.5px] disabled:opacity-40 sm:w-auto sm:flex-1">
          {added ? "✓ Masuk keranjang" : habis ? "Sementara tidak tersedia" : "Tambah ke Keranjang"}
        </button>
        <button suppressHydrationWarning
          type="button"
          disabled={habis}
          onClick={() => {
            if (variant) add(variant.id, qty);
            router.push("/keranjang");
          }}
          className="btn-ghost h-[50px] w-full text-sm disabled:opacity-40 sm:w-auto sm:flex-1"
        >
          Beli Sekarang
        </button>
      </div>
    </div>
  );
}
