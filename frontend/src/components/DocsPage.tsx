import { useState } from 'react';
import { api } from '../lib/api';

const INSTALL_SNIPPET = `npm install toed-middleware
# atau di monorepo playground:
cd backend && npm run start:dev`;

const MIDDLEWARE_SNIPPET = `// backend/src/app.module.ts
consumer
  .apply(ToedMiddleware)
  .forRoutes(
    { path: 'admin', method: RequestMethod.ALL },
    { path: 'admin/{*path}', method: RequestMethod.ALL },
  );`;

const BYPASS_FLOW = [
  {
    layer: '1. Public Read',
    route: 'GET /api/posts',
    behavior: 'Bebas middleware tarpit agar pembaca blog & docs tetap berlatensi rendah.',
  },
  {
    layer: '2. Edge Pre-Gate',
    route: 'admin & admin/{*path}',
    behavior: 'Verifikasi JWT admin (HS256 + exp + role). Lolos -> X-Toed-Bypass: jwt-admin menuju JwtAuthGuard.',
  },
  {
    layer: '3. Tarpit & Cap-IP',
    route: 'Tanpa token / invalid',
    behavior: 'Masuk chunked tarpit (X-Toed-Mode: tarpit) atau 429 cap-ip / cap-global untuk menekan scanner.',
  },
];

export function DocsPage({ onNavigate }: { onNavigate: (tab: 'docs' | 'blog' | 'admin') => void }) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      setCopiedKey(null);
    }
  };

  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-md bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 ring-1 ring-inset ring-emerald-500/30">
              NPM Package Spec • V1 Active
            </span>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white">
              Toed Edge Defense Docs
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Middleware pre-gate untuk NestJS yang memisahkan mitigasi scanner (tarpit &amp; cap-ip) dari validasi identitas{' '}
              <code className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">JwtAuthGuard</code>.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onNavigate('blog')}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-sm font-medium text-slate-100 hover:bg-slate-700"
            >
              Baca Blog Publik
            </button>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="rounded-lg bg-emerald-500 px-3.5 py-2 text-sm font-medium text-slate-950 hover:bg-emerald-400"
            >
              Buka Admin CRUD
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {BYPASS_FLOW.map((item) => (
            <div key={item.layer} className="rounded-lg border border-slate-800 bg-slate-950/70 p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">{item.layer}</div>
              <div className="mt-1 font-mono text-xs text-slate-200">{item.route}</div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">{item.behavior}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Instalasi &amp; Endpoint</h2>
            <button
              type="button"
              onClick={() => copyText('install', INSTALL_SNIPPET)}
              className="rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
            >
              {copiedKey === 'install' ? 'Tersalin' : 'Salin'}
            </button>
          </div>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
            <code>{INSTALL_SNIPPET}</code>
          </pre>
          <p className="mt-3 text-xs text-slate-400">
            Target API aktif: <span className="font-mono text-slate-200">{api.baseUrl}</span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Pendaftaran Rute (path-to-regexp v6+)</h2>
            <button
              type="button"
              onClick={() => copyText('mw', MIDDLEWARE_SNIPPET)}
              className="rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
            >
              {copiedKey === 'mw' ? 'Tersalin' : 'Salin'}
            </button>
          </div>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-sky-300">
            <code>{MIDDLEWARE_SNIPPET}</code>
          </pre>
          <p className="mt-3 text-xs text-slate-400">
            Hindari wildcard lama <code className="text-slate-300">/admin/*</code> agar tidak memicu peringatan{' '}
            <code className="text-slate-300">LegacyRouteConverter</code>.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 text-xs text-slate-300">
        <strong className="text-white">Roadmap V1.1 (Opsional):</strong> Komitmen dua hash (<em>double SHA-256</em> / verifikasi QR ponsel) dan proteksi manifest media tetap dipisah setelah alur JWT + CRUD stabil.
      </div>
    </section>
  );
}