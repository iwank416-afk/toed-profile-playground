# toed-profile-playground

**Edge Defense & Tarpit Playground untuk NestJS + JWT + React**

`toed-profile-playground` adalah proyek eksperimen full-stack untuk menguji bagaimana sebuah aplikasi web bisa **memisahkan mitigasi bot/scanner dari autentikasi identitas**. Di sini, rute admin tidak sekadar mengembalikan `401` atau `403`, tetapi bisa menahan akses mencurigakan di lapisan *middleware* (*tarpit* chunked + batas IP/global), sementara admin yang sah tetap bisa bekerja normal lewat JWT.

---

## Masalah yang Ingin Diuji

Pada endpoint sensitif seperti `/admin/*`, scanner otomatis dan percobaan *brute-force* sering membuang waktu tim atau membebani *guard* aplikasi. Di sisi lain, memblokir seluruh rute secara membabi buta bisa mengganggu alur kerja admin maupun *preflight* browser (`OPTIONS`).

Playground ini menguji pola berlapis:
1. **Konten publik tetap cepat** (`/api/posts`) tanpa gangguan *tarpit*.
2. **Preflight CORS aman** (`OPTIONS` dilewatkan sebelum *tarpit* agar browser tidak gagal mengirim `Authorization`).
3. **Pre-gate di level middleware** (`ToedMiddleware`):
   - **JWT admin valid (`HS256`, `exp`, `role === 'admin'`)** → mendapat bypass (`X-Toed-Bypass: jwt-admin`) lalu masuk ke `JwtAuthGuard` dan controller CRUD.
   - **Tanpa token / token tidak valid** → masuk ke *chunked tarpit* (`X-Toed-Mode: tarpit`, payload `syncing` + `nodes`) atau batas *cap-ip* / *cap-global* (`429`).

---

## Apa yang Ada di Dalam Repo Ini

- **Backend (NestJS 12, ESM / Node 22, Prisma + SQLite)**
  - Endpoint blog publik (`/api/posts`, `/api/posts/:slug`)
  - Autentikasi admin (`/auth/login`, `/auth/me`) dengan `scrypt` + JWT (`HS256`)
  - CRUD admin (`/admin/posts`, `/admin/posts/:id`) yang dilindungi `ToedMiddleware` + `JwtAuthGuard`
  - Konfigurasi CORS dengan `exposedHeaders` (`X-Toed-Bypass`, `X-Toed-Mode`, `X-Toed-Hits`)
- **Frontend (React + Vite + Tailwind CSS v3)**
  - **Docs (NPM)**: ringkasan konsep, alur bypass, dan contoh pendaftaran rute `admin` & `admin/{*path}`
  - **Blog**: daftar dan pembaca artikel publik dengan pencarian
  - **Admin CRUD**: login JWT, kelola draft/publikasi, tombol *probe* tarpit, panel log telemetri, serta simulator header tarpit lokal (berlabel `simulated` agar tidak tertukar dengan respons server asli)

---
Playground full-stack untuk menguji **Toed** (edge defense middleware pada NestJS) yang dipadukan dengan autentikasi JWT (`HS256`), CRUD artikel/blog berbasis Prisma + SQLite, serta antarmuka React + Vite + Tailwind CSS v3.

## Arsitektur & Alur Pertahanan

- **Public Read (`/api/posts`, `/api/posts/:slug`)**: Bebas dari tarpit agar pembaca blog dan dokumentasi tetap berlatensi rendah.
- **Auth (`/auth/login`, `/auth/me`)**: Login admin dengan verifikasi `scrypt` dan penerbitan JWT (`HS256`).
- **Edge Pre-Gate (`ToedMiddleware` pada `admin` & `admin/{*path}`)**:
  - Method `OPTIONS` dilewatkan lebih dulu (`X-Toed-Bypass: cors-preflight`) agar preflight CORS browser tidak memakan slot tarpit.
  - Request dengan Bearer JWT admin yang valid (verifikasi signature `HS256`, `exp`, dan `role === 'admin'`) mendapat bypass (`X-Toed-Bypass: jwt-admin`) menuju `JwtAuthGuard`.
  - Request tanpa token, token tidak valid, atau scanner/brute-force diarahkan ke chunked tarpit (`X-Toed-Mode: tarpit`, `X-Toed-Hits`, payload `syncing` + `nodes`) atau batas IP/global (`429 cap-ip` / `cap-global`).
- **CORS & Preflight**: Mengizinkan origin Vite (`http://localhost:5173`, `http://127.0.0.1:5173`), header `Authorization` & `Content-Type`, serta mengekspos `X-Toed-Bypass`, `X-Toed-Mode`, dan `X-Toed-Hits`.

## Struktur Proyek
 
```text
toed-profile-playground/
├── backend/
│   ├── prisma/              # Schema & seed (SQLite)
│   └── src/
│       ├── app.module.ts    # MiddlewareConsumer (admin & admin/{*path})
│       ├── main.ts          # CORS & exposedHeaders
│       ├── auth/            # AuthModule, JwtAuthGuard, jwt-verify.util.ts
│       └── toed/            # ToedMiddleware (OPTIONS pass-through, JWT bypass, tarpit/cap-ip)
└── frontend/
    ├── vite.config.ts       # Dev proxy ke /api, /auth, /admin
    └── src/
        ├── App.tsx
        ├── lib/api.ts       # Client API, deteksi tarpit, & builder simulasi
        └── components/
            ├── DocsPage.tsx
            ├── BlogPage.tsx
            └── AdminCrudPage.tsx
```

## Cara Menjalankan di Lokal

### 1. Backend
```bash
cd backend
cp .env.example .env        # isi JWT_SECRET dan DATABASE_URL
npx prisma migrate dev
SEED_ADMIN_PASSWORD="admin12345" SEED_FORCE_RESET=true npx tsx prisma/seed.ts
npm run start:dev
```
### 2. Frontend
```bash
cd frontend
npm install
# Opsional: kosongkan VITE_API_URL untuk memakai Vite proxy ke http://localhost:3000,
# atau set VITE_API_URL=http://localhost:3000 untuk akses lintas origin langsung.
npm run dev
```
## Smoke Test Cepat
```bash
# 1. Publik
curl.exe -s http://localhost:3000/api/posts

# 2. Preflight CORS
curl.exe -i -s -X OPTIONS http://localhost:3000/admin/posts \
  -H "Origin: http://localhost:5173" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: authorization,content-type"

# 3. Tanpa JWT -> tarpit
curl.exe -i -s http://localhost:3000/admin/posts

# 4. Login JWT
LOGIN_RES=$(curl.exe -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin12345"}')
```
## Smoke Test Cepat (Teruji)

```bash
# 1. Login admin & ambil token JWT (tanpa memicu "stdout is not a tty" di Git Bash)
LOGIN_RES=$(curl.exe -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin12345"}')

TOKEN=$(printf '\%s' "$LOGIN_RES" | python -c "import sys,json; print(json.load(sys.stdin).get('accessToken',''))" 2>/dev/null \
  || printf '%s' "$LOGIN_RES" | sed -n 's/.*"accessToken":"\([^"]*\)".*/\1/p')
echo "TOKEN_LEN=${#TOKEN}"

# 2. Validasi sesi JWT (harus 200 & role admin)
curl.exe -s http://localhost:3000/auth/me \
  -H "Authorization: Bearer $TOKEN"

# 3. Bypass Toed pada GET /admin/posts (harus 200, X-Toed-Bypass: jwt-admin, termasuk draft)
curl.exe -i -s http://localhost:3000/admin/posts \
  -H "Authorization: Bearer $TOKEN"

# 4. Akses tanpa JWT ke /admin/posts (harus masuk chunked tarpit)
curl.exe -i -s http://localhost:3000/admin/posts
# Ekspektasi: HTTP/1.1 200 OK, X-Toed-Mode: tarpit, Transfer-Encoding: chunked, payload {"status":"syncing",...}

# 5. Siklus CRUD POST -> PUT -> DELETE (membersihkan data uji)
CREATED_ID=$(curl.exe -s -X POST http://localhost:3000/admin/posts \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Smoke Test Toed","content":"Isi uji CRUD","published":false}' \
  | python -c "import sys,json; print(json.load(sys.stdin).get('id',''))" 2>/dev/null)
echo "CREATED_ID=$CREATED_ID"

curl.exe -i -s -X PUT "http://localhost:3000/admin/posts/${CREATED_ID}" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Smoke Test Toed (Updated)","published":true}'

curl.exe -i -s -X DELETE "http://localhost:3000/admin/posts/${CREATED_ID}" \
  -H "Authorization: Bearer $TOKEN"

# 6. Preflight CORS untuk browser Vite (harus 204 & expose header Toed)
curl.exe -i -s -X OPTIONS http://localhost:3000/admin/posts \
  -H "Origin: http://localhost:5173" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: authorization,content-type"
# Ekspektasi: 204 No Content + Access-Control-Expose-Headers: X-Toed-Bypass,X-Toed-Mode,X-Toed-Hits
```
