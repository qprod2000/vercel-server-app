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
    name: 'NAS Player (Musik Cloud)',
    badge: 'Pemutar Musik Pribadi',
    shortDesc: 'Putar koleksi musik pribadi dari penyimpanan cloud, langsung di browser, dengan akses khusus pemilik.',
    fullDesc: 'Pemutar musik pribadi yang mengalirkan lagu dari penyimpanan cloud (Cloudflare R2). Mendukung seek dan putar otomatis ke lagu berikutnya. Tautan streaming bertanda tangan dan kedaluwarsa otomatis.',
    specs: ['Streaming dengan Range (seek)', 'Cloudflare Access (OTP Email)', 'URL Streaming Bertanda Tangan', 'Penyimpanan Cloudflare R2'],
    protocol: 'HTTPS',
    portOrEndpoint: 'play.adua.my.id',
    actionLabel: 'Buka NAS Player',
    loginUrlExample: 'https://play.adua.my.id',
    access: 'Dilindungi Cloudflare Access. Masukkan email yang sudah didaftarkan admin, lalu ketik kode sekali pakai yang dikirim ke email tersebut.'
  },
  {
    id: 'emas-tracker',
    category: 'hosting',
    name: 'Emas Tracker (Harga Antam)',
    badge: 'Harga Emas Antam Otomatis',
    shortDesc: 'Pemantau harga emas Antam harian dengan grafik riwayat, ekspor Excel/PDF, dan proyeksi tren harga.',
    fullDesc: 'Aplikasi web yang berjalan di Vercel. Harga beli emas Antam 1 gram diambil otomatis dari Logam Mulia (lewat API komunitas tidak resmi) dan disimpan di database Neon beserta riwayatnya. Bila sumber resmi terganggu, aplikasi beralih ke estimasi dari harga emas dunia (XAU/USD) dan kurs USD/IDR, dengan label yang jelas. Proyeksi harga dihitung dari indikator teknikal dengan narasi dari Gemini.',
    specs: ['Harga Antam resmi + cadangan estimasi', 'Riwayat harga di Neon Postgres', 'Ekspor Excel & PDF', 'Proyeksi teknikal'],
    protocol: 'HTTPS',
    portOrEndpoint: 'emas-tracker-app.vercel.app',
    actionLabel: 'Buka Emas Tracker',
    loginUrlExample: 'https://emas-tracker-app.vercel.app',
    access: 'Halaman harga dapat dibuka langsung tanpa login. Koreksi harga buyback hanya untuk admin.'
  },
  {
    id: 'explorer',
    category: 'storage',
    name: 'Explorer (Penyimpanan)',
    badge: 'Pengelola File Cloud',
    shortDesc: 'Jelajah, unggah, unduh, dan kelola file di penyimpanan server, dengan tampilan seperti Windows Explorer.',
    fullDesc: 'Pengelola file untuk penyimpanan Cloudflare R2 yang juga dipakai NAS Player. Jelajah folder, lihat ukuran dan tanggal file, unggah file langsung ke penyimpanan, unduh, buat folder, ganti nama, dan hapus. Kapasitas terpakai ditampilkan di kartu Penyimpanan pada sidebar halaman muka.',
    specs: ['Jelajah folder & pencarian', 'Unggah langsung ke R2', 'Unduh, ganti nama, hapus', 'Cloudflare Access (OTP Email)'],
    protocol: 'HTTPS',
    portOrEndpoint: 'file-explorer.adua.my.id',
    actionLabel: 'Buka Explorer',
    loginUrlExample: 'https://file-explorer.adua.my.id',
    access: 'Dilindungi Cloudflare Access. Masukkan email yang sudah didaftarkan admin, lalu ketik kode sekali pakai yang dikirim ke email tersebut.'
  }
];

export const ACCESS_GUIDES = [
  {
    id: 'get-access',
    title: 'Bagaimana cara mendapatkan akses?',
    content: 'Tidak ada pendaftaran mandiri. AI Chat + Storyboard, NAS Player, dan Explorer hanya bisa dibuka oleh email yang sudah didaftarkan admin di Cloudflare Access. Hubungi admin dan sebutkan email yang ingin dipakai serta layanan yang dibutuhkan.'
  },
  {
    id: 'login',
    title: 'Bagaimana cara masuk?',
    content: 'Buka alamat layanan (misalnya aichat.adua.my.id). Cloudflare akan menampilkan halaman login: masukkan email Anda, buka kotak masuk, lalu ketik kode sekali pakai yang dikirim. Tidak ada kata sandi. Sesi login berlaku beberapa waktu; setelah habis, ulangi langkah yang sama.'
  },
  {
    id: 'quota',
    title: 'Apakah ada batas pemakaian AI Chat?',
    content: 'Ada. Setiap pengguna punya kuota token harian yang berlaku untuk chat, Proyek, dan Storyboard sekaligus, serta batas jumlah permintaan per menit. Kuota direset setiap hari.'
  },
  {
    id: 'status',
    title: 'Dari mana status dan angka uptime di halaman ini?',
    content: 'Status diperiksa langsung: server halaman ini membuka alamat setiap layanan dan mencatat apakah layanan merespons beserta waktu responsnya. Pemeriksaan diulang setiap menit. Uptime 24 jam dihitung dari cek otomatis tiap sekitar 5 menit yang dicatat terpisah.'
  }
];
