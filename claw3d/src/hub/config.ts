// Claw3D di CloudHub: disajikan sebagai halaman statis di bawah /masuk, jadi
// ikut dijaga aplikasi Cloudflare Access yang sudah ada untuk server.adua.my.id/masuk.
export const BASE_PATH = "/masuk/claw3d";
export const HUB_API = `${BASE_PATH}/api`;
export const withBase = (path: string) => `${BASE_PATH}${path}`;

// Alamat runtime. Hanya dipakai sebagai identitas (kunci setelan per runtime);
// permintaannya selalu dikirim ke HUB_API di situs yang sama.
export const hubRuntimeUrl = () =>
  typeof window === "undefined" ? `https://server.adua.my.id${BASE_PATH}` : `${window.location.origin}${BASE_PATH}`;
