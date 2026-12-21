import { useEffect, useState } from 'react';

interface Profile {
  name: string;
  role: string;
  bio: string;
}

interface Project {
  id: number;
  title: string;
  description: string;
  techStack: string;
  status: string;
}

const API_BASE = 'http://localhost:3000';

export default function App() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [adminKey, setAdminKey] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [techStack, setTechStack] = useState('');
  const [log, setLog] = useState('Siap menguji endpoint /admin...');
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    try {
      const [profRes, projRes] = await Promise.all([
        fetch(`${API_BASE}/api/profile`),
        fetch(`${API_BASE}/api/projects`),
      ]);
      setProfile(await profRes.json());
      setProjects(await projRes.json());
    } catch (err) {
      setLog(`Gagal terhubung ke backend (${API_BASE}): ${String(err)}`);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setLog('Mengirim POST /admin/projects...\n');
    const start = Date.now();

    try {
      const res = await fetch(`${API_BASE}/admin/projects`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(adminKey.trim() ? { 'x-toed-key': adminKey.trim() } : {}),
        },
        body: JSON.stringify({
          title: title.trim() || 'Proyek Tanpa Judul',
          description: description.trim() || 'Ditambahkan dari Playground Toed v1',
          techStack: techStack.trim() || 'NestJS, Prisma v6, SQLite',
        }),
      });

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let accumulated = `[Status ${res.status}] Membaca stream...\n`;
      setLog(accumulated);

      if (reader) {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          accumulated += decoder.decode(value, { stream: true });
          const elapsed = ((Date.now() - start) / 1000).toFixed(2);
          setLog(`[${elapsed}s] ${accumulated}`);
        }
      } else {
        const text = await res.text();
        accumulated += text;
      }

      const totalTime = ((Date.now() - start) / 1000).toFixed(2);
      setLog(`Selesai dalam ${totalTime}s\n${accumulated}`);

      if (res.status === 201) {
        setTitle('');
        setDescription('');
        setTechStack('');
        await loadData();
      }
    } catch (err) {
      setLog(`Error: ${String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProject = async (id: number) => {
    setLoading(true);
    const start = Date.now();
    setLog(`Mengirim DELETE /admin/projects/${id}...\n`);

    try {
      const res = await fetch(`${API_BASE}/admin/projects/${id}`, {
        method: 'DELETE',
        headers: {
          ...(adminKey.trim() ? { 'x-toed-key': adminKey.trim() } : {}),
        },
      });
      const text = await res.text();
      const totalTime = ((Date.now() - start) / 1000).toFixed(2);
      setLog(`[${totalTime}s] Status ${res.status}\n${text}`);
      if (res.ok) await loadData();
    } catch (err) {
      setLog(`Error: ${String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 px-6 py-10 font-sans">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Hero / Profil */}
        <header className="border border-slate-800 bg-slate-900/60 rounded-2xl p-8">
          <span className="inline-block text-xs font-mono uppercase tracking-widest text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2.5 py-1 rounded">
            Toed v1 Playground • Live
          </span>
          <h1 className="text-3xl md:text-4xl font-bold mt-4">
            {profile?.name || 'Memuat profil...'}
          </h1>
          <p className="text-emerald-300 font-medium mt-1">{profile?.role}</p>
          <p className="text-slate-400 mt-4 leading-relaxed max-w-2xl">
            {profile?.bio}
          </p>
        </header>

        {/* Daftar Proyek */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Proyek (SQLite via Prisma v6)</h2>
            <button
              type="button"
              onClick={loadData}
              className="text-xs font-mono text-slate-400 hover:text-emerald-400 transition"
            >
              Refresh
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {projects.length === 0 ? (
              <p className="text-slate-500 text-sm">
                Belum ada proyek. Tambah lewat panel /admin di bawah.
              </p>
            ) : (
              projects.map((p) => (
                <div
                  key={p.id}
                  className="border border-slate-800 bg-slate-900/40 rounded-xl p-5 flex flex-col justify-between gap-3"
                >
                  <div>
                    <h3 className="font-semibold text-lg">{p.title}</h3>
                    <p className="text-slate-400 text-sm mt-1">{p.description}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                    <span className="text-xs font-mono text-emerald-400 truncate">
                      {p.techStack}
                    </span>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleDeleteProject(p.id)}
                      className="text-xs text-rose-400 hover:text-rose-300 disabled:opacity-50"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Panel Uji /admin (Toed v1) */}
        <section className="border border-slate-800 bg-slate-900/60 rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Panel Uji /admin (Toed v1 Middleware)</h2>
            <span>Akses rute terproteksi memerlukan kunci otorisasi yang valid di header </span>
<code className="text-emerald-300">x-toed-key</code>.
          </div>

          <form onSubmit={handleCreateProject} className="grid gap-3 md:grid-cols-2">
            <input
              type="text"
              placeholder="x-toed-key (kosongkan = tes tarpit)"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              placeholder="Judul proyek"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              placeholder="Deskripsi singkat"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              placeholder="Tech stack (mis. NestJS, Prisma, SQLite)"
              value={techStack}
              onChange={(e) => setTechStack(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="md:col-span-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-medium py-2.5 rounded-lg text-sm transition"
            >
              {loading
                ? 'Menunggu respons / membaca stream tarpit...'
                : 'Kirim ke POST /admin/projects'}
            </button>
          </form>

          <pre className="bg-black/70 border border-slate-800 rounded-lg p-4 text-xs font-mono text-emerald-200/90 overflow-x-auto whitespace-pre-wrap max-h-60 overflow-y-auto">
            {log}
          </pre>
        </section>
      </div>
    </div>
  );
}