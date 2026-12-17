// Daftar layanan yang benar-benar berjalan. Status online/offline tidak ditulis
// di sini: dicek langsung lewat /api/health (lihat api/health.ts).

export interface ServerFacility {
  id: string;
  category: 'hosting' | 'storage';
  name: string;
  badge: string;
  shortDesc: string;
  fullDesc: string;
  specs: string[];
  protocol: string;
  portOrEndpoint: string;
  actionLabel: string;
  loginUrlExample: string;
  // Cara masuk ke layanan ini, ditampilkan di jendela detail layanan.
  access: string;
}

export const SERVER_FACILITIES: ServerFacility[] = [
  {
    id: 'ai-chat',
    category: 'hosting',
    name: 'AI Chat + Storyboard',
    badge: 'Asisten AI, Proyek & Storyboard',
    shortDesc: 'Chat AI dengan mode agen, tanpa sensor, dan Jawaban terbaik, plus Proyek dan Storyboard (cerita interaktif & storyboard per adegan) dalam satu aplikasi.',
    fullDesc: 'Aplikasi chat AI yang berjalan di Vercel. Mode agen memakai tool (pencarian web lewat MCP), mode tanpa sensor memakai model Venice dengan model cadangan otomatis. Fitur Proyek: instruksi proyek, memori yang diperbarui otomatis setelah setiap jawaban, dan file pengetahuan (teks, PDF, Word, Excel, PowerPoint, gambar, video) yang ikut di setiap chat proyek. Menu Storyboard (aichat.adua.my.id/story) berisi cerita interaktif dengan pilihan aksi, penulis storyboard per adegan dengan ekspor .md, brainstorming ide, dan editor naskah.',
    specs: ['Mode Agen, Tanpa Sensor & Jawaban Terbaik', 'Proyek: Instruksi, Memori & File', 'Storyboard & Cerita Interaktif (/story)', 'Kuota token harian per pengguna'],
    protocol: 'HTTPS',
    portOrEndpoint: 'aichat.adua.my.id',
    actionLabel: 'Buka AI Chat',
    loginUrlExample: 'https://aichat.adua.my.id',
    access: 'Dilindungi Cloudflare Access. Masukkan email yang sudah didaftarkan admin, lalu ketik kode sekali pakai yang dikirim ke email tersebut.'
  },
  {
    id: 'nas-player',
    category: 'storage',
    name: 'NAS Player (Multi Media Cloud)',
    badge: 'Pemutar Musik & Video Pribadi',
    shortDesc: 'Putar koleksi musik dan video pribadi dari penyimpanan cloud, langsung di browser, dengan akses khusus pemilik.',
    fullDesc: 'Pemutar musik dan video pribadi yang mengalirkan file dari penyimpanan cloud (Cloudflare R2). Library musik per artis dan album dengan sampul dari tag lagu (MP3, FLAC, M4A). Film dan serial dilengkapi poster dan sinopsis, dan tontonan bisa dilanjutkan di perangkat lain. Tautan streaming bertanda tangan dan kedaluwarsa otomatis.',
    specs: ['Musik: artis, album & sampul', 'Video: poster, serial & lanjutkan menonton', 'Streaming dengan Range (seek)', 'Cloudflare Access (OTP Email)'],
    protocol: 'HTTPS',
    portOrEndpoint: 'play.adua.my.id',
    actionLabel: 'Buka NAS Player',
    loginUrlExample: 'https://play.adua.my.id',
    access: 'Dilindungi Cloudflare Access. Masukkan email yang sudah didaftarkan admin, lalu ketik kode sekali pakai yang dikirim ke email tersebut.'
  },
  {
    id: 'quant-lab',
    category: 'hosting',
    name: 'Quant Lab (Aset Tracker & Strategi)',
    badge: 'Aset Tracker, Emas & Riset Strategi',
    shortDesc: 'Aset Tracker saham/ETF, kripto, dan emas Antam (pindahan Emas Tracker), penasihat kuantitatif, serta backtest strategi.',
    fullDesc: 'Aplikasi web di Vercel dengan database Neon. Menu Aset Tracker memantau saham/ETF (IDX + AS) dan kripto, dengan sub-tab Emas (dulu Emas Tracker): harga Antam harian, tabel gramasi Antam/Galeri 24/UBS, kalkulator, ekspor Excel/PDF, dan proyeksi tren. Penasihat menyusun alokasi kuantitatif per member, dan strategi diuji dengan backtest walk-forward tanpa look-ahead. Data diperbarui otomatis tiap hari.',
    specs: ['Aset Tracker: saham, ETF, kripto', 'Tab Emas: harga Antam, tabel gramasi, ekspor', 'Penasihat & backtest walk-forward', 'Cloudflare Access (OTP Email)'],
    protocol: 'HTTPS',
    portOrEndpoint: 'quant.adua.my.id',
    actionLabel: 'Buka Quant Lab',
    loginUrlExample: 'https://quant.adua.my.id',
    access: 'Khusus member dengan akses Quant Lab: masuk dengan email terdaftar dan kode sekali pakai. Pengisian data awal hanya untuk admin.'
  },
  {
    id: 'explorer',
    category: 'storage',
    name: 'Explorer (Penyimpanan)',
    badge: 'Pengelola File Cloud',
    shortDesc: 'Kelola file di penyimpanan server dengan tampilan seperti Windows Explorer, edit dokumen di Office web, dan pindahkan file ke/dari OneDrive dan Google Drive.',
    fullDesc: 'Pengelola file untuk penyimpanan Cloudflare R2 yang juga dipakai NAS Player. Jelajah folder, unggah, unduh, buat folder, ganti nama, dan hapus. Dokumen Word, Excel, dan PowerPoint bisa diedit langsung di Office web lalu disimpan kembali ke Explorer. Panel Cloud menampilkan OneDrive atau Google Drive di samping, sehingga file bisa disalin atau dipindahkan dengan seret dan lepas ke dua arah, termasuk file besar. Kapasitas terpakai ditampilkan di kartu Penyimpanan pada sidebar halaman muka.',
    specs: ['Jelajah, unggah, unduh & kelola file', 'Edit Word, Excel, PowerPoint di Office web', 'Seret dan lepas ke/dari OneDrive & Google Drive', 'Cloudflare Access (OTP Email)'],
    protocol: 'HTTPS',
    portOrEndpoint: 'file-explorer.adua.my.id',
    actionLabel: 'Buka Explorer',
    loginUrlExample: 'https://file-explorer.adua.my.id',
    access: 'Dilindungi Cloudflare Access. Masukkan email yang sudah didaftarkan admin, lalu ketik kode sekali pakai yang dikirim ke email tersebut.'
  }
];
