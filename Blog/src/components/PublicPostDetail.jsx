import React, { useState, useEffect, useMemo, useContext } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from './Api';
import { 
  FaHeart, FaRegHeart, FaTwitter, 
  FaLink, FaCheck, FaWhatsapp, 
  FaTelegramPlane, FaBookmark, FaRegBookmark, FaFire  
} from 'react-icons/fa';
import DOMPurify from 'dompurify';
import { Helmet } from 'react-helmet-async';
import { AuthContext } from './AuthContext';
import { ReadingProgress } from './ReadingProgress';

// --- SUB-COMPONENT: COMMENT ITEM ---
const CommentItem = ({ comment, onReply, replyingTo, setCommentForm, commentForm, handleSubmit }) => {
  const isReplying = replyingTo === comment._id;
  return (
    <div className="mb-4">
      <div className="flex gap-2 items-start group">
        <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-[10px] shrink-0 border border-white shadow-sm">
          {comment.name?.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="bg-slate-50 p-3 rounded-xl rounded-tl-none border border-slate-100">
            <div className="flex justify-between items-center mb-1">
              <h4 className="text-[10px] font-black text-slate-900 uppercase truncate">{comment.name}</h4>
              <span className="text-[8px] font-bold text-slate-400">{new Date(comment.createdAt).toLocaleDateString()}</span>
            </div>
            <p className="text-xs text-slate-600 leading-snug">{comment.comment}</p>
          </div>
          <button onClick={() => onReply(isReplying ? null : comment._id)} className="mt-1 ml-1 text-[9px] font-black uppercase tracking-widest text-indigo-600 hover:text-indigo-800 transition-colors">
            {isReplying ? 'Cancel' : 'Reply'}
          </button>
          {isReplying && (
            <div className="mt-2 bg-white border border-slate-200 p-3 rounded-xl shadow-lg animate-in fade-in slide-in-from-top-1">
              <textarea required autoFocus className="w-full bg-slate-50 border border-slate-100 rounded-lg p-2 text-xs focus:ring-1 focus:ring-indigo-500 outline-none mb-2" rows="2" placeholder="Write a reply..." value={commentForm.comment} onChange={(e) => setCommentForm({ ...commentForm, comment: e.target.value, parentId: comment._id })} />
              <button onClick={handleSubmit} className="px-4 py-1.5 bg-indigo-600 text-white font-black text-[8px] uppercase rounded-full hover:bg-indigo-700">Post Reply</button>
            </div>
          )}
        </div>
      </div>
      {comment.replies?.length > 0 && (
        <div className="ml-6 md:ml-10 mt-2 border-l border-slate-100 pl-4 space-y-2">
          {comment.replies.map(reply => (
            <CommentItem key={reply._id} comment={reply} onReply={onReply} replyingTo={replyingTo} setCommentForm={setCommentForm} commentForm={commentForm} handleSubmit={handleSubmit} />
          ))}
        </div>
      )}
    </div>
  );
};

// --- MAIN COMPONENT ---
function PublicPostDetail() {
  const { slug } = useParams();
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [relatedPosts, setRelatedPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [replyingTo, setReplyingTo] = useState(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [trending, setTrending] = useState([]);
  const [commentForm, setCommentForm] = useState({ name: '', email: '', comment: '', parentId: null });
  const { user } = useContext(AuthContext); 

  useEffect(() => {
    if (slug && slug !== 'undefined') {
      window.scrollTo(0, 0);
      loadData();
    }
  }, [slug]);

  const loadData = async () => {
    setLoading(true);
    try {
      const postRes = await api.get(`/api/posts/${slug}`);
      const postData = postRes.data;
      setPost(postData);
      setLikesCount(postData.likes || 0);

      const [commRes, relatedRes] = await Promise.all([
        api.get(`/api/posts/${postData._id}/comments`),
        api.get(`/api/posts?category=${postData.category}&limit=4`)
      ]);

      setComments(Array.isArray(commRes.data) ? commRes.data : []);
      setRelatedPosts(relatedRes.data.posts.filter(p => p._id !== postData._id));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load dispatch.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get('/api/posts/trending').then(res => setTrending(res.data));
  }, []);

  useEffect(() => {
    if (post && user) {
      setIsBookmarked(user.bookmarks?.includes(post._id));
    }
  }, [post, user]);

  const handleBookmark = async () => {
    if (!user) return alert("Log in to save this dispatch.");
    setIsBookmarked(!isBookmarked);
    await api.put(`/api/auth/bookmarks/${post._id}`);
  };

  // --- IMAGE URL RESOLVER ---
  const getImageUrl = (url) => {
    if (!url) return '/logo.webp';
    if (url.startsWith('http') || url.startsWith('data:')) return url;
    return `http://localhost:5014${url.startsWith('/') ? '' : '/'}${url}`;
  };

  // --- SCHEMA MARKUP (JSON-LD) ---
  const schemaMarkup = useMemo(() => {
    if (!post) return null;
    return {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      "headline": post.title,
      "description": post.content.substring(0, 160).replace(/<[^>]*>?/gm, ''),
      "image": getImageUrl(post.mainImageUrl),
      "author": {
        "@type": "Person",
        "name": `${post.author?.firstName} ${post.author?.lastName}`,
        "description": post.author?.bio,
        "image": getImageUrl(post.author?.profilePic)
      },
      "publisher": {
        "@type": "Organization",
        "name": "Herald Sphere",
        "logo": {
          "@type": "ImageObject",
          "url": "https://heraldsphere.com/logo.webp"
        }
      },
      "datePublished": post.createdAt,
      "dateModified": post.updatedAt
    };
  }, [post]);

  const processedContent = useMemo(() => {
    if (!post?.content) return "";
    const parser = new DOMParser();
    const doc = parser.parseFromString(post.content, 'text/html');

    const images = doc.querySelectorAll('img');
    images.forEach((img) => {
      const src = img.getAttribute('src');
      if (src && !src.startsWith('http') && !src.startsWith('data:')) {
        img.setAttribute('src', getImageUrl(src));
      }
      img.setAttribute('loading', 'lazy');
      img.setAttribute('class', 'max-w-full h-auto rounded-lg shadow-sm my-4');
    });

    const headings = doc.querySelectorAll('h2, h3');
    headings.forEach((h, index) => {
      const id = (h.innerText || "").toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-') + '-' + index;
      h.setAttribute('id', id);
    });
    return doc.body.innerHTML;
  }, [post?.content]);

  const toc = useMemo(() => {
    if (!post?.content) return [];
    const parser = new DOMParser();
    const doc = parser.parseFromString(post.content, 'text/html');
    const headings = Array.from(doc.querySelectorAll('h2, h3'));
    return headings.map((h, index) => ({
      id: (h.innerText || "").toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-') + '-' + index,
      text: h.innerText,
      level: h.tagName
    }));
  }, [post?.content]);

  const handleLike = async () => {
    const action = liked ? 'unlike' : 'like';
    setLiked(!liked);
    setLikesCount(prev => liked ? prev - 1 : prev + 1);
    try { await api.put(`/api/posts/${post._id}/like`, { action }); } catch (err) { console.error(err); }
  };

  const handleCommentSubmit = async (e) => {
    e.preventDefault();
    if (!commentForm.comment || !commentForm.name) return;
    try {
      const res = await api.post(`/api/posts/${post._id}/comments`, commentForm);
      setComments([res.data, ...comments]);
      setCommentForm({ name: '', email: '', comment: '', parentId: null });
      setReplyingTo(null);
    } catch (err) { console.error(err); }
  };

  const threadedComments = useMemo(() => {
    const map = {};
    comments.forEach(c => map[c._id] = { ...c, replies: [] });
    const roots = [];
    comments.forEach(c => {
      if (c.parentId && map[c.parentId]) map[c.parentId].replies.push(map[c._id]);
      else if (!c.parentId) roots.push(map[c._id]);
    });
    return roots;
  }, [comments]);

  const shareUrl = window.location.href;
  const shareTitle = post?.title || "Check out this article on Herald Sphere";

  const copyToClipboard = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) return <div className="h-screen flex items-center justify-center bg-white"><div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div></div>;
  if (error || !post) return <div className="text-center py-20 font-black text-slate-300">NOT FOUND</div>;

  return (
    <div className="w-full bg-white min-h-screen">
      <ReadingProgress />
      <Helmet>
        <title>{post.title} | Herald Sphere</title>
        <meta name="description" content={post.content.substring(0, 160).replace(/<[^>]*>?/gm, '')} />
        {schemaMarkup && <script type="application/ld+json">{JSON.stringify(schemaMarkup)}</script>}
      </Helmet>

      {/* HEADER */}
      <header className="max-w-5xl mx-auto px-4 pt-4 pb-2">
        <Link to="/posts" className="text-[10px] font-black text-slate-400 uppercase tracking-tighter hover:text-indigo-600 transition-colors">← Back</Link>
        <div className="mt-2 border-b border-slate-100 pb-2">
          <span className="text-[9px] font-black text-indigo-600 uppercase bg-indigo-50 px-2 py-0.5 rounded">{post.category}</span>
          <h1 className="text-2xl md:text-4xl lg:text-5xl font-black leading-tight mt-1 tracking-tighter text-slate-900">{post.title}</h1>
          <div className="flex items-center gap-3 text-[10px] text-slate-400 mt-2 font-bold uppercase tracking-widest">
             <img 
                src={getImageUrl(post.author?.profilePic)} 
                className="w-6 h-6 rounded-full object-cover border border-slate-200" 
                alt={post.author?.firstName} 
             />
             <span>{post.author?.firstName} {post.author?.lastName} • {new Date(post.createdAt).toLocaleDateString()}</span>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start mt-4">
        
        {/* LEFT COLUMN: TOC */}
        <aside className="hidden lg:block lg:col-span-2 sticky top-24 self-start">
          <h4 className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-4 border-b border-slate-100 pb-1">Contents</h4>
          <nav className="flex flex-col gap-3">
            {toc.map((item) => (
              <a key={item.id} href={`#${item.id}`} className={`text-[15px] font-bold transition-all hover:text-indigo-600 ${item.level === 'H3' ? 'ml-3 text-slate-400' : 'text-slate-600'}`}>
                {item.text}
              </a>
            ))}
          </nav>
        </aside>

        {/* CENTER COLUMN: ARTICLE */}
        <main className="lg:col-span-7 flex flex-col items-start min-h-0">
          {post.mainImageUrl && (
             <img src={getImageUrl(post.mainImageUrl)} className="w-full h-auto rounded-xl mb-6 shadow-sm" alt={post.title} />
          )}

          {/* ARTICLE CONTENT */}
          <div className="prose max-w-none w-full">
   <div className="ql-editor p-0!" dangerouslySetInnerHTML={{ 
     __html: DOMPurify.sanitize(processedContent, { ADD_TAGS: ["iframe"], ADD_ATTR: ["allow", "allowfullscreen", "frameborder", "id"] }) 
   }} />  
</div> 
          
          {/* Interaction and Comments (omitted for brevity, keep your existing logic here) */}
        </main>

        {/* RIGHT COLUMN: AUTHOR & TRENDING */}
        <aside className="lg:col-span-3 flex flex-col gap-8">
          
          {/* AUTHOR CARD WITH BIO */}
          <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 shadow-sm transition-all hover:shadow-md">
            <p className="text-[8px] font-black uppercase text-indigo-600 mb-4 tracking-[0.2em]">Herald Contributor</p>
            <div className="flex flex-col items-center text-center">
              <img 
                src={getImageUrl(post.author?.profilePic)} 
                className="w-20 h-20 rounded-2xl object-cover border-4 border-white shadow-md mb-3" 
                alt={post.author?.firstName} 
              />
              <h4 className="font-black text-sm text-slate-900 uppercase tracking-tight leading-none">
                {post.author?.firstName} {post.author?.lastName}
              </h4>
              
              {/* BIO DISPLAY */}
              <div className="mt-4 pt-4 border-t border-slate-200 w-full">
                <p className="text-[11px] text-slate-500 leading-relaxed italic">
                  {post.author?.bio || "A dedicated writer shaping the future of global dispatches at the Herald Sphere."}
                </p>
              </div>
              
              <Link to={`/my-posts`} className="mt-4 text-[9px] font-black text-indigo-600 uppercase tracking-widest hover:underline">
                View All Articles
              </Link>
            </div>
          </div>

          {/* RELATED ARTICLES */}
          <div className="px-1 mb-10">
            <h5 className="text-[9px] font-black uppercase text-slate-400 mb-4 tracking-widest">Related Articles</h5>
            <div className="space-y-4">
              {relatedPosts.map(rp => (
                <Link key={rp._id} to={`/posts/${rp.slug}`} className="group flex gap-3 items-center">
                  <img src={getImageUrl(rp.mainImageUrl)} className="w-14 h-14 rounded-xl object-cover bg-slate-100 shadow-sm" alt="" />
                  <h4 className="text-[10px] font-bold text-slate-900 group-hover:text-indigo-600 line-clamp-2 leading-tight uppercase">
                    {rp.title}
                  </h4>
                </Link>
              ))}
            </div>
          </div>

        </aside>
      </div>
    </div>
  );
}

export default PublicPostDetail;