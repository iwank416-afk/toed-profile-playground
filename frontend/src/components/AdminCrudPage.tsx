import { type FormEvent, useEffect, useState } from 'react';
import {
  api,
  type AuthUser,
  buildSimulatedTarpitError,
  type EdgeTelemetryEntry,
  getStoredToken,
  type PostItem,
  setStoredToken,
  ToedApiError,
} from '../lib/api';

export function AdminCrudPage() {
  const [token, setToken] = useState<string>(() => getStoredToken());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [posts, setPosts] = useState<PostItem[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [bypassHeader, setBypassHeader] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [content, setContent] = useState('');
  const [published, setPublished] = useState(false);
  const [saving, setSaving] = useState(false);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tarpitProbe, setTarpitProbe] = useState<string | null>(null);
  //--
 const [telemetryLogs, setTelemetryLogs] = useState<EdgeTelemetryEntry[]>([]);
const [simHits, setSimHits] = useState(3);
const [simIntervalMs, setSimIntervalMs] = useState(1500);
const [simBypassLabel, setSimBypassLabel] = useState('jwt-admin');

  const refreshAdminData = async (activeToken: string) => {
    if (!activeToken) return;
    setLoadingPosts(true);
    setError(null);
    try {
      const meRes = await api.me(activeToken);
      setUser(meRes.data.user);
      const listRes = await api.adminListPosts(activeToken);
      setPosts(listRes.data);
      setBypassHeader(listRes.bypass ?? null);
    } catch (err) {
      if (err instanceof ToedApiError) {
        setError(err.message);
        if (err.status === 401) {
          setStoredToken('');
          setToken('');
          setUser(null);
        }
      } else {
        setError('Gagal memuat data admin.');
      }
    } finally {
      setLoadingPosts(false);
    }
  };

  useEffect(() => {
    if (token) {
      void refreshAdminData(token);
    }
  }, [token]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const { data } = await api.login(username.trim(), password);
      setStoredToken(data.accessToken);
      setToken(data.accessToken);
      setPassword('');
      setFeedback(`Login berhasil sebagai ${data.user?.username || username}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login gagal.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = () => {
    setStoredToken('');
    setToken('');
    setUser(null);
    setPosts([]);
    setBypassHeader(null);
    setFeedback('Sesi JWT dibersihkan.');
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setContent('');
    setPublished(false);
  };

  const startEdit = (post: PostItem) => {
    setEditingId(post.id);
    setTitle(post.title);
    setSlug(post.slug);
    setContent(post.content);
    setPublished(post.published);
    setError(null);
    setFeedback(null);
  };

  const handleSavePost = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const payload = {
        title: title.trim(),
        ...(slug.trim() ? { slug: slug.trim() } : {}),
        content: content.trim(),
        published,
      };
      if (editingId !== null) {
        const res = await api.adminUpdatePost(token, editingId, payload);
        setBypassHeader(res.bypass ?? bypassHeader);
        setFeedback(`Post #${editingId} diperbarui.`);
      } else {
        const res = await api.adminCreatePost(token, payload);
        setBypassHeader(res.bypass ?? bypassHeader);
        setFeedback(`Post #${res.data.id} dibuat.`);
      }
      resetForm();
      await refreshAdminData(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan post.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!token) return;
    setError(null);
    setFeedback(null);
    try {
      await api.adminDeletePost(token, id);
      if (editingId === id) resetForm();
      setFeedback(`Post #${id} dihapus.`);
      await refreshAdminData(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus post.');
    }
  };

  const probeUnauthenticatedAdmin = async () => {
    setTarpitProbe('Mengirim GET /admin/posts tanpa token...');
    try {
      await api.adminListPosts('');
      setTarpitProbe('Respons 200 normal (tidak ter-tarpit).');
    } catch (err) {
      if (err instanceof ToedApiError && err.tarpit) {
        setTarpitProbe(
          `Tertahan Toed Tarpit (${err.toedMode || 'tarpit'}) • hits=${err.tarpit.hits ?? '-'} • steps=${err.tarpit.nodes?.length ?? 0}`,
        );
      } else {
        setTarpitProbe(err instanceof Error ? err.message : 'Ditolak.');
      }
    }
  };
  //--
  const pushTelemetry = (entry: Omit<EdgeTelemetryEntry, 'id' | 'at'>) => {
  const item: EdgeTelemetryEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toLocaleTimeString('id-ID'),
  };
  setTelemetryLogs((prev) => [item, ...prev].slice(0, 25));
};

const runSimulatedTarpitHeader = () => {
  const simErr = buildSimulatedTarpitError(simHits, simIntervalMs);
  setTarpitProbe(
    `${simErr.message} • nodes=${simErr.tarpit?.nodes?.length ?? 0} • interval=${simIntervalMs}ms`,
  );
  pushTelemetry({
    source: 'simulated',
    method: 'GET',
    path: '/admin/posts',
    status: simErr.status,
    toedBypass: null,
    toedMode: simErr.toedMode ?? 'tarpit',
    toedHits: String(simHits),
    summary: `Simulasi chunked tarpit (${simErr.tarpit?.status ?? 'syncing'})`,
    tarpit: simErr.tarpit,
  });
};

const injectSimulatedBypassLog = () => {
  setBypassHeader(simBypassLabel.trim() || 'jwt-admin');
  pushTelemetry({
    source: 'simulated',
    method: 'GET',
    path: '/admin/posts',
    status: 200,
    toedBypass: simBypassLabel.trim() || 'jwt-admin',
    toedMode: null,
    toedHits: null,
    summary: 'Simulasi badge header X-Toed-Bypass pada tampilan admin.',
  });
};
      
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/80 p-5">
        <div>
          <h1 className="text-xl font-semibold text-white">Admin CRUD (JWT + Toed Bypass)</h1>
          <p className="text-sm text-slate-400">
            Kelola draft &amp; publikasi di <code className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">/admin/posts</code>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {bypassHeader && (
            <span className="rounded-md bg-emerald-500/15 px-2.5 py-1 font-mono text-xs text-emerald-300 ring-1 ring-emerald-500/30">
              X-Toed-Bypass: {bypassHeader}
            </span>
          )}
          <button
            type="button"
            onClick={() => void probeUnauthenticatedAdmin()}
            className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
          >
            Uji Probe Tarpit (No JWT)
          </button>
          {token && (
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
            >
              Logout
            </button>
          )}
        </div>
      </div>

      {tarpitProbe && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-950/30 px-4 py-2.5 font-mono text-xs text-amber-200">
          {tarpitProbe}
        </div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-200">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-200">
          {error}
        </div>
      )}

      {!token ? (
        <form
          onSubmit={handleLogin}
          className="max-w-md space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-6"
        >
          <h2 className="text-base font-semibold text-white">Login Admin JWT</h2>
          <div>
            <label className="block text-xs text-slate-400">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            disabled={authBusy}
            className="w-full rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            {authBusy ? 'Memverifikasi...' : 'Masuk & Ambil JWT'}
          </button>
        </form>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSavePost}
            className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                {editingId !== null ? `Edit Post #${editingId}` : 'Buat Post Baru'}
              </h2>
              <span className="text-xs text-slate-400">
                {user?.username || 'admin'} ({user?.role || 'admin'})
              </span>
            </div>

            <div>
              <label className="block text-xs text-slate-400">Judul</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400">Slug (opsional)</label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="otomatis-dari-judul"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400">Konten</label>
              <textarea
                rows={6}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="rounded border-slate-600 bg-slate-950"
              />
              Publikasikan ke Blog Publik
            </label>

            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 rounded-lg bg-emerald-500 px-3 py-2 text-sm font-medium text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : editingId !== null ? 'Simpan Perubahan' : 'Publish / Simpan'}
              </button>
              {editingId !== null && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200"
                >
                  Batal
                </button>
              )}
            </div>
          </form>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-7">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Daftar Post ({posts.length})</h2>
              <button
                type="button"
                onClick={() => void refreshAdminData(token)}
                className="rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
              >
                {loadingPosts ? 'Memuat...' : 'Reload'}
              </button>
            </div>
              {/* //-- */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div>
      <h2 className="text-sm font-semibold text-white">
        Edge Telemetry &amp; Tarpit Header Simulator
      </h2>
      <p className="text-xs text-slate-400">
        Pantau <code className="text-slate-200">X-Toed-Bypass</code> asli atau simulasikan header tarpit lokal tanpa memicu slot server.
      </p>
    </div>
    <button
      type="button"
      onClick={() => setTelemetryLogs([])}
      className="rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
    >
      Bersihkan Log
    </button>
  </div>

  <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs">
    <label className="space-y-1">
      <span className="block text-slate-400">X-Toed-Hits</span>
      <input
        type="number"
        min={1}
        max={99}
        value={simHits}
        onChange={(e) => setSimHits(Math.max(1, Number(e.target.value) || 1))}
        className="w-20 rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-white"
      />
    </label>
    <label className="space-y-1">
      <span className="block text-slate-400">intervalMs</span>
      <input
        type="number"
        min={250}
        max={10000}
        step={250}
        value={simIntervalMs}
        onChange={(e) => setSimIntervalMs(Math.max(250, Number(e.target.value) || 1500))}
        className="w-24 rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-white"
      />
    </label>
    <label className="space-y-1">
      <span className="block text-slate-400">Sim X-Toed-Bypass</span>
      <input
        type="text"
        value={simBypassLabel}
        onChange={(e) => setSimBypassLabel(e.target.value)}
        className="w-36 rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-white"
      />
    </label>
    <button
      type="button"
      onClick={runSimulatedTarpitHeader}
      className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 font-medium text-amber-200 hover:bg-amber-500/25"
    >
      Simulasi Header Tarpit
    </button>
    <button
      type="button"
      onClick={injectSimulatedBypassLog}
      className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 font-medium text-emerald-200 hover:bg-emerald-500/25"
    >
      Simulasi X-Toed-Bypass
    </button>
  </div>

  <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950 divide-y divide-slate-800/80 font-mono text-xs">
    {telemetryLogs.length === 0 ? (
      <div className="p-4 text-slate-500">Belum ada log request atau simulasi.</div>
    ) : (
      telemetryLogs.map((row) => (
        <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-500">{row.at}</span>
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] uppercase ${
                row.source === 'live'
                  ? 'bg-sky-500/15 text-sky-300'
                  : 'bg-purple-500/15 text-purple-300'
              }`}
            >
              {row.source}
            </span>
            <span className="text-slate-200">
              {row.method} {row.path}
            </span>
            <span className="text-slate-400">HTTP {row.status}</span>
            {row.toedBypass && (
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                X-Toed-Bypass: {row.toedBypass}
              </span>
            )}
            {row.toedMode && (
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                X-Toed-Mode: {row.toedMode}
                {row.toedHits ? ` (hits=${row.toedHits})` : ''}
              </span>
            )}
          </div>
          <span className="text-[11px] text-slate-400">{row.summary}</span>
        </div>
      ))
    )}
  </div>
</div>
              {/* //-- */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 pr-3">Judul &amp; Slug</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {posts.map((post) => (
                    <tr key={post.id} className="align-top">
                      <td className="py-2.5 pr-3 font-mono text-slate-400">#{post.id}</td>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-white">{post.title}</div>
                        <div className="font-mono text-[11px] text-slate-500">{post.slug}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-flex rounded px-2 py-0.5 text-[11px] font-medium ${
                            post.published
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-slate-700/60 text-slate-300'
                          }`}
                        >
                          {post.published ? 'Published' : 'Draft'}
                        </span>
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => startEdit(post)}
                          className="mr-2 rounded border border-slate-700 px-2 py-1 text-slate-200 hover:bg-slate-800"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(post.id)}
                          className="rounded border border-rose-500/40 px-2 py-1 text-rose-300 hover:bg-rose-500/10"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}