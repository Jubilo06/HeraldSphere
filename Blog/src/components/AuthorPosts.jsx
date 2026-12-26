import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import api from './Api';

function AuthorPosts() {
  const { authorId } = useParams();
  const [posts, setPosts] = useState([]);
  const [author, setAuthor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  // Pagination state
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalPosts, setTotalPosts] = useState(0);

  const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5014';
  const getImageUrl = (url) => {
    if (!url) return '/logo.webp';
    if (url.startsWith('http') || url.startsWith('data:')) return url;
    return `${baseURL.replace(/\/+$/, '')}${url.startsWith('/') ? '' : '/'}${url}`;
  };

  // Initial load
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await api.get(`/api/posts/author/${authorId}?page=1&limit=6`);
        
        setAuthor(res.data.author);
        setPosts(res.data.posts || []);
        setTotalPosts(res.data.totalPosts || 0);
        setHasMore(res.data.hasMore || false);
        setPage(1);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load author's dispatches.");
      } finally {
        setLoading(false);
      }
    };

    if (authorId) fetchInitialData();
  }, [authorId]);

  // Load more handler
  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;

    try {
      setLoadingMore(true);
      const nextPage = page + 1;
      const res = await api.get(`/api/posts/author/${authorId}?page=${nextPage}&limit=6`);

      setPosts((prev) => [...prev, ...(res.data.posts || [])]);
      setHasMore(res.data.hasMore || false);
      setPage(nextPage);
    } catch (err) {
      console.error("Failed to load more posts:", err);
    } finally {
      setLoadingMore(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !author) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <p className="text-sm font-black text-slate-400 uppercase tracking-widest">{error || "Author Not Found"}</p>
        <Link to="/posts" className="mt-4 inline-block text-xs font-bold text-indigo-600 uppercase hover:underline">
          ← Return to dispatches
        </Link>
      </div>
    );
  }

  const authorName = `${author.firstName || ''} ${author.lastName || ''}`.trim() || author.username || 'Contributor';

  return (
    <div className="max-w-5xl mx-auto px-4 py-12 min-h-screen">
      <Helmet>
        <title>{authorName}'s Dispatches | Herald Spheres</title>
        <meta name="description" content={`Read all articles written by ${authorName} on Herald Spheres.`} />
      </Helmet>

      {/* Back button */}
      <Link 
        to="/posts" 
        className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-indigo-600 transition-colors inline-flex items-center gap-1"
      >
        ← Back to all articles
      </Link>

      {/* Author Profile Banner */}
      <div className="mt-6 mb-12 p-6 sm:p-8 bg-slate-50 border border-slate-100 rounded-3xl flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left shadow-sm">
        <img 
          src={getImageUrl(author.profilePic)} 
          alt={authorName} 
          className="w-24 h-24 rounded-2xl object-cover border-4 border-white shadow-md shrink-0" 
        />
        <div className="flex-1">
          <span className="text-[9px] font-black uppercase text-indigo-600 tracking-[0.2em] bg-indigo-50 px-2.5 py-1 rounded-full">
            Herald Contributor
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 uppercase tracking-tight mt-2">
            {authorName}
          </h1>
          <p className="text-xs text-slate-500 mt-2 max-w-xl leading-relaxed italic">
            {author.bio || "A dedicated writer shaping global dispatches at Herald Sphere."}
          </p>
          <div className="mt-4 flex items-center justify-center sm:justify-start gap-2">
            <span className="px-3 py-1 bg-white border border-slate-200 rounded-full text-[10px] font-black uppercase tracking-wider text-slate-700 shadow-xs">
              {totalPosts} {totalPosts === 1 ? 'Article' : 'Articles'} Published
            </span>
          </div>
        </div>
      </div>

      {/* Section Header with Counter */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-8">
        <h2 className="text-sm font-black uppercase tracking-widest text-slate-900">
          Published Articles
        </h2>
        {totalPosts > 0 && (
          <span className="text-xs font-bold text-slate-400">
            Showing {posts.length} of {totalPosts}
          </span>
        )}
      </div>

      {/* Post Grid */}
      {posts.length === 0 ? (
        <div className="p-12 text-center border border-dashed border-slate-200 rounded-3xl bg-slate-50/50">
          <p className="text-xs text-slate-400 font-bold italic">
            This contributor has not published any articles yet.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((p) => (
            <Link 
              key={p._id} 
              to={`/posts/${p.slug || p._id}`} 
              className="group border border-slate-100 rounded-2xl overflow-hidden hover:shadow-xl hover:border-slate-200 transition-all duration-300 flex flex-col bg-white"
            >
              {p.mainImageUrl && (
                <div className="w-full h-44 overflow-hidden bg-slate-100">
                  <img 
                    src={getImageUrl(p.mainImageUrl)} 
                    alt={p.title} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
                  />
                </div>
              )}
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <span className="text-[8px] font-black uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                    {p.category}
                  </span>
                  <h3 className="text-xs font-black text-slate-900 uppercase mt-2.5 group-hover:text-indigo-600 transition-colors line-clamp-2 leading-snug">
                    {p.title}
                  </h3>
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold mt-4 pt-3 border-t border-slate-50">
                  <span>{new Date(p.createdAt).toLocaleDateString()}</span>
                  {p.readingTime && <span>{p.readingTime} min read</span>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Load More Button */}
      {hasMore && (
        <div className="mt-12 text-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={handleLoadMore}
            className="px-6 py-3 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-black uppercase tracking-wider transition-all shadow-sm hover:border-indigo-400 hover:text-indigo-600 disabled:opacity-50 active:scale-95"
          >
            {loadingMore ? 'Loading Articles...' : `Load More Articles (+${Math.min(6, totalPosts - posts.length)})`}
          </button>
        </div>
      )}
    </div>
  );
}

export default AuthorPosts;