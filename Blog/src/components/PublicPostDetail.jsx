import React, { useState, useEffect, useMemo, useContext } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from './Api';
import { 
  FaHeart, FaRegHeart, FaBookmark, FaRegBookmark, 
  FaLink, FaCheck 
} from 'react-icons/fa';
import { 
  FaXTwitter, FaFacebookF, FaWhatsapp, 
  FaLinkedinIn 
} from 'react-icons/fa6';
import DOMPurify from 'dompurify';
import { Helmet } from 'react-helmet-async';
import { AuthContext } from './AuthContext';
import { ReadingProgress } from './ReadingProgress';

// --- SUB-COMPONENT: COMMENT ITEM ---
const CommentItem = ({ comment, onReply, replyingTo,  onDelete,
  canDelete, setCommentForm, commentForm, handleSubmit }) => {
  const isReplying = replyingTo === comment._id;
  const showDelete = canDelete(comment);
  const [showAllReplies, setShowAllReplies] = useState(false);
  const replies = comment.replies || [];
  const visibleReplies = showAllReplies ? replies : replies.slice(0, 2);
  return (
    <div className="mb-4">
      <div className="flex gap-2 items-start group">
        <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-[10px] shrink-0 border border-white shadow-sm">
          {comment.name?.charAt(0).toUpperCase() || 'U'}
        </div>
        <div className="flex-1 min-w-0">
          <div className="bg-slate-50 p-3 rounded-xl rounded-tl-none border border-slate-100">
            <div className="flex justify-between items-center mb-1">
              <h4 className="text-[10px] font-black text-slate-900 uppercase truncate">{comment.name}</h4>
              <span className="text-[8px] font-bold text-slate-400">
                {new Date(comment.createdAt).toLocaleDateString()}
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-snug">{comment.comment}</p>
          </div>
          
          {/* Action Buttons: Reply & Delete */}
          <div className="flex items-center gap-2 mt-1 ml-1">
            <button 
              onClick={() => onReply(isReplying ? null : comment._id)} 
              className="text-[9px] font-black uppercase tracking-widest text-indigo-600 hover:text-indigo-800 transition-colors"
            >
              {isReplying ? 'Cancel' : 'Reply'}
            </button>
            
            {showDelete && (
              <button 
                onClick={() => onDelete(comment._id)}
                className="text-[9px] font-black uppercase tracking-widest text-rose-500 hover:text-rose-700 transition-colors"
              >
                Delete
              </button>
            )}
          </div>

          {isReplying && (
            <div className="mt-2 bg-white border border-slate-200 p-3 rounded-xl shadow-lg">
              <textarea 
                required 
                autoFocus 
                className="w-full bg-slate-50 border border-slate-100 rounded-lg p-2 text-xs focus:ring-1 focus:ring-indigo-500 outline-none mb-2" 
                rows="2" 
                placeholder="Write a reply..." 
                value={commentForm.comment} 
                onChange={(e) => setCommentForm({ ...commentForm, comment: e.target.value, parentId: comment._id })} 
              />
              <button 
                onClick={handleSubmit} 
                className="px-4 py-1.5 bg-indigo-600 text-white font-black text-[8px] uppercase rounded-full hover:bg-indigo-700"
              >
                Post Reply
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Threaded Replies with Sub-pagination */}
      {replies.length > 0 && (
        <div className="ml-6 md:ml-10 mt-2 border-l border-slate-100 pl-4 space-y-2">
          {visibleReplies.map(reply => (
            <CommentItem 
              key={reply._id} 
              comment={reply} 
              onReply={onReply}
              onDelete={onDelete}
              canDelete={canDelete}
              replyingTo={replyingTo} 
              setCommentForm={setCommentForm} 
              commentForm={commentForm} 
              handleSubmit={handleSubmit} 
            />
          ))}

          {/* Show / Hide additional replies link */}
          {replies.length > 2 && (
            <button 
              type="button"
              onClick={() => setShowAllReplies(!showAllReplies)}
              className="text-[10px] font-bold text-indigo-600 hover:underline pt-1"
            >
              {showAllReplies ? 'Hide extra replies' : `View ${replies.length - 2} more replies...`}
            </button>
          )}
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
  const COMMENTS_STEP = 3; // Number of comments to load on each click
  const [visibleCount, setVisibleCount] = useState(3);
  
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [replyingTo, setReplyingTo] = useState(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [trending, setTrending] = useState([]);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentForm, setCommentForm] = useState({ name: '', email: '', comment: '', parentId: null });
  
  const { user } = useContext(AuthContext); 
  const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5014';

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
      setRelatedPosts(relatedRes.data.posts?.filter(p => p._id !== postData._id) || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load dispatch.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get('/api/posts/trending').then(res => setTrending(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (post && user) {
      setIsBookmarked(user.bookmarks?.includes(post._id));
    }
  }, [post, user]);

  // Prepopulate form if user is logged in
  useEffect(() => {
    if (user) {
      setCommentForm((prev) => ({
        ...prev,
        name: prev.name || user.username || `${user.firstName || ''} ${user.lastName || ''}`.trim(),
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  const handleBookmark = async () => {
    if (!user) return alert("Log in to save this dispatch.");
    setIsBookmarked(!isBookmarked);
    try {
      await api.put(`/api/auth/bookmarks/${post._id}`);
    } catch (err) {
      console.error(err);
    }
  };


const handleDeleteComment = async (commentId) => {
  if (!window.confirm("Are you sure you want to delete this comment and all its replies?")) {
    return;
  }

  try {
    const targetId = post?._id || post?.slug;
    await api.delete(`/api/posts/${targetId}/comments/${commentId}`);

    // Remove the comment and its replies from local state
    setComments(prev => prev.filter(c => c._id !== commentId && c.parentId !== commentId));
  } catch (err) {
    console.error("Delete failed:", err);
    alert(err.response?.data?.message || "Failed to delete comment. You may not have permission.");
  }
};


  const canDeleteComment = (comment) => {
    if (!user) return false;

    const isAdmin = user.role === 'admin';
    const isPostAuthor = post?.author?._id === user._id || post?.author === user._id;

    const isUserIdMatch =
      comment.userId &&
      String(comment.userId) === String(user._id || user.id);

    const isEmailMatch =
      comment.email &&
      user.email &&
      comment.email.trim().toLowerCase() === user.email.trim().toLowerCase();

    return isAdmin || isPostAuthor || isUserIdMatch || isEmailMatch;
  };

  // --- IMAGE URL RESOLVER ---
  const getImageUrl = (url) => {
    if (!url) return '/logo.webp';
    if (url.startsWith('http') || url.startsWith('data:')) return url;
    const cleanBase = (baseURL || '').replace(/\/+$/, '');
    return `${cleanBase}${url.startsWith('/') ? '' : '/'}${url}`;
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
        "name": `${post.author?.firstName || ''} ${post.author?.lastName || ''}`.trim() || 'Herald Sphere Writer',
        "description": post.author?.bio,
        "image": getImageUrl(post.author?.profilePic)
      },
      "publisher": {
        "@type": "Organization",
        "name": "Herald Spheres",
        "logo": {
          "@type": "ImageObject",
          "url": "https://heraldspheres.com/logo.webp"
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
    try { 
      await api.put(`/api/posts/${post._id}/like`, { action }); 
    } catch (err) { 
      console.error(err); 
    }
  };

  const handleCommentSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();

    const commentText = commentForm.comment.trim();
    if (!commentText) return;

    const commenterName =
      commentForm.name.trim() ||
      user?.username ||
      `${user?.firstName || ''} ${user?.lastName || ''}`.trim() ||
      'Anonymous Reader';

    const commenterEmail =
      commentForm.email.trim() ||
      user?.email ||
      (user ? `${user.username}@heraldspheres.com` : '');

    if (!commenterEmail) {
      alert("Please provide your email address to leave a comment.");
      return;
    }

    try {
      setSubmittingComment(true);

      const targetId = post?._id || post?.slug;
      const token = localStorage.getItem("token");

      const payload = {
        name: commenterName,
        email: commenterEmail,
        comment: commentText,
        content: commentText,
        parentId: commentForm.parentId || null,
        website: "",
      };

      const config = token
        ? { headers: { Authorization: `Bearer ${token}` } }
        : {};

      const response = await api.post(
        `/api/posts/${targetId}/comments`,
        payload,
        config
      );

      const createdComment = response.data;

      setComments((prev) => [createdComment, ...(Array.isArray(prev) ? prev : [])]);
      setCommentForm((prev) => ({
        ...prev,
        comment: '',
        parentId: null,
      }));
      setReplyingTo(null);
    } catch (err) {
      console.error("Comment submission failed:", {
        status: err.response?.status,
        data: err.response?.data,
        message: err.message,
      });

      const errorMessage =
        err.response?.data?.message ||
        "Unable to post comment. Please make sure name, email, and comment are provided.";

      alert(errorMessage);
    } finally {
      setSubmittingComment(false);
    }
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

// Only slice the root comments to keep initial page height compact
  const visibleThreadedComments = useMemo(() => {
    return threadedComments.slice(0, visibleCount);
  }, [threadedComments, visibleCount]);

  const handleLoadMoreComments = () => {
    setVisibleCount((prev) => prev + COMMENTS_STEP);
  };

  const handleCollapseComments = () => {
    setVisibleCount(COMMENTS_STEP);
  };

  // --- SOCIAL SHARE LINKS CONFIGURATION ---
  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
  const shareTitle = post?.title || "Check out this article on Herald Sphere";

  const socialShareLinks = [
    {
      name: 'X (Twitter)',
      icon: FaXTwitter,
      href: `https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareTitle)}`,
      hoverColor: 'hover:bg-black hover:text-white hover:border-black',
    },
    {
      name: 'Facebook',
      icon: FaFacebookF,
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
      hoverColor: 'hover:bg-[#1877F2] hover:text-white hover:border-[#1877F2]',
    },
    {
      name: 'WhatsApp',
      icon: FaWhatsapp,
      href: `https://api.whatsapp.com/send?text=${encodeURIComponent(shareTitle + " " + shareUrl)}`,
      hoverColor: 'hover:bg-[#25D366] hover:text-white hover:border-[#25D366]',
    },
    {
      name: 'LinkedIn',
      icon: FaLinkedinIn,
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`,
      hoverColor: 'hover:bg-[#0077B5] hover:text-white hover:border-[#0077B5]',
    },
  ];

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
        <title>{post.title} | Herald Spheres</title>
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
                alt={post.author?.firstName || 'Author'} 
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

        {/* CENTER COLUMN: ARTICLE & ENGAGEMENT */}
        <main className="lg:col-span-7 flex flex-col items-start min-h-0 w-full">
          {post.mainImageUrl && (
             <img src={getImageUrl(post.mainImageUrl)} className="w-full h-auto rounded-xl mb-6 shadow-sm" alt={post.title} />
          )}

          {/* ARTICLE CONTENT */}
          <div className="prose max-w-none w-full">
            <div className="ql-editor p-0!" dangerouslySetInnerHTML={{ 
               __html: DOMPurify.sanitize(processedContent, { ADD_TAGS: ["iframe"], ADD_ATTR: ["allow", "allowfullscreen", "frameborder", "id"] }) 
            }} />  
          </div> 
          
          {/* SOCIAL SHARING & ENGAGEMENT BAR */}
          <section className="w-full mt-10 pt-6 pb-6 border-t border-b border-slate-100">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
              
              {/* Left Actions: Like & Bookmark */}
              <div className="flex items-center gap-3">
                <button 
                  onClick={handleLike} 
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-full border transition-all ${
                    liked 
                      ? 'bg-rose-50 border-rose-200 text-rose-600 font-bold' 
                      : 'border-slate-200 text-slate-600 hover:border-rose-300 hover:text-rose-500'
                  }`}
                  title={liked ? "Unlike article" : "Like article"}
                >
                  {liked ? <FaHeart className="w-4 h-4 text-rose-500" /> : <FaRegHeart className="w-4 h-4" />}
                  <span className="text-xs font-black">{likesCount}</span>
                </button>

                <button 
                  onClick={handleBookmark}
                  className={`p-2.5 rounded-full border transition-all ${
                    isBookmarked 
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-600' 
                      : 'border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-600'
                  }`}
                  title={isBookmarked ? "Bookmarked" : "Save article"}
                >
                  {isBookmarked ? <FaBookmark className="w-4 h-4" /> : <FaRegBookmark className="w-4 h-4" />}
                </button>
              </div>

              {/* Right Actions: Social Share Links */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 mr-1">Share:</span>
                
                {socialShareLinks.map((social) => (
                  <a
                    key={social.name}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-9 h-9 rounded-full border border-slate-200 bg-white text-slate-600 flex items-center justify-center transition-all duration-200 ${social.hoverColor} hover:scale-105 shadow-sm`}
                    title={`Share on ${social.name}`}
                  >
                    <social.icon className="w-4 h-4" />
                  </a>
                ))}

                {/* 1-Click Copy Link */}
                <button
                  onClick={copyToClipboard}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-full border text-xs font-bold transition-all ${
                    copied 
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-600' 
                      : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                  title="Copy link to clipboard"
                >
                  {copied ? <FaCheck className="w-3.5 h-3.5 text-emerald-600" /> : <FaLink className="w-3.5 h-3.5" />}
                  <span className="text-[10px] uppercase font-black">{copied ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* COMMENTS SECTION */}
          <section className="w-full mt-10">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-black text-slate-900 tracking-tight uppercase">
                Discussions ({comments.length})
              </h3>

              {/* Counter Pill */}
              {threadedComments.length > 0 && (
                <span className="text-[11px] font-bold text-slate-400">
                  Showing {Math.min(visibleCount, threadedComments.length)} of {threadedComments.length}
                </span>
              )}
            </div>

            {/* Main Comment Form */}
            <form onSubmit={handleCommentSubmit} className="bg-slate-50 p-6 rounded-2xl border border-slate-200 mb-8 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input 
                  type="text" 
                  placeholder="Your Name *"
                  required
                  value={commentForm.name}
                  onChange={(e) => setCommentForm({ ...commentForm, name: e.target.value })}
                  className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <input 
                  type="email" 
                  placeholder="Your Email *"
                  required
                  value={commentForm.email}
                  onChange={(e) => setCommentForm({ ...commentForm, email: e.target.value })}
                  className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <textarea 
                rows="3"
                required
                placeholder="Join the discussion..."
                value={commentForm.comment}
                onChange={(e) => setCommentForm({ ...commentForm, comment: e.target.value, parentId: null })}
                className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
              />
              <button 
                type="submit"
                disabled={submittingComment}
                className="px-6 py-2.5 bg-slate-900 hover:bg-indigo-600 disabled:bg-slate-400 text-white font-bold text-xs uppercase tracking-widest rounded-xl transition-all shadow-md active:scale-95"
              >
                {submittingComment ? 'Posting...' : 'Submit Comment'}
              </button>
            </form>

            {/* Threaded Comments List (Showing sliced comments only) */}
            <div className="space-y-4">
              {threadedComments.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No comments yet. Start the conversation!</p>
              ) : (
                visibleThreadedComments.map((comment) => (
                  <CommentItem 
                    key={comment._id} 
                    comment={comment} 
                    onReply={setReplyingTo} 
                    onDelete={handleDeleteComment}
                    canDelete={canDeleteComment}
                    replyingTo={replyingTo} 
                    setCommentForm={setCommentForm} 
                    commentForm={commentForm} 
                    handleSubmit={handleCommentSubmit} 
                  />
                ))
              )}
            </div>

            {/* =========================================================
                SHOW MORE / COLLAPSE BUTTONS
            ========================================================== */}
            {threadedComments.length > COMMENTS_STEP && (
              <div className="mt-8 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-center gap-3">
                
                {/* Show More Button */}
                {visibleCount < threadedComments.length && (
                  <button
                    type="button"
                    onClick={handleLoadMoreComments}
                    className="px-5 py-2.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-black uppercase tracking-wider transition-all shadow-sm hover:border-indigo-400 hover:text-indigo-600 flex items-center gap-2 group active:scale-95"
                  >
                    <span>Show More Comments</span>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 text-[10px] font-black group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      +{Math.min(COMMENTS_STEP, threadedComments.length - visibleCount)}
                    </span>
                  </button>
                )}

                {/* Collapse Button (Only appears if user expanded beyond the initial 3) */}
                {visibleCount > COMMENTS_STEP && (
                  <button
                    type="button"
                    onClick={handleCollapseComments}
                    className="px-4 py-2 text-slate-400 hover:text-slate-700 text-xs font-black uppercase tracking-wider transition-colors"
                  >
                    Collapse
                  </button>
                )}
              </div>
            )}
          </section>

        </main>

        {/* RIGHT COLUMN: AUTHOR & RELATED */}
        <aside className="lg:col-span-3 flex flex-col gap-8 w-full">
          
          {/* AUTHOR CARD WITH BIO */}
          <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 shadow-sm transition-all hover:shadow-md">
            <p className="text-[8px] font-black uppercase text-indigo-600 mb-4 tracking-[0.2em]">Herald Contributor</p>
            <div className="flex flex-col items-center text-center">
              <img 
                src={getImageUrl(post.author?.profilePic)} 
                className="w-20 h-20 rounded-2xl object-cover border-4 border-white shadow-md mb-3" 
                alt={post.author?.firstName || 'Author'} 
              />
              <h4 className="font-black text-sm text-slate-900 uppercase tracking-tight leading-none">
                {post.author?.firstName} {post.author?.lastName}
              </h4>
              
              <div className="mt-4 pt-4 border-t border-slate-200 w-full">
                <p className="text-[11px] text-slate-500 leading-relaxed italic">
                  {post.author?.bio || "A dedicated writer shaping the future of global dispatches at the Herald Sphere."}
                </p>
              </div>
              
              <Link 
                to={`/author/${post.author?._id}`} 
                className="mt-4 text-[9px] font-black text-indigo-600 uppercase tracking-widest hover:underline"
              >
  View All Articles
</Link>
            </div>
          </div>

           <div className="px-1 mb-10">
            <h5 className="text-[9px] font-black uppercase text-slate-400 mb-4 tracking-widest">
              Related Articles
            </h5>
            
            <div className="space-y-4">
              {relatedPosts.length === 0 ? (
                <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center">
                  <p className="text-[11px] text-slate-400 font-medium italic">
                    No related articles yet.
                  </p>
                </div>
              ) : (
                relatedPosts.map((rp) => (
                  <Link
                    key={rp._id}
                    to={`/posts/${rp.slug}`}
                    className="group flex gap-3 items-center"
                  >
                    <img
                      src={getImageUrl(rp.mainImageUrl)}
                      className="w-14 h-14 rounded-xl object-cover bg-slate-100 shadow-sm shrink-0"
                      alt={rp.title}
                    />
                    <h4 className="text-[10px] font-bold text-slate-900 group-hover:text-indigo-600 line-clamp-2 leading-tight uppercase transition-colors">
                      {rp.title}
                    </h4>
                  </Link>
                ))
              )}
            </div>
          </div>

        </aside>
      </div>
    </div>
  );
}

export default PublicPostDetail;