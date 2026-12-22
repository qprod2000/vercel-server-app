import { configureTextBuilder } from "troika-three-text";

import { withBase } from "@/hub/config";

// Aset adegan 3D disajikan dari situs sendiri. Bawaannya diambil dari CDN pihak
// ketiga, dan seluruh kantor gagal tampil bila CDN itu tidak terjangkau.
export const OFFICE_HDRI = withBase("/office-assets/hdri/potsdamer_platz_1k.hdr");

if (typeof window !== "undefined") {
  configureTextBuilder({ defaultFontURL: withBase("/office-assets/fonts/ibm-plex-sans-latin-400-normal.woff") });
}
