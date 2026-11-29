# NOTES — 27 Nov 2026

**Selesai:** CP1; T3; T4; T5; CP2 teknis **+ end-to-end 20/20** (`scripts/verify-checkpoint2.mts`, scratch `cp2_scratch`, dibersihkan, bukan prod).
**Build fix:** `@tailwindcss/turbopack` custom loader → **`@tailwindcss/postcss`** + `postcss.config.mjs`; CSS diverifikasi; `npm run build`/lint/tsc/test/audit lulus; `npm ci` Windows-EPERM + `npm install`.
**CP2 script robust:** timeout Mongo + spawn `process.execPath node_modules/next/dist/bin/next` (tanpa `npx`) + langkah log.
**Verifikasi:** lint, tsc, **46/46**, build, audit 0. Scratch dropped.
**CP2 (T3→T5):** teknis + e2e lulus; **review manusia + centang menunggu Anda**; TIDAK lanjut Task 6 (§18).
**Conflicts:** 403 vs 404; Credentials vs Auth.js-modern; rate-limit in-memory + ask-first + Vercel; CSP no-nonce; `AppError→HTTP`; `docs/PRD.md`→PANDUAN; ordering vs Task15; Figma `/dashboard` ditunda; `/dashboard` placeholder; Tailwind turbopack vs postcss (dipilih postcss).
**Masih terbuka §6.1:** D1,D2,D3,D5,D6,D8,D9,D10. D4=bcryptjs, D11=mock.
**Berikutnya:** review CP2; CP2; Task 6; `AppError→HTTP`; `/dashboard`→T15; CSP nonce.

## Catatan UI Frontend — 29 Nov 2026

- Implementasi UI sesuai 9 referensi Stitch: landing, login, register, ringkasan, perangkat, monitoring, kontrol, riwayat, peringatan, admin; termasuk design tokens, app shell, komponen bersama, navigasi responsif, tabel, dialog, empty/loading states, dan aksesibilitas dasar.
- Monitoring, kontrol, riwayat, peringatan, dan admin tetap memakai data contoh dengan label yang terlihat; tidak menambah API/backend. Login/register dan manajemen perangkat tetap memakai alur/API yang sudah ada.
- Perutean perangkat memakai `/dashboard/monitoring|control|history?device=<deviceId>`; status koneksi dari data perangkat riil, telemetri tetap mock.
- Next.js 16 Cache Components: akses sesi/query dibatasi `Suspense` agar shell dapat prerender dan konten runtime distream.
- Verifikasi: `npm run lint`, `npx tsc --noEmit`, `npm test` (12 file / 72 tes), `npm run build` lulus. Smoke test production lokal: `/`, `/login`, `/register` HTTP 200 dengan konten yang diharapkan; `/dashboard` tanpa sesi redirect 307 ke login. Uji visual Chrome DevTools tidak tersedia pada sesi ini; commit frontend terpisah dari backend.
- Backend tasks 6, 9–21 tetap berstatus belum selesai sesuai cakupan; jangan centang sebagai selesai hanya karena mock UI telah dibuat.