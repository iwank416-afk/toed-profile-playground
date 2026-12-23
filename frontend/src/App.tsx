import { useState } from 'react';
import { AdminCrudPage } from './components/AdminCrudPage';
import { BlogPage } from './components/BlogPage';
import { DocsPage } from './components/DocsPage';

type Tab = 'docs' | 'blog' | 'admin';

export default function App() {
  const [tab, setTab] = useState<Tab>('docs');

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            <span className="font-mono text-sm font-semibold tracking-tight text-white">
              toed-profile-playground
            </span>
          </div>

          <nav className="flex gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
            {(
              [
                ['docs', 'Docs (NPM)'],
                ['blog', 'Blog'],
                ['admin', 'Admin CRUD'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  tab === key ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {tab === 'docs' && <DocsPage onNavigate={setTab} />}
        {tab === 'blog' && <BlogPage />}
        {tab === 'admin' && <AdminCrudPage />}
      </main>
    </div>
  );
}