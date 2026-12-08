"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { audit, requireAdmin, requireOwner } from "@/lib/admin";
import { runCatalogSync } from "@/modules/catalog-sync/sync";
import { priceCheck } from "@/lib/pricing";
import { encryptField } from "@/lib/vault";
import { releaseHoldsForOrder, restoreStockForItem } from "@/modules/stock/holds";
import { deleteMediaFile, detectImage, MAX_IMAGE_BYTES, saveProductImage } from "@/lib/media";
import { addStockCredentials, deleteStockCredential, MAX_UPLOAD_LINES, splitCredentialLines, syncVariantStock } from "@/lib/stock-credentials";
import { createSupplierAdapter } from "@/modules/supplier-adapter";
import { OrderError } from "@/modules/orders/service";
import { processOrderFulfillment } from "@/modules/fulfillment/process";
import type { Prisma } from "@prisma/client";

// Server actions panel admin (internal; bukan REST publik).
// Semua mutasi tercatat di audit_log (hanya tambah).

function oneOf<T extends string>(value: string, options: readonly T[]): T | null {
  return (options as readonly string[]).includes(value) ? (value as T) : null;
}

export async function setProductStatus(formData: FormData) {
  const admin = await requireAdmin();
  const productId = String(formData.get("productId") ?? "");
  const status = oneOf(String(formData.get("status") ?? ""), ["DRAFT", "PUBLISHED", "HIDDEN", "BLOCKED"]);
  const reason = String(formData.get("reason") ?? "").trim();
  if (!status) return;
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) return;

  // Hanya OWNER boleh membuka status BLOCKED (docs/03 bagian 8).
  if (product.status === "BLOCKED" && admin.user.role !== "OWNER") return;

  // Checklist publikasi (docs/00): konten wajib terisi sebelum PUBLISHED.
  if (status === "PUBLISHED") {
    if (!product.summary || !product.description || !product.usageGuide || !product.warrantyText) {
      return; // konten belum lengkap; admin harus mengisi dulu
    }
    const variants = await prisma.productVariant.count({
      where: { productId, status: { in: ["DRAFT", "PUBLISHED"] } },
    });
    if (variants === 0) return;
  }

  const updated = await prisma.product.update({
    where: { id: productId },
    data: { status, blockedReason: status === "BLOCKED" ? reason || "Diblokir admin" : null },
  });
  await audit(admin.user.id, "PRODUCT_STATUS", "product", productId, { status: product.status }, { status });
  revalidatePath("/admin/katalog");
  revalidatePath(`/admin/katalog/${productId}`);
}

export async function updateProduct(formData: FormData) {
  const admin = await requireAdmin();
  const productId = String(formData.get("productId") ?? "");
  const before = await prisma.product.findUnique({ where: { id: productId } });
  if (!before) return;

  const data = {
    title: String(formData.get("title") ?? "").trim(),
    slug: String(formData.get("slug") ?? "").trim(),
    summary: String(formData.get("summary") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
    usageGuide: String(formData.get("usageGuide") ?? "").trim(),
    warrantyText: String(formData.get("warrantyText") ?? "").trim(),
    warrantyDays: formData.get("warrantyDays") ? Number(formData.get("warrantyDays")) : null,
    deliveryType: oneOf(String(formData.get("deliveryType") ?? "AUTO").trim(), ["AUTO", "MANUAL", "AUTO_STOCK"]) ?? "AUTO",
    categoryId: String(formData.get("categoryId") ?? "").trim(),
    sort: Number(formData.get("sort") ?? 0),
  };
  if (!data.title || !data.slug) return;

  // Stok akun hanya untuk produk tanpa tautan supplier (D-88).
  if (data.deliveryType === "AUTO_STOCK") {
    const linked = await prisma.productVariant.count({ where: { productId, supplierVariationId: { not: null } } });
    if (linked > 0) data.deliveryType = "AUTO";
  }

  try {
    await prisma.product.update({ where: { id: productId }, data });
  } catch {
    return; // slug duplikat: dibiarkan, admin memperbaiki manual
  }
  await audit(admin.user.id, "PRODUCT_UPDATED", "product", productId, before, data);
  revalidatePath(`/admin/katalog/${productId}`);
  revalidatePath("/admin/katalog");
}

export async function createProduct(formData: FormData) {
  const admin = await requireAdmin();
  const title = String(formData.get("title") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const categoryId = String(formData.get("categoryId") ?? "").trim();
  const deliveryType = String(formData.get("deliveryType") ?? "MANUAL") === "AUTO" ? "AUTO" : "MANUAL";
  if (!title || !slug || !categoryId) return;
  try {
    const product = await prisma.product.create({
      data: {
        title,
        slug,
        categoryId,
        deliveryType,
        summary: "",
        description: "",
        usageGuide: "",
        warrantyText: "",
        status: "DRAFT",
      },
    });
    await audit(admin.user.id, "PRODUCT_CREATED", "product", product.id, undefined, { title, slug, deliveryType });
    revalidatePath("/admin/katalog");
    redirect(`/admin/katalog/${product.id}`);
  } catch (error) {
    // slug duplikat: kembali ke form
    if (error instanceof Error && error.message === "NEXT_REDIRECT") throw error;
    redirect("/admin/katalog/baru?error=slug");
  }
}

/** Varian manual: tanpa tautan supplier, stok & modal diisi admin. */
export async function createManualVariant(formData: FormData) {
  const admin = await requireAdmin();
  const productId = String(formData.get("productId") ?? "");
  const displayName = String(formData.get("displayName") ?? "").trim();
  const durationLabel = String(formData.get("durationLabel") ?? "").trim();
  const sellPrice = Math.max(0, Number(formData.get("sellPrice") ?? 0) || 0);
  const manualStock = Math.max(0, Number(formData.get("manualStock") ?? 0) || 0);
  const manualCost = Math.max(0, Number(formData.get("manualCost") ?? 0) || 0);
  if (!productId || !displayName || sellPrice <= 0) return;

  const check = priceCheck(manualCost, sellPrice);
  const variant = await prisma.productVariant.create({
    data: {
      productId,
      displayName,
      durationLabel: durationLabel || displayName,
      sellPrice,
      manualStock,
      manualCost,
      priceCheck: check,
      status: "DRAFT",
    },
  });
  await audit(admin.user.id, "VARIANT_CREATED", "product_variant", variant.id, undefined, {
    displayName,
    sellPrice,
    manualStock,
    priceCheck: check,
  });
  revalidatePath(`/admin/katalog/${productId}`);
}

export async function updateVariant(formData: FormData) {
  const admin = await requireAdmin();
  const variantId = String(formData.get("variantId") ?? "");
  const before = await prisma.productVariant.findUnique({ where: { id: variantId } });
  if (!before) return;

  const sellPrice = Number(formData.get("sellPrice") ?? before.sellPrice);
  const withVariant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    include: { supplierVariation: true },
  });
  if (!withVariant) return;
  const cost = withVariant.supplierVariation?.cost ?? withVariant.manualCost ?? 0;
  const check = priceCheck(cost, Number.isFinite(sellPrice) && sellPrice > 0 ? sellPrice : before.sellPrice);
  const data = {
    displayName: String(formData.get("displayName") ?? before.displayName).trim(),
    durationLabel: String(formData.get("durationLabel") ?? before.durationLabel).trim(),
    sellPrice: Number.isFinite(sellPrice) && sellPrice > 0 ? sellPrice : before.sellPrice,
    maxQtyPerOrder: Number(formData.get("maxQtyPerOrder") ?? before.maxQtyPerOrder) || before.maxQtyPerOrder,
    priceCheck: check,
    ...(withVariant.supplierVariation
      ? {}
      : {
          manualStock: Math.max(0, Number(formData.get("manualStock") ?? withVariant.manualStock ?? 0) || 0),
          manualCost: Math.max(0, Number(formData.get("manualCost") ?? withVariant.manualCost ?? 0) || 0),
        }),
  };
  await prisma.productVariant.update({ where: { id: variantId }, data });
  await audit(admin.user.id, "VARIANT_UPDATED", "product_variant", variantId, before, data);
  revalidatePath(`/admin/katalog/${before.productId}`);
}

export async function setVariantStatus(formData: FormData) {
  const admin = await requireAdmin();
  const variantId = String(formData.get("variantId") ?? "");
  const status = oneOf(String(formData.get("status") ?? ""), ["DRAFT", "PUBLISHED", "HIDDEN", "BLOCKED", "ORPHANED"]);
  if (!status) return;
  const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
  if (!variant) return;
  await prisma.productVariant.update({ where: { id: variantId }, data: { status } });
  await audit(admin.user.id, "VARIANT_STATUS", "product_variant", variantId, { status: variant.status }, { status });
  revalidatePath(`/admin/katalog/${variant.productId}`);
}

export async function savePricingSettings(formData: FormData) {
  const admin = await requireOwner();
  const entries: [string, number][] = [
    ["fee_rate", Number(formData.get("fee_rate"))],
    ["fee_fixed", Number(formData.get("fee_fixed"))],
    ["margin_min", Number(formData.get("margin_min"))],
    ["rounding_step", Number(formData.get("rounding_step"))],
  ];
  for (const [key, value] of entries) {
    if (!Number.isFinite(value) || value < 0) continue;
    await prisma.appSetting.upsert({
      where: { key },
      create: { key, value },
      update: { value, updatedById: admin.user.id },
    });
    await audit(admin.user.id, "SETTING_UPDATED", "app_setting", key, undefined, { value });
  }
  revalidatePath("/admin/harga");
}

export async function saveCategoryMarkup(formData: FormData) {
  const admin = await requireOwner();
  const categoryId = String(formData.get("categoryId") ?? "");
  const mode = oneOf(String(formData.get("mode") ?? "PERCENT"), ["PERCENT", "FIXED"]);
  const value = Number(formData.get("value") ?? 0);
  if (!mode || !Number.isFinite(value) || value < 0) return;
  await prisma.category.update({
    where: { id: categoryId },
    data: { defaultMarkupMode: mode, defaultMarkupValue: Math.ceil(value) },
  });
  await audit(admin.user.id, "CATEGORY_MARKUP", "category", categoryId, undefined, { mode, value });
  revalidatePath("/admin/harga");
}

/**
 * Coba lagi item yang tertahan (7 Des 2026): setelah penyebabnya diperbaiki
 * (mis. nama field POST /order), item review/antrean bisa dikirim ulang tanpa
 * membuat pesanan baru. Status kembali QUEUED lalu worker dipanggil langsung.
 */
export async function retryOrderItem(formData: FormData) {
  const admin = await requireAdmin();
  const itemId = String(formData.get("itemId") ?? "");
  const item = await prisma.orderItem.findUnique({ where: { id: itemId }, include: { order: true } });
  if (!item) return;
  const retryable = ["NEEDS_REVIEW", "OUT_OF_STOCK", "RETRY_WAIT", "RECONCILING", "WAITING_SUPPLIER_BALANCE", "MANUAL_PENDING"];
  if (!retryable.includes(item.status)) return;

  await prisma.$transaction([
    prisma.orderItem.update({ where: { id: itemId }, data: { status: "QUEUED" } }),
    prisma.order.update({ where: { id: item.orderId }, data: { status: "PAID" } }),
    prisma.orderEvent.create({
      data: {
        orderId: item.orderId,
        orderItemId: itemId,
        type: "ITEM_STATUS",
        toStatus: "QUEUED",
        actorType: "ADMIN",
        actorId: admin.user.id,
        note: "Dikirim ulang dari antrean admin",
      },
    }),
  ]);
  await audit(admin.user.id, "ORDER_ITEM_RETRY", "order_item", itemId, { status: item.status }, { status: "QUEUED" });

  const { processOrderFulfillment } = await import("@/modules/fulfillment/process");
  await processOrderFulfillment(item.orderId).catch(() => {});

  revalidatePath("/admin/antrean");
  revalidatePath(`/admin/pesanan/${item.orderId}`);
  revalidatePath(`/pesanan/${item.order.orderNo}`);
}

export async function setOrderItemStatus(formData: FormData) {
  const admin = await requireAdmin();
  const itemId = String(formData.get("itemId") ?? "");
  const status = oneOf(String(formData.get("status") ?? ""), ["MANUAL_PENDING", "DELIVERED", "NEEDS_REVIEW", "REFUND_PENDING"]);
  const note = String(formData.get("note") ?? "").trim();
  if (!status) return;

  const item = await prisma.orderItem.findUnique({ where: { id: itemId }, include: { order: true, variant: { include: { product: true } } } });
  if (!item) return;
  if (status === "REFUND_PENDING" && admin.user.role !== "OWNER") return;

  // Refund berarti unit kembali ke stok (D-79). Sekali saja per item.
  if (status === "REFUND_PENDING" && item.status !== "REFUND_PENDING" && item.status !== "OUT_OF_STOCK") {
    await restoreStockForItem(itemId);
  }

  const credentialsRaw = String(formData.get("credentials") ?? "").trim();
  await prisma.orderItem.update({
    where: { id: itemId },
    data: {
      status,
      deliveredAt: status === "DELIVERED" ? new Date() : item.deliveredAt,
      warrantyExpiresAt:
        status === "DELIVERED" && item.variant?.product.warrantyDays
          ? new Date(Date.now() + item.variant.product.warrantyDays * 86_400_000)
          : item.warrantyExpiresAt,
    },
  });

  // Produk manual: admin menempelkan kredensial (satu per baris), disimpan terenkripsi.
  if (status === "DELIVERED" && credentialsRaw) {
    const lines = credentialsRaw.split("\r?\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length) {
      await prisma.deliveredCredential.deleteMany({ where: { orderItemId: itemId } });
      await prisma.deliveredCredential.createMany({
        data: lines.map((credential, i) => {
          const field = encryptField(credential);
          return {
            orderItemId: itemId,
            position: i + 1,
            ciphertext: field.ciphertext,
            nonce: field.nonce,
            keyId: field.keyId,
          };
        }),
      });
    }
  }
  await prisma.orderEvent.create({
    data: {
      orderId: item.orderId,
      orderItemId: itemId,
      type: "ADMIN_ITEM_STATUS",
      toStatus: status,
      actorType: "ADMIN",
      actorId: admin.user.id,
      note: note || undefined,
    },
  });
  await audit(admin.user.id, "ORDER_ITEM_STATUS", "order_item", itemId, { status: item.status }, { status, note });

  // Status ulang pesanan.
  const items = await prisma.orderItem.findMany({ where: { orderId: item.orderId }, select: { status: true } });
  const all = items.map((i) => i.status);
  const orderStatus = all.every((s) => s === "DELIVERED" || s === "REFUNDED")
    ? "COMPLETED"
    : all.some((s) => s === "DELIVERED")
      ? "PARTIALLY_COMPLETED"
      : null;
  if (orderStatus) {
    await prisma.order.update({ where: { id: item.orderId }, data: { status: orderStatus } });
  }
  revalidatePath("/admin/antrean");
  revalidatePath(`/admin/pesanan/${item.orderId}`);
}

export async function setClaimStatus(formData: FormData) {
  const admin = await requireAdmin();
  const claimId = String(formData.get("claimId") ?? "");
  const status = oneOf(String(formData.get("status") ?? ""), ["APPROVED_REPLACEMENT", "APPROVED_REFUND", "REJECTED", "CLOSED"]);
  const note = String(formData.get("note") ?? "").trim();
  if (!status) return;

  const claim = await prisma.warrantyClaim.findUnique({ where: { id: claimId }, include: { orderItem: true } });
  if (!claim) return;
  if (status === "APPROVED_REFUND" && admin.user.role !== "OWNER") return;

  await prisma.warrantyClaim.update({
    where: { id: claimId },
    data: { status, adminNote: note || undefined, decidedById: admin.user.id, decidedAt: new Date() },
  });
  if (status === "APPROVED_REFUND") {
    await prisma.refund.create({
      data: {
        orderId: claim.orderItem.orderId,
        orderItemId: claim.orderItemId,
        amount: claim.orderItem.lineTotal,
        method: "MANUAL",
        status: "REFUND_PENDING",
        proofNote: note || undefined,
        requestedById: admin.user.id,
      },
    });
    await prisma.orderItem.update({ where: { id: claim.orderItemId }, data: { status: "REFUND_PENDING" } });
    await prisma.order.update({ where: { id: claim.orderItem.orderId }, data: { status: "REFUND_PENDING" } });
    await restoreStockForItem(claim.orderItemId);
  }
  await audit(admin.user.id, "WARRANTY_CLAIM", "warranty_claim", claimId, { status: claim.status }, { status, note });
  revalidatePath("/admin/klaim");
}

export async function saveSetting(formData: FormData) {
  const admin = await requireOwner();
  const key = String(formData.get("key") ?? "");
  const value = String(formData.get("value") ?? "").trim();
  if (!key || !value) return;
  let parsed: Prisma.InputJsonValue = value;
  try {
    parsed = JSON.parse(value) as Prisma.InputJsonValue;
  } catch {
    // biarkan sebagai string
  }
  await prisma.appSetting.upsert({
    where: { key },
    create: { key, value: parsed },
    update: { value: parsed, updatedById: admin.user.id },
  });
  await audit(admin.user.id, "SETTING_UPDATED", "app_setting", key, undefined, { value: parsed });
  revalidatePath("/admin/pengaturan");
}

export async function setUserRole(formData: FormData) {
  const admin = await requireOwner();
  const userId = String(formData.get("userId") ?? "");
  const role = oneOf(String(formData.get("role") ?? ""), ["CUSTOMER", "STAFF", "OWNER"]);
  if (!role) return;
  if (userId === admin.user.id && role !== "OWNER") return; // tidak bisa menurunkan diri sendiri
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await prisma.user.update({ where: { id: userId }, data: { role } });
  await audit(admin.user.id, "USER_ROLE", "user", userId, { role: user.role }, { role });
  revalidatePath("/admin/pengguna");
}

export async function setUserStatus(formData: FormData) {
  const admin = await requireOwner();
  const userId = String(formData.get("userId") ?? "");
  const status = oneOf(String(formData.get("status") ?? ""), ["ACTIVE", "SUSPENDED"]);
  if (!status) return;
  if (userId === admin.user.id) return;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await prisma.user.update({ where: { id: userId }, data: { status } });
  await audit(admin.user.id, "USER_STATUS", "user", userId, { status: user.status }, { status });
  revalidatePath("/admin/pengguna");
}

export async function syncCatalogNow() {
  const admin = await requireAdmin();
  try {
    const summary = await runCatalogSync(prisma, createSupplierAdapter());
    await audit(admin.user.id, "CATALOG_SYNC", "sync", "manual", undefined, summary as Prisma.InputJsonValue);
  } catch (error) {
    await audit(admin.user.id, "CATALOG_SYNC_FAILED", "sync", "manual", undefined, { error: String(error) } as Prisma.InputJsonValue);
  }
  revalidatePath("/admin/katalog");
  revalidatePath("/admin/supplier");
}

export async function pollSupplierBalance() {
  const admin = await requireAdmin();
  const adapter = createSupplierAdapter();
  try {
    const balance = await adapter.getBalance();
    await prisma.supplierBalanceSnapshot.create({ data: { balance, source: "POLL" } });
    await audit(admin.user.id, "BALANCE_POLL", "supplier", "balance", undefined, { balance });
  } catch (error) {
    await audit(admin.user.id, "BALANCE_POLL_FAILED", "supplier", "balance", undefined, { error: String(error) });
  }
  revalidatePath("/admin/supplier");
}

export async function resolvePaymentMismatch(formData: FormData) {
  const admin = await requireOwner();
  const paymentId = String(formData.get("paymentId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { order: true } });
  if (!payment || payment.status !== "MISMATCH") return;

  if (decision === "mark-paid") {
    // Admin memastikan dana masuk: lanjutkan pemenuhan secara manual.
    await prisma.payment.update({ where: { id: paymentId }, data: { status: "PAID", paidAt: new Date() } });
    await prisma.order.update({ where: { id: payment.orderId }, data: { status: "PAID", paidAt: new Date() } });
    await prisma.orderItem.updateMany({ where: { orderId: payment.orderId, status: "AWAITING_PAYMENT" }, data: { status: "QUEUED" } });
    await prisma.orderEvent.create({
      data: { orderId: payment.orderId, type: "PAYMENT_MISMATCH_RESOLVED", toStatus: "PAID", actorType: "ADMIN", actorId: admin.user.id },
    });
    // Item sudah QUEUED: jalankan pemenuhan (sebelumnya tidak pernah terpanggil).
    await processOrderFulfillment(payment.orderId).catch(() => {});
  } else if (decision === "refund") {
    await prisma.payment.update({ where: { id: paymentId }, data: { status: "FAILED" } });
    await prisma.order.update({ where: { id: payment.orderId }, data: { status: "PAYMENT_FAILED" } });
    await prisma.orderEvent.create({
      data: { orderId: payment.orderId, type: "PAYMENT_MISMATCH_RESOLVED", toStatus: "PAYMENT_FAILED", actorType: "ADMIN", actorId: admin.user.id },
    });
  }
  await audit(admin.user.id, "PAYMENT_MISMATCH", "payment", paymentId, { status: "MISMATCH" }, { decision });
  revalidatePath("/admin/antrean");
  revalidatePath("/admin/pesanan");
}

// ---------- Banner beranda (D-77) ----------

/** Url banner hanya boleh path internal (satu garis miring) atau https. */
function safeUrl(value: string): string | null {
  const v = value.trim();
  if (!v) return "";
  if (/^\/(?!\/)/.test(v)) return v;
  if (/^https:\/\/[^\s"'<>]+$/.test(v)) return v;
  return null;
}

/** `datetime-local` dibaca sebagai waktu Indonesia (WIB, tanpa DST). */
function dateOrNull(value: string): Date | null {
  const v = value.trim();
  if (!v) return null;
  const iso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? `${v}:00.000+07:00` : v;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

type BannerInput = {
  title: string;
  subtitle: string;
  badge: string;
  imageUrl: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  sort: number;
  startsAt: Date | null;
  endsAt: Date | null;
};

function readBanner(formData: FormData): { ok: true; data: BannerInput } | { ok: false; reason: string } {
  const title = String(formData.get("title") ?? "").trim();
  const subtitle = String(formData.get("subtitle") ?? "").trim();
  const badge = String(formData.get("badge") ?? "").trim();
  const ctaLabel = String(formData.get("ctaLabel") ?? "").trim();
  const imageRaw = String(formData.get("imageUrl") ?? "");
  const ctaRaw = String(formData.get("ctaHref") ?? "");
  const sortRaw = Number(formData.get("sort") ?? 0);

  if (title.length < 8 || title.length > 90) return { ok: false, reason: "judul" };
  if (subtitle.length > 300) return { ok: false, reason: "subjudul" };
  if (badge.length > 24) return { ok: false, reason: "label" };
  if (ctaLabel.length > 32) return { ok: false, reason: "tombol" };

  const imageUrl = safeUrl(imageRaw);
  if (imageUrl === null) return { ok: false, reason: "gambar" };
  const ctaHref = safeUrl(ctaRaw);
  if (ctaHref === null) return { ok: false, reason: "tautan" };

  // Tombol butuh label dan tautan sekaligus.
  if ((ctaLabel && !ctaHref) || (ctaHref && !ctaLabel)) return { ok: false, reason: "tombol" };

  const startsAt = dateOrNull(String(formData.get("startsAt") ?? ""));
  const endsAt = dateOrNull(String(formData.get("endsAt") ?? ""));
  if (startsAt && endsAt && endsAt <= startsAt) return { ok: false, reason: "jadwal" };

  return {
    ok: true,
    data: {
      title,
      subtitle,
      badge,
      imageUrl: imageUrl || null,
      ctaLabel: ctaLabel || null,
      ctaHref: ctaHref || null,
      sort: Number.isFinite(sortRaw) ? Math.trunc(sortRaw) : 0,
      startsAt,
      endsAt,
    },
  };
}

export async function createBanner(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = readBanner(formData);
  if (!parsed.ok) redirect(`/admin/banner/baru?error=${parsed.reason}`);

  const banner = await prisma.banner.create({
    data: { ...parsed.data, status: "INACTIVE" },
  });
  await audit(admin.user.id, "BANNER_CREATED", "banner", banner.id, null, {
    title: banner.title,
  });
  revalidatePath("/");
  revalidatePath("/admin/banner");
  redirect(`/admin/banner/${banner.id}?ok=1`);
}

export async function updateBanner(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("bannerId") ?? "");
  const parsed = readBanner(formData);
  if (!parsed.ok) redirect(`/admin/banner/${id}?error=${parsed.reason}`);

  const before = await prisma.banner.findUnique({ where: { id } });
  if (!before) return;

  const banner = await prisma.banner.update({ where: { id }, data: parsed.data });
  await audit(admin.user.id, "BANNER_UPDATED", "banner", id, { title: before.title }, { title: banner.title });
  revalidatePath("/");
  revalidatePath("/admin/banner");
  revalidatePath(`/admin/banner/${id}`);
  redirect(`/admin/banner/${id}?ok=1`);
}

export async function setBannerStatus(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("bannerId") ?? "");
  const status = oneOf(String(formData.get("status") ?? ""), ["ACTIVE", "INACTIVE"]);
  if (!status) return;

  const before = await prisma.banner.findUnique({ where: { id } });
  if (!before) return;
  // Banner tanpa judul tidak boleh tayang.
  if (status === "ACTIVE" && before.title.trim().length < 8) return;

  await prisma.banner.update({ where: { id }, data: { status } });
  await audit(admin.user.id, "BANNER_STATUS", "banner", id, { status: before.status }, { status });
  revalidatePath("/");
  revalidatePath("/admin/banner");
}

export async function deleteBanner(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("bannerId") ?? "");
  const before = await prisma.banner.findUnique({ where: { id } });
  if (!before) return;

  await prisma.banner.delete({ where: { id } });
  await audit(admin.user.id, "BANNER_DELETED", "banner", id, { title: before.title }, null);
  revalidatePath("/");
  revalidatePath("/admin/banner");
  redirect("/admin/banner?hapus=1");
}

// ---------- Artikel / berita (D-80) ----------

function slugifyArticle(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

type ArticleInput = {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  tag: string;
  coverUrl: string | null;
  publishedAt: Date | null;
};

function readArticle(formData: FormData): { ok: true; data: ArticleInput } | { ok: false; reason: string } {
  const title = String(formData.get("title") ?? "").trim();
  const rawSlug = String(formData.get("slug") ?? "").trim();
  const excerpt = String(formData.get("excerpt") ?? "").trim();
  const content = String(formData.get("content") ?? "").trim();
  const tag = String(formData.get("tag") ?? "").trim();
  const coverRaw = String(formData.get("coverUrl") ?? "");
  const publishedRaw = String(formData.get("publishedAt") ?? "").trim();

  if (title.length < 8 || title.length > 120) return { ok: false, reason: "judul" };
  if (excerpt.length < 20 || excerpt.length > 300) return { ok: false, reason: "ringkasan" };
  if (content.length < 120) return { ok: false, reason: "isi" };
  if (tag.length > 24) return { ok: false, reason: "topik" };

  const slug = slugifyArticle(rawSlug || title);
  if (slug.length < 3) return { ok: false, reason: "slug" };

  const coverUrl = safeUrl(coverRaw);
  if (coverUrl === null) return { ok: false, reason: "sampul" };

  const publishedAt = publishedRaw ? dateOrNull(publishedRaw) : null;
  if (publishedRaw && !publishedAt) return { ok: false, reason: "tanggal" };

  return { ok: true, data: { title, slug, excerpt, content, tag, coverUrl: coverUrl || null, publishedAt } };
}

export async function createArticle(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = readArticle(formData);
  if (!parsed.ok) redirect(`/admin/artikel/baru?error=${parsed.reason}`);

  const exists = await prisma.article.findUnique({ where: { slug: parsed.data.slug } });
  if (exists) redirect("/admin/artikel/baru?error=duplikat");

  const article = await prisma.article.create({
    data: { ...parsed.data, status: "DRAFT", authorId: admin.user.id },
  });
  await audit(admin.user.id, "ARTICLE_CREATED", "article", article.id, null, { title: article.title, slug: article.slug });
  revalidatePath("/artikel");
  redirect(`/admin/artikel/${article.id}?ok=1`);
}

export async function updateArticle(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("articleId") ?? "");
  const parsed = readArticle(formData);
  if (!parsed.ok) redirect(`/admin/artikel/${id}?error=${parsed.reason}`);

  const before = await prisma.article.findUnique({ where: { id } });
  if (!before) return;
  const clash = await prisma.article.findUnique({ where: { slug: parsed.data.slug } });
  if (clash && clash.id !== id) redirect(`/admin/artikel/${id}?error=duplikat`);

  const article = await prisma.article.update({ where: { id }, data: parsed.data });
  await audit(admin.user.id, "ARTICLE_UPDATED", "article", id, { title: before.title }, { title: article.title });
  revalidatePath("/artikel");
  revalidatePath(`/artikel/${article.slug}`);
  revalidatePath(`/admin/artikel/${id}`);
  redirect(`/admin/artikel/${id}?ok=1`);
}

export async function setArticleStatus(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("articleId") ?? "");
  const status = oneOf(String(formData.get("status") ?? ""), ["DRAFT", "PUBLISHED", "ARCHIVED"]);
  if (!status) return;

  const before = await prisma.article.findUnique({ where: { id } });
  if (!before) return;

  // Checklist publikasi: judul, ringkasan, dan isi minimal harus terisi.
  if (status === "PUBLISHED") {
    if (before.title.trim().length < 8 || before.excerpt.trim().length < 20 || before.content.trim().length < 120) return;
  }

  const article = await prisma.article.update({
    where: { id },
    data: {
      status,
      publishedAt: status === "PUBLISHED" ? before.publishedAt ?? new Date() : before.publishedAt,
    },
  });
  await audit(admin.user.id, "ARTICLE_STATUS", "article", id, { status: before.status }, { status });
  revalidatePath("/artikel");
  revalidatePath(`/artikel/${article.slug}`);
  revalidatePath("/admin/artikel");
  revalidatePath(`/admin/artikel/${id}`);
}

export async function deleteArticle(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("articleId") ?? "");
  const before = await prisma.article.findUnique({ where: { id } });
  if (!before) return;

  await prisma.article.delete({ where: { id } });
  await audit(admin.user.id, "ARTICLE_DELETED", "article", id, { title: before.title }, null);
  revalidatePath("/artikel");
  revalidatePath("/admin/artikel");
  redirect("/admin/artikel?hapus=1");
}

// ---------- Konten & SEO: identitas toko dan FAQ (D-82) ----------

const SEO_TEXT_KEYS = [
  ["site_name", "siteName", 60],
  ["site_tagline", "tagline", 90],
  ["seo_description", "description", 300],
  ["seo_og_image", "ogImage", 300],
  ["store_city", "city", 60],
  ["store_region", "region", 60],
  ["support_whatsapp", "whatsapp", 20],
  ["support_hours", "hours", 60],
] as const;

export async function saveSiteSettings(formData: FormData) {
  const admin = await requireOwner();

  for (const [key, field, max] of SEO_TEXT_KEYS) {
    const raw = String(formData.get(field) ?? "").trim();
    if (!raw || raw.length > max) return redirect("/admin/konten?error=teks");
    if (key === "seo_og_image" && !safeUrl(raw)) return redirect("/admin/konten?error=gambar");
    if (key === "support_whatsapp" && !/^\d{9,15}$/.test(raw)) return redirect("/admin/konten?error=whatsapp");
    await prisma.appSetting.upsert({
      where: { key },
      create: { key, value: raw },
      update: { value: raw, updatedById: admin.user.id },
    });
    await audit(admin.user.id, "SETTING_UPDATED", "app_setting", key, undefined, { value: raw });
  }

  const keywordsRaw = String(formData.get("keywords") ?? "");
  const keywords = keywordsRaw
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  if (keywords.length > 15 || keywords.some((k) => k.length > 40)) {
    return redirect("/admin/konten?error=kata");
  }
  await prisma.appSetting.upsert({
    where: { key: "seo_keywords" },
    create: { key: "seo_keywords", value: keywords },
    update: { value: keywords, updatedById: admin.user.id },
  });
  await audit(admin.user.id, "SETTING_UPDATED", "app_setting", "seo_keywords", undefined, { count: keywords.length });

  revalidatePath("/", "layout");
  revalidatePath("/makassar");
  revalidatePath("/faq");
  redirect("/admin/konten?ok=1");
}

type FaqInput = { question: string; answer: string; sort: number };

function readFaq(formData: FormData): FaqInput | null {
  const question = String(formData.get("question") ?? "").trim();
  const answer = String(formData.get("answer") ?? "").trim();
  const sortRaw = String(formData.get("sort") ?? "0").trim();
  const sort = Number(sortRaw);
  if (question.length < 8 || question.length > 160) return null;
  if (answer.length < 20 || answer.length > 1200) return null;
  if (!Number.isFinite(sort) || sort < 0 || sort > 999) return null;
  return { question, answer, sort: Math.round(sort) };
}

export async function createFaq(formData: FormData) {
  const admin = await requireAdmin();
  const input = readFaq(formData);
  if (!input) redirect("/admin/konten?error=faq");

  const count = await prisma.faq.count();
  if (count >= 40) redirect("/admin/konten?error=batas");

  const faq = await prisma.faq.create({ data: { ...input, sort: input.sort || count, status: "ACTIVE" } });
  await audit(admin.user.id, "FAQ_CREATED", "faq", faq.id, undefined, { question: faq.question });
  revalidatePath("/faq");
  revalidatePath("/makassar");
  redirect("/admin/konten?ok=faq");
}

export async function updateFaq(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("faqId") ?? "");
  const input = readFaq(formData);
  if (!input) redirect("/admin/konten?error=faq");

  const before = await prisma.faq.findUnique({ where: { id } });
  if (!before) return;
  await prisma.faq.update({ where: { id }, data: input });
  await audit(admin.user.id, "FAQ_UPDATED", "faq", id, { question: before.question }, { question: input.question });
  revalidatePath("/faq");
  revalidatePath("/makassar");
  redirect("/admin/konten?ok=faq");
}

export async function setFaqStatus(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("faqId") ?? "");
  const status = oneOf(String(formData.get("status") ?? ""), ["ACTIVE", "HIDDEN"]);
  if (!status) return;

  const before = await prisma.faq.findUnique({ where: { id } });
  if (!before) return;
  await prisma.faq.update({ where: { id }, data: { status } });
  await audit(admin.user.id, "FAQ_STATUS", "faq", id, { status: before.status }, { status });
  revalidatePath("/faq");
  revalidatePath("/makassar");
  redirect("/admin/konten?ok=faq");
}

export async function deleteFaq(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("faqId") ?? "");
  const before = await prisma.faq.findUnique({ where: { id } });
  if (!before) return;
  await prisma.faq.delete({ where: { id } });
  await audit(admin.user.id, "FAQ_DELETED", "faq", id, { question: before.question }, null);
  revalidatePath("/faq");
  revalidatePath("/makassar");
  redirect("/admin/konten?ok=faq");
}

// ---------- Media produk (D-61) ----------

/** Kirim ulang email verifikasi ke satu akun (panel Notifikasi). */
export async function resendVerificationEmail(formData: FormData) {
  const admin = await requireAdmin();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) return;
  const user = await prisma.user.findUnique({ where: { email }, select: { email: true, emailVerified: true } });
  if (!user || user.emailVerified) return;
  const { auth } = await import("@/lib/auth");
  try {
    await auth.api.sendVerificationEmail({ body: { email: user.email, callbackURL: "/akun" } });
  } catch {
    // detail kegagalan tercatat di email_log
  }
  await audit(admin.user.id, "VERIFICATION_EMAIL_SENT", "user", email);
  revalidatePath("/admin/notifikasi");
}

/** Stok akun (D-88): tambah akun (satu baris satu akun) untuk kirim otomatis. */
export async function addStockCredentialsAction(formData: FormData) {
  const admin = await requireAdmin();
  const productId = String(formData.get("productId") ?? "");
  const variantId = String(formData.get("variantId") ?? "");
  const raw = String(formData.get("credentials") ?? "");
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    select: { supplierVariationId: true, product: { select: { id: true } } },
  });
  if (!variant || variant.supplierVariationId || variant.product.id !== productId) return;
  const lines = splitCredentialLines(raw);
  if (lines.length === 0 || lines.length > MAX_UPLOAD_LINES) return;

  const count = await addStockCredentials(variantId, raw);
  await audit(admin.user.id, "STOCK_CREDENTIALS_ADDED", "product_variant", variantId, undefined, { count });
  revalidatePath(`/admin/katalog/${productId}`);
}

/** Hapus satu akun yang belum terkirim dari stok. */
export async function deleteStockCredentialAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("credentialId") ?? "");
  const productId = String(formData.get("productId") ?? "");
  const ok = await deleteStockCredential(id);
  if (!ok) return;
  await audit(admin.user.id, "STOCK_CREDENTIAL_DELETED", "stock_credential", id);
  revalidatePath(`/admin/katalog/${productId}`);
}

/** Samakan stok varian dengan jumlah akun tersedia (mis. setelah refund). */
export async function syncVariantStockAction(formData: FormData) {
  const admin = await requireAdmin();
  const productId = String(formData.get("productId") ?? "");
  const variantId = String(formData.get("variantId") ?? "");
  const available = await syncVariantStock(variantId);
  await audit(admin.user.id, "VARIANT_STOCK_SYNCED", "product_variant", variantId, undefined, { available });
  revalidatePath(`/admin/katalog/${productId}`);
}

export async function uploadProductMedia(formData: FormData) {
  const admin = await requireAdmin();
  const productId = String(formData.get("productId") ?? "");
  const alt = String(formData.get("alt") ?? "").trim().slice(0, 120) || null;
  const file = formData.get("file");

  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true, title: true, slug: true } });
  if (!product) return;

  if (!(file instanceof File) || file.size === 0) {
    return redirect(`/admin/katalog/${productId}?error=media`);
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return redirect(`/admin/katalog/${productId}?error=media-ukuran`);
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const detected = detectImage(buf);
  if (!detected) {
    return redirect(`/admin/katalog/${productId}?error=media-tipe`);
  }

  const { filePath, size } = await saveProductImage(product.id, buf, detected);
  const count = await prisma.productMedia.count({ where: { productId: product.id } });

  await prisma.productMedia.create({
    data: { productId: product.id, filePath, mime: detected.mime, size, alt, sort: count },
  });
  await audit(admin.user.id, "MEDIA_UPLOADED", "product", product.id, undefined, { filePath, size });

  revalidatePath(`/admin/katalog/${product.id}`);
  revalidatePath(`/p/${product.slug}`);
  revalidatePath("/katalog");
  redirect(`/admin/katalog/${product.id}?ok=media`);
}

export async function deleteProductMedia(formData: FormData) {
  const admin = await requireAdmin();
  const mediaId = String(formData.get("mediaId") ?? "");
  const media = await prisma.productMedia.findUnique({
    where: { id: mediaId },
    include: { product: { select: { id: true, slug: true } } },
  });
  if (!media) return;

  await deleteMediaFile(media.filePath);
  await prisma.productMedia.delete({ where: { id: media.id } });
  await audit(admin.user.id, "MEDIA_DELETED", "product", media.product.id, { filePath: media.filePath }, null);

  revalidatePath(`/admin/katalog/${media.product.id}`);
  revalidatePath(`/p/${media.product.slug}`);
  revalidatePath("/katalog");
  redirect(`/admin/katalog/${media.product.id}?ok=media-hapus`);
}
