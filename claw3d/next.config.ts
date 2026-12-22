import type { NextConfig } from "next";
import path from "node:path";

import { BASE_PATH } from "./src/hub/config";

// Ekspor statis: hasilnya disalin ke dist/masuk/claw3d oleh build CloudHub.
const nextConfig: NextConfig = {
  output: "export",
  basePath: BASE_PATH,
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: { root: path.resolve(__dirname) },
};

export default nextConfig;
