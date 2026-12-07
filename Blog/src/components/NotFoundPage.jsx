import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Home, ArrowLeft, Compass, BookOpen } from 'lucide-react';

function NotFoundPage() {
  const navigate = useNavigate();

  const quickLinks = [
    { label: 'Technology', path: '/posts/category/Technology' },
    { label: 'Business', path: '/posts/category/Business' },
    { label: 'Science', path: '/posts/category/Science' },
    { label: 'Health', path: '/posts/category/Health' },
    { label: 'Sports', path: '/posts/category/Sports' },
    { label: 'Opinion', path: '/posts/category/Opinion' },
    { label: 'Other', path: '/posts/category/Other' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-4 py-16 sm:px-6 lg:px-8 relative overflow-hidden">
      
      {/* Decorative Subtle Background Elements (No Gradients) */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] select-none flex items-center justify-center font-black text-slate-900 text-[28vw] leading-none tracking-tighter">
        404
      </div>

      <div className="max-w-2xl w-full text-center relative z-10">
        
        {/* Brand System Status Pill */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-slate-200/80 shadow-xs mb-8">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
          </span>
          <span className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-600">
            Page Not Found // 404 Error
          </span>
        </div>

        {/* Central Card */}
        <div className="bg-white rounded-[2.5rem] border border-slate-200/80 p-8 sm:p-14 shadow-xl shadow-slate-200/40">
          
          <h1 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight mb-4">
            Lost in the Archives?
          </h1>

          <p className="text-slate-500 text-sm sm:text-base leading-relaxed max-w-lg mx-auto mb-10">
            The article, resource, or destination you requested could not be retrieved. It may have been archived, renamed, or never existed in the Sphere.
          </p>

          {/* Primary Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-10">
            <Link
              to="/"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all shadow-md shadow-indigo-100 hover:shadow-indigo-200 active:scale-95"
            >
              <Home className="w-4 h-4" />
              Return Home
            </Link>

            <Link
              to="/posts"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-2xl text-xs font-black uppercase tracking-widest transition-all active:scale-95"
            >
              <Compass className="w-4 h-4 text-slate-600" />
              Browse Articles
            </Link>

            <button
              onClick={() => navigate(-1)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-transparent hover:bg-slate-50 text-slate-500 hover:text-slate-800 rounded-2xl text-xs font-black uppercase tracking-widest border border-slate-200 transition-all active:scale-95"
            >
              <ArrowLeft className="w-4 h-4" />
              Go Back
            </button>
          </div>

          {/* Divider */}
          <div className="relative mb-8">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-100"></div>
            </div>
            <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-widest text-slate-400 bg-white px-3">
              Explore Popular Sections
            </div>
          </div>

          {/* Category Fallback Badges */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {quickLinks.map((item) => (
              <Link
                key={item.label}
                to={item.path}
                className="text-xs font-bold text-slate-600 hover:text-indigo-600 bg-slate-50 hover:bg-indigo-50 border border-slate-100 hover:border-indigo-100 px-4 py-2 rounded-xl transition-all"
              >
                {item.label}
              </Link>
            ))}
          </div>

        </div>

        {/* Footer Signature */}
        <div className="mt-8 flex items-center justify-center gap-2 text-slate-400 text-xs">
          <BookOpen className="w-4 h-4" />
          <span className="uppercase tracking-[0.2em] font-semibold text-[10px]">
            Herald Sphere Editorial Portal
          </span>
        </div>

      </div>
    </div>
  );
}

export default NotFoundPage;