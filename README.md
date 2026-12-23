# toed-profile-playground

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
│       └── auth/            # AuthModule, JwtAuthGuard, jwt-verify.util.ts
└── frontend/
    ├── vite.config.ts       # Dev proxy ke /api, /auth, /admin
    └── src/
        ├── App.tsx
        ├── lib/api.ts       # Client API, deteksi tarpit, & builder simulasi
        └── components/
            ├── DocsPage.tsx
            ├── BlogPage.tsx
            └── AdminCrudPage.tsx
