"use client";

import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
import type { auth } from "@/lib/auth";

// Plugin inferensi agar kolom tambahan user (phoneE164, waOptIn, role, ...)
// bertipe di sisi klien.
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<typeof auth>()],
});
