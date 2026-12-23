import { useEffect, useMemo, useState } from 'react';
import { api, type PostItem } from '../lib/api';

export function BlogPage() {
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [activePost, setActivePost] = useState<PostItem | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPosts = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.listPublicPosts();
      setPosts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat artikel publik.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPosts();
  }, []);

  const openPost = async (slug: string) => {
    setSelectedSlug(slug);
    setDetailLoading(true);
    setError(null);
    try {
      const { data } = await api.getPublicPostBySlug(slug);
      setActivePost(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat detail artikel.');
    } finally {
      setDetailLoading(false);
    }
  };

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter(
      (p) => p.title.toLowerCase().includes(q) || p.content.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q),
    );
  }, [posts, query]);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/80 p-5">
        <div>
          <h1 className="text-xl font-semibold text-white">Blog Publik</h1>
          <p className="text-sm text-slate-400">
            Endpoint publik <code className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">GET /api/posts</code> tanpa tarpit.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul atau slug..."
            className="w-56 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void loadPosts()}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 hover:bg-slate-700"
          >
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
          Memuat artikel...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {filteredPosts.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-sm text-slate-400">
                Tidak ada artikel yang cocok.
              </div>
            ) : (
              filteredPosts.map((post) => {
                const isSelected = selectedSlug === post.slug;
                return (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => void openPost(post.slug)}
                    className={`w-full rounded-xl border p-4 text-left transition ${
                      isSelected
                        ? 'border-emerald-500/60 bg-emerald-500/10'
                        : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-mono text-[11px] text-emerald-400">{post.slug}</div>
                    <h2 className="mt-1 text-base font-medium text-white">{post.title}</h2>
                    <p className="mt-1.5 line-clamp-2 text-xs text-slate-400">{post.content}</p>
                  </button>
                );
              })
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-7">
            {detailLoading ? (
              <p className="text-sm text-slate-400">Membaca artikel...</p>
            ) : activePost ? (
              <article className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-mono text-emerald-400">{activePost.slug}</span>
                  <span>Diperbarui: {new Date(activePost.updatedAt).toLocaleString('id-ID')}</span>
                </div>
                <h2 className="text-2xl font-semibold text-white">{activePost.title}</h2>
                <div className="whitespace-pre-line text-sm leading-relaxed text-slate-300">
                  {activePost.content}
                </div>
              </article>
            ) : (
              <p className="text-sm text-slate-400">
                Pilih salah satu artikel di sebelah kiri untuk membaca konten lengkapnya.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}