import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Repo ini berdiri sendiri; kunci root Turbopack ke folder aplikasi agar
  // tidak mencari lockfile di luar repositori saat dev/build lokal.
  turbopack: { root: __dirname },
};

export default nextConfig;
