import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: false },
  images: { unoptimized: true },
  // Pin the workspace root to web/ itself — without this, Next.js sees the
  // repo-root package-lock.json (from the unrelated analyzer CLI project)
  // and infers the wrong workspace root, which can lead to stale/incorrect
  // module resolution between dev server restarts.
  outputFileTracingRoot: __dirname,
};

export default nextConfig;
