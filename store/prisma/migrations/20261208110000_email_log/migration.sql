-- Log email transaksional (verifikasi, atur ulang kata sandi): supaya admin
-- bisa mengecek di panel apakah email terkirim dan alasan kegagalannya.
CREATE TABLE "email_log" (
    "id" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "provider_id" TEXT,
    "error" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_log_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "email_log_created_at_idx" ON "email_log"("created_at");
