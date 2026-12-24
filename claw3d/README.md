# Claw3D di CloudHub

Salinan [Claw3D](https://github.com/iamlukethedev/Claw3D) (MIT, commit `51337f7`) yang diubah agar berjalan di `server.adua.my.id/masuk/claw3d` tanpa server yang selalu menyala.

| Bagian | Asli | Di sini |
|---|---|---|
| Halaman | Server Next.js | Ekspor statis (`output: "export"`), disalin ke `dist/masuk/claw3d` |
| Route `/api/*` | Server Node | Berjalan di browser (`src/hub/routes`), dipanggil lewat `hubFetch` |
| Penyimpanan | Berkas di `~/.openclaw/claw3d` | Tabel Postgres `claw3d_state`, per akun (`src/hub/state.ts`) |
| Agen | OpenClaw / Hermes | Runtime `custom`: `api/claw3d.ts` memanggil OpenRouter |

Agen dan promptnya ada di `../src/data/claw3dAgents.ts`. Modelnya dari env `CLAW3D_MODELS`.

**Koordinator** bisa membagi tugas (tool `bagi_tugas`, paling banyak 5). Server hanya mengirim daftarnya; browser yang menjalankan tiap agen (`src/lib/runtime/custom/delegation.ts`), mencatat kartunya di kanban, lalu meminta Koordinator merangkum. Halaman harus tetap terbuka sampai selesai; kartu yang terputus dipindahkan ke Blocked.

Belum tersedia: gateway OpenClaw/Hermes (WebSocket), GitHub, Jira, suara, browser preview, dan unggah file. Agen bisa mencari dan membaca web (Exa, `../src/lib/webSearch.ts`), selain itu hanya membalas teks.

Agen **Analis** membaca sinyal Quant Lab setiap kali chat (`../src/lib/quantLab.ts`, server ke server dengan token OIDC Vercel) dan menulis rekomendasi. Tabel "Data asli quant-lab" di bawah jawabannya disusun kode, bukan model. Jumlah dan nilai rupiah kepemilikan tidak dikirim ke model.

```bash
npm ci && npm run typecheck   # di folder ini
npm run build                 # di folder utama: halaman muka + Claw3D
```
