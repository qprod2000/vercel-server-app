// Aplikasi di home server (lewat Cloudflare Tunnel). Setiap aplikasi punya
// aplikasi Access sendiri dengan grup "CloudHub home-<id>", jadi member hanya
// bisa membuka aplikasi yang disetujui admin. `full` = memberi kendali luas atas
// server (terminal, file, atau database); Access hanya menjaga pintu masuk,
// isi aplikasinya tidak terisolasi per pengguna.

export type HomeApp = { id: string; label: string; host: string; full?: boolean };

const app = (sub: string, label: string, full = false): HomeApp => ({ id: `home-${sub}`, label, host: `${sub}.adua.my.id`, full });

export const HOME_APPS: HomeApp[] = [
  app('cockpit', 'Cockpit (panel server)', true),
  app('vscode', 'VS Code Server', true),
  app('nodered', 'Node-RED', true),
  app('rclone', 'Rclone Web', true),
  app('pgadmin', 'pgAdmin (PostgreSQL)', true),
  app('phpmyadmin', 'phpMyAdmin (MariaDB)', true),
  app('email-api', 'Email API', true),
  app('dev', 'Project Manager'),
  app('qbit', 'qBittorrent'),
  app('sonarr', 'Sonarr'),
  app('radarr', 'Radarr'),
  app('lidarr', 'Lidarr'),
  app('prowlarr', 'Prowlarr'),
  app('ytdl', 'MeTube (unduh video)'),
  app('tools', 'IT-Tools'),
  app('pdf', 'BentoPDF'),
  app('mermaid', 'Mermaid Editor'),
  app('docs', 'Paperless (arsip dokumen)'),
  app('ocr', 'OCR Editor'),
  app('search', 'SearXNG (pencarian)'),
  app('office', 'OnlyOffice'),
  app('tracker', 'Project Tracker'),
  app('invest', 'Dashboard Investasi'),
  app('cps', 'CPS'),
  app('webmail', 'Webmail'),
  app('dfc', 'DFC (Fuel Control)'),
  app('warga', 'SIW (Sistem Informasi Warga)'),
];
