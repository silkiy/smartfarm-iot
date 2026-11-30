# Smartfarm IoT — Hidroponik NFT Kangkung

Platform **multi-user** untuk monitoring & otomasi **hidroponik NFT kangkung** (Next.js + MongoDB + Auth.js), dengan backend **non-IoT** untuk frontend yang sudah **tidak memakai data dummy**, serta jalur **IoT/ESP32** yang sudah ada.

> Bahasa dokumentasi: **Bahasa Indonesia**. Kode & API menggunakan istilah bahasa Inggris.

---

## 1. Apa ini?

- **Frontend** (`/dashboard/*`) memakai data **sungguhan dari MongoDB** (tidak ada `sample-data`, tidak ada `SampleNotice`, tidak ada dummy). Kondisi kosong ditampilkan sebagai **empty state**, bukan angka palsu.
- **Backend non-IoT** (session-auth) terpisah dari hardware:
  - **Auth** + **owner/admin isolation** + **device management**.
  - **Perangkat**, **telemetri terbaru**, **riwayat**, **kontrol web**, **alerts**, **admin overview**.
- **Backend IoT** (`/api/iot/*`) untuk ESP32 **sudah ada** (`x-api-key`, telemetry ingest, control polling, fail-safe). **Hardware/firmware itu sendiri di luar repo ini** dan belum ditambahkan di sini.

Lihat `tasks/plan.md`, `tasks/todo.md`, `tasks/NOTES.md` untuk ringkasan pekerjaan & keputusan. `.env.example` untuk kontrak environment (tanpa nilai rahasia).

---

## 2. Teknologi

| Layer | Pilihan |
|---|---|
| Framework | **Next.js 16** (App Router, `proxy`, Cache Components) |
| UI | **React 19**, **Tailwind CSS 4** |
| Bahasa | **TypeScript `strict`** |
| Auth | **Auth.js v5** (`next-auth@beta`), **Credentials**, **JWT**, `session.user.id` + `role` |
| Database | **MongoDB** official Node driver (**`mongodb`**, tanpa Mongoose/Prisma) |
| Validasi | **Zod** (boundary API + env) |
| Password | **bcryptjs** (cost ≥ 12) |
| Test | **Vitest** |
| Linter | **ESLint** |

**Prinsip backend**: `requireSession` / `requireDeviceAccess` / `requireAdmin`; owner scoping; `ownerId` server-set; no NoSQL injection; `passwordHash`/`apiKeyHash`/secret **tidak** dikembalikan; `Cache-Control: no-store`; `AppError → HTTP`; **tidak ada schema change** di perubahan non-IoT.

---

## 3. Quick Start

**Requirements:** Node.js **≥ 20.9** (project diuji dengan Node 24), npm, akses **MongoDB** (MongoDB Atlas atau local). Gunakan **database dev/scratch**, bukan production, saat menguji.

```bash
# 1. Install
npm install            # atau: npm ci

# 2. Environment (jangan commit .env!)
cp .env.example .env   # PowerShell: Copy-Item .env.example .env
#   lalu isi nilai kamu sendiri di .env (lihat §4). JANGAN pakai placeholder di produksi.

# 3. Index MongoDB (idempoten; butuh `npx tsx` ephemeral atau tsx terpasang)
npx tsx scripts/ensure-indexes.ts

# 4. Jalankan dev server
npm run dev            # http://localhost:3000
```

- Halaman login `/login`, register `/register`, dashboard `/dashboard`, admin `/dashboard/admin`.
- **Admin**: buat akun `ADMIN` dengan `scripts/create-admin.ts` (lihat §6). Tidak ada endpoint publik untuk promote admin; `register` selalu `USER`.

### Build & produksi

```bash
npm run build
npm run start
```

---

## 4. Environment variables

**Jangan commit `.env`.** `.gitignore` mengabaikan `.env*` kecuali `.env.example`. Isi `.env.example` hanya placeholder, bukan secret. **Jangan mencetak secret di log.**

| Variable | Wajib | Keterangan |
|---|---|---|
| `MONGODB_URI` | ya | `mongodb://` atau `mongodb+srv://...`. Gunakan DB non-prod saat dev. |
| `MONGODB_DB_NAME` | ya | `[A-Za-z0-9_-]+`. |
| `AUTH_SECRET` | ya | ≥ 32 karakter acak. **Jangan bocorkan.** |
| `AUTH_URL` | opsional | default `http://localhost:3000`. |
| `ADMIN_EMAIL` | opsional | divalidasi email; saat ini **belum auto-seed admin**; dipakai `scripts/create-admin.ts`. |
| `CRON_SECRET` | opsional | ≥ 32 karakter; dipakai task cron `DEVICE_OFFLINE` (`/api/cron/*`, **belum diimplementasi**). |
| `ADMIN_PASSWORD` | opsional | hanya untuk `scripts/create-admin.ts`. **Jangan commit.** |
| `ADMIN_NAME` | opsional | nama admin baru (`scripts/create-admin.ts`, default `Admin`). |

**Catatan Vercel/produksi:** set semua env di pengaturan Vercel; `AUTH_URL` = URL produksi; `MONGODB_URI` produksi + DB non-prod; **`ADMIN_PASSWORD` jangan masuk repo**; redeploy + clear cache. `.env.example` hanya template.

---

## 5. Struktur project

```text
src/
  app/
    api/                 # Route Handlers (API)
      auth/...           #   /api/auth/register, /api/auth/[...nextauth]
      devices/...        #   non-IoT device + telemetry + history + control
      alerts/...         #   /api/alerts, /api/alerts/[alertId]/resolve
      admin/overview     #   /api/admin/overview (ADMIN)
      iot/...            #   /api/iot/telemetry, /api/iot/control (ESP32; tidak disentuh oleh backend non-IoT)
    dashboard/...        # halaman UI (server + client)
  components/            # UI
  lib/
    auth-guard.ts        # requireSession/requireDeviceAccess/requireAdmin
    authenticate.ts      # verifikasi kredensial DB
    password.ts          # bcryptjs
    db.ts                # singleton MongoClient
    env.ts               # Zod env
    devices.ts           # DeviceDocument + safe view (toDeviceListItem/toDeviceDetail)
    telemetry.ts         # TelemetryDocument + safe view
    telemetry-history.ts # range + downsample
    alerts.ts            # AlertView + recommendation + query schema
    admin.ts             # AdminOverview types
    alert-evaluator.ts   # aturan alert + atomic dedupe
    water-level.ts       # TANK_* + waterLevelPct
    iot-auth.ts          # x-api-key (IoT)
    validations/         # Zod schemas
    queries.ts           # server data-layer untuk halaman
    api-client.ts        # fetch browser ke API
    api-response.ts      # apiSuccess/apiFailure
    app-error.ts         # AppError
    app-error-http.ts    # AppError → HTTP
    rate-limit.ts        # in-memory (best-effort)
    crypto.ts            # api key + device id + MAC
  proxy.ts               # middleware /dashboard + /dashboard/admin
  auth.ts                # Auth.js config
scripts/
  ensure-indexes.ts
  create-admin.ts        # seed/promote ADMIN (no secret printed)
  verify-checkpoint2.mts
tests/                   # Vitest
tasks/                   # plan/todo/NOTES/checkpoint docs
.env.example
```

---

## 6. Membuat akun **ADMIN**

`register` selalu `role: "USER"`. Untuk admin:

```bash
# PowerShell
$env:ADMIN_EMAIL="admin@example.com"
$env:ADMIN_PASSWORD="ganti-dengan-password-kuat-min-12"
$env:ADMIN_NAME="Admin"            # opsional
npx tsx scripts/create-admin.ts
```

- `MONGODB_URI`/`MONGODB_DB_NAME` dari `.env`; `scripts/create-admin.ts` memuat `.env`. 
- **Jangan commit** `scripts/create-admin.ts` output secret / `.env`. 
- Idempoten: email baru → buat `ADMIN`; user ada → `role="ADMIN"` + **reset `passwordHash`**. 
- `ADMIN_PASSWORD` **min 12**; **tidak dicetak**; hanya **`passwordHash`** bcrypt tersimpan. 
- Login lalu `GET /api/admin/overview` → `200`, `/dashboard/admin`. `USER` → `403`, tanpa sesi → `401`. 

---

## 7. API

Semua respons `{ ok, data }` / `{ ok:false, error:{code,message} }` + `Cache-Control: no-store`. **Session + owner/admin.** Tidak ada `passwordHash`/`apiKeyHash`. 

### Non-IoT (frontend; session Auth.js)
| Method | Path | Keterangan |
|---|---|---|
| `POST` | `/api/auth/register` | registrasi `USER`, hash, dup email `409`, rate-limit. |
| `GET/POST` | `/api/auth/[...nextauth]` | Auth.js v5. |
| `POST` | `/api/devices` | tambah perangkat; `x-api-key` sekali + hash; `ownerId` server. |
| `GET` | `/api/devices/[deviceId]` | detail aman + snapshot. owner/admin. |
| `DELETE` | `/api/devices/[deviceId]` | hapus. owner/admin. |
| `POST` | `/api/devices/[deviceId]/reset-key` | reset API key sekali + hash. owner/admin. |
| `GET` | `/api/devices/[deviceId]/telemetry/latest` | telemetri terbaru. owner/admin. |
| `GET` | `/api/devices/[deviceId]/history?range=1h\|24h\|7d` | kronologis + downsampling. owner/admin. |
| `POST` | `/api/devices/[deviceId]/control` | `mode`,`desiredPumpState`,`triggerServoDose`; **fail-safe pompa ON `409` jika `lastWaterDistanceCm>25`**; desired-state. owner/admin. |
| `GET` | `/api/alerts?resolved=&type=&severity=&limit=` | alerts milik user. |
| `POST` | `/api/alerts/[alertId]/resolve` | `resolved`,`resolvedAt`,`resolvedBy`; idempoten; `ObjectId`. owner/admin. |
| `GET` | `/api/admin/overview` | **ADMIN**: stats global + semua device + users (no secret). |

### IoT / hardware (sudah ada; **di luar** scope non-IoT; tidak disentuh di perubahan ini)
| Method | Path | Keterangan |
|---|---|---|
| `POST` | `/api/iot/telemetry` | ESP32 `x-api-key`; simpan `telemetry`; update snapshot + `lastSeenAt`; server `ownerId`/`recordedAt`/`waterLevelPct`; evaluator alert. |
| `GET` | `/api/iot/control` | ESP32 `x-api-key`; `mode`,`desiredPumpState`,`triggerServoDose`; fail-safe pompa; `no-store`. |

---

## 8. Database (MongoDB)

**Tidak ada schema migration/ORM.** Koleksi: `users`, `devices`, `telemetry`, `alerts`. `scripts/ensure-indexes.ts` membuat index idempoten.

### `users`
`_id`, `name`, `email` (unique), `passwordHash`, `role: USER|ADMIN`, `createdAt`. **`passwordHash` tak dikeluarkan.**

### `devices`
`_id`, `deviceId` (unique), `ownerId`, `name`, `macAddress`, `apiKeyHash`, `mode: AUTO|MANUAL`, `desiredPumpState`, `desiredServoTriggerAt`, `createdAt`, `lastSeenAt`, `lastWaterDistanceCm`, `lastSoilMoisturePct`, `lastPumpState`, `lastServoState`. **`apiKeyHash` tak dikeluarkan.** status online `now-lastSeenAt <= 30s`.

### `telemetry`
`deviceId`, `ownerId`, `waterDistanceCm`, `waterLevelPct`, `soilMoisturePct`, `pumpState`, `servoState`, `mode`, `recordedAt`. `waterLevelPct=clamp((TANK_EMPTY_CM-waterDistanceCm)/(TANK_EMPTY_CM-TANK_FULL_CM)*100,0,100)`, `TANK_FULL_CM=5`, `TANK_EMPTY_CM=15`.

### `alerts`
`ownerId`, `deviceId`, `type: TANK_LOW|TANK_CRITICAL|MEDIA_DRY|DEVICE_OFFLINE`, `severity`, `message`, `resolved`, `resolvedAt`, `resolvedBy`, `createdAt`. `TANK_CRITICAL>25`, `TANK_LOW>20&&<=25`, `MEDIA_DRY<30`, dedupe `deviceId+type+resolved:false`. `recommendation` diturunkan, tidak disimpan. `DEVICE_OFFLINE` **tidak dibuat** di repo ini (cron Task 19 belum).

---

## 9. Keamanan

- **AuthN**: bcryptjs cost≥12, JWT signed `AUTH_SECRET`, generic login error, rate-limit register/login, `httpOnly` session (Auth.js). 
- **AuthZ**: `requireSession`, `requireDeviceAccess` (owner/admin; cross-user `403`; unknown `404`), `requireAdmin`, `proxy`. `role` server dari DB + signed token; **tidak ada endpoint self-promote**; `ownerId` server. 
- **Input**: Zod boundary; unknown keys stripped; `deviceId`/`alertId` validated; **tidak ada NoSQL injection**; JSON invalid `400`. 
- **Data**: `passwordHash`/`apiKeyHash` projection `0`; safe views; **tidak ada secret di response/log**; `dummy-password-for-timing` hanya constant-time auth. 
- **Web control**: `desiredPumpState` `409` fail-safe `>25cm`; tidak langsung hardware. 
- **Supply chain**: `npm audit --omit=dev` `0`; lockfile; **tidak commit `.env`/secret**. 

**Kalau secret pernah di-commit, rotasi.** Jangan `npm audit fix --force`. 

---

## 10. Verifikasi

```bash
npm run lint
npm run typecheck        # tsc --noEmit (setelah build untuk hindari .next/types basi)
npm test                 # vitest run (157/157)
npm run build
npm audit --omit=dev
```

**PowerShell:** `&&` tidak valid; jalankan perintah terpisah. 

---

## 11. Cakupan & keterbatasan (jujur)

- **Non-IoT backend selesai** sesuai scope; **tidak ada data dummy frontend**; empty state bila DB kosong. 
- **IoT/hardware bukan bagian non-IoT**: `/api/iot/*` sudah ada tapi belum runtime ESP32 fisik; **firmware Tasks 12–14 tidak ada**; **`/api/cron/check-offline` `DEVICE_OFFLINE` Task 19 belum**; `CRON_SECRET` belum. 
- **Admin**: `scripts/create-admin.ts`; **`ADMIN_EMAIL` belum auto-seed**; **promote/demote + hapus user admin belum**; admin `/dashboard/devices` melihat semua + reset/delete perangkat user lain (backend admin). 
- `GET /api/devices` list endpoint belum (list server `listDevicesForOwner`/`listAllDevices` + `GET /api/devices/[deviceId]`). 
- **`scripts/create-admin.ts` tidak di-commit** (lokal); `.env` tidak di-commit. 
- **Produksi**: konfigurasi Vercel + DB prod + admin prod + redeploy kamu. 

---

## 12. Dokumentasi terkait

- `tasks/plan.md`, `tasks/todo.md`, `tasks/NOTES.md`, `tasks/CHECKPOINT2.md`
- `.env.example`
- `scripts/ensure-indexes.ts`, `scripts/create-admin.ts`
