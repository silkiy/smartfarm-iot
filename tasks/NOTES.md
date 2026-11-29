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

## Sesi 29 Nov 2026 (setup backend, belum ada perubahan kode)

- Terverifikasi: `npm run lint` ✓; `npx tsc --noEmit` ✓ (setelah `npm run build`; sebelumnya gagal `.next/types` basi → `src/app/api/iot/telemetry/route.js`, bukan error kode); `npm test` 72/72 ✓; `npm run build` ✓.
- `.env` kunci: MONGODB_URI (mongodb+srv, disamarkan), MONGODB_DB_NAME, AUTH_SECRET (len 64, tak dicetak), AUTH_URL; **tidak ada CRON_SECRET** (opsional kini; wajib T19), **tidak ada ADMIN_EMAIL** (opsional). Schema `src/lib/env.ts` lolos.
- Kode sudah ada: `src/lib/{env,db,auth-guard,crypto,devices,device-status,api-response,app-error,app-error-http}.ts`, `src/auth.ts`, `src/proxy.ts`, `scripts/ensure-indexes.ts`; API `/api/auth/register`, `/api/auth/[...nextauth]`, `/api/devices`, `/api/devices/[deviceId]`, `/api/devices/[deviceId]/reset-key`. **Belum** `/api/iot/*`, `/api/alerts`, `/api/cron`, `/api/admin`.
- Konflik: todo vs plan checkbox T3–T5; todo T6–T8 unchecked + catatan ini vs kode/git + test lulus; NOTES frontend-mock vs user "frontend siap".
- **Belum** verifikasi koneksi DB sungguhan / `ensure-indexes`; **belum** pastikan DB non-produksi. Menunggu konfirmasi scope (KONFUSI).

## Sesi 29 Nov 2026 — OPSI A + DB dev/scratch

- User pilih OPSI A; user konfirmasi `MONGODB_URI`+`MONGODB_DB_NAME` **dev/scratch, bukan production**, boleh buat index.
- Read-only ping MongoDB **ok**; counts (tidak sensitif): users=2, devices=0, telemetry=0, alerts=0. Rahasia tidak dicetak.
- `npx tsx scripts/ensure-indexes.ts` **lulus**; indexes dipastikan: users_email_unique; devices_deviceId_unique, devices_apiKeyHash_unique, devices_ownerId, devices_macAddress; telemetry_deviceId_recordedAt; alerts_ownerId_resolved_createdAt; alerts_deviceId_type_resolved. `npx tsx` ephemeral, **tidak** menambah dependency; `git status` hanya `tasks/NOTES.md`.
- Targeted tests: device-create 9/9; device-status 4/4; device-manage 9/9. **CP3 belum dicentang** (butuh manual + review manusia); T6–T8 **belum** dicentang karena manual UI belum diverifikasi; konflik todo/plan/NOTES belum semua diselaraskan. **Tidak lanjut Task 9.**

## Sesi 29 Nov 2026 — approval, full verification, docs sync, leave IoT backend

- User menyetujui (`saya sudah setujui`) + lanjut sampai selesai + **`sisakan untuk backend yang terhung dengan iot`**: tafsir saya **selesaikan non-IoT + CP3 sejauh mungkin; JANGAN implementasi backend IoT `/api/iot/*`, alert, cron, admin**; konflik kata tetap dilaporkan.
- `npm ci` **lulus** (warning peer `eslint-plugin-*` vs `eslint@10`, **0 vulnerabilities**); `npm run lint` ✓; `npx tsc --noEmit` ✓; `npm test` **72/72** ✓; `npm run build` ✓; `npm audit --omit=dev` **0**. Catatan PowerShell: `&&` **tidak valid**; jalankan perintah terpisah (`AGENT.md` minta lint+tsc+test+build; tidak diubah konfigurasi).
- Verifikasi fase CP3 belum penuh: `npm ci`+lint+tsc+test+build+audit ✓; **manual UI T6–8 belum**; `npx tsx` ephemeral sebelum `npm ci`; setelah `npm ci` `tsx` tidak terkunci.
- Docs sync dengan persetujuan: `plan.md` T3–T5 `[x]` selaras `todo.md`. Konflik T6–T8 + frontend mock + rute tetap. **Tidak** mencentang T6–T8/CP3; **tidak** menyentuh skema; **tidak** lanjut Task 9; D1/D3/D5/D6/D9/D10 belum dijawab; `CRON_SECRET` belum.
- Hanya `tasks/NOTES.md` + `tasks/plan.md` diubah (tidak kode, tidak spec selain sinkron status task yang disetujui).

## Sesi 30 Nov 2026 - CP3 + D1 + Task 9 + Task 10

- User setujui; **CP3 selesai**; lanjut sesuai task.
- **D1 OPSI A dijawab:** `<5 cm` tandon penuh/blind spot aman tidak error; `15-20 cm` normal/aman sampai `<=20`; safe `5-15`, `TANK_LOW>20<=25`, `TANK_CRITICAL>25`, fail-safe `>25`, servo `>20-25`, siklus `<=25`, `MEDIA_DRY<30` tidak berubah. `tasks/plan.md`.
- **D3** `TANK_FULL=5`, `TANK_EMPTY=15` global; safe `5-15`; `waterLevelPct=clamp((15-d)/10*100,0,100)`.
- **Task 9+10 kode:** `src/app/api/iot/telemetry/route.ts`; `src/lib/iot-auth.ts`; `src/lib/validations/iot.ts`; `src/lib/water-level.ts`; `src/lib/alert-evaluator.ts`; `src/lib/devices.ts`; tests `iot-telemetry`,`water-level`,`alert-evaluator`. Tidak T11; tidak schema DB; tidak dependency; tidak commit.
- **Task 9 adversarial review direkonsiliasi:** missing `x-api-key` `401` sebelum `getDb`; Zod `400`; `Content-Type`; `413`; `429 Retry-After` setelah auth+validation; device doc Zod; `ownerId` update; `matchedCount`; no secret. **Sisa trade-off:** no DB schema change/no event id -> no full idempotency; no cross-collection transaction; no durable limiter; no full streaming cap; `500` setelah `insertOne` no rollback.
- **Verifikasi:** lint OK; `tsc` OK; `npm test -- iot-telemetry` 17/17; `npm test -- alert-evaluator` 8/8; `npm test` **100/100 (15)**; build `/api/iot/telemetry` OK; audit 0. **Belum:** runtime DB Task9/10; `ensure-indexes` ulang pada DB T9; hardware; CP4; Task 11; D2/D5/D6/D8/D9/D10; `CRON_SECRET`.
- Task 9/10 **tidak dicentang** karena runtime DB/manual + CP4 + review hasil Task10 pending.