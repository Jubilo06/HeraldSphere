import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from './AuthContext'; // Or '../components/AuthContext'
import api from './Api'; // ✅ FIXED: Import your configured api instance & BASE_URL
import { FaCamera, FaUser, FaEnvelope, FaLock, FaCheckCircle } from 'react-icons/fa';


const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5014';
// Helper function to safely format image URLs (Cloudinary, backend uploads, or external)
const getFullImageUrl = (path) => {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const baseUrl = baseURL || '';
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
};

function EditProfile() {
  const { user, login } = useContext(AuthContext);
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    username: user?.username || '',
    email: user?.email || '',
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    bio: user?.bio || '',
    password: '',
  });

  const [profilePicFile, setProfilePicFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  // ✅ FIXED: Uses dynamic getFullImageUrl instead of hardcoded localhost
  const [currentProfilePicUrl, setCurrentProfilePicUrl] = useState(
    user?.profilePic ? getFullImageUrl(user.profilePic) : ''
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    if (user) {
      setFormData({
        username: user.username || '',
        email: user.email || '',
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        bio: user.bio || '',
        password: '',
      });
      // ✅ FIXED: Dynamically resolve profile pic
      setCurrentProfilePicUrl(user.profilePic ? getFullImageUrl(user.profilePic) : '');
    } else {
      navigate('/login');
    }
  }, [user, navigate]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const maxSize = 10 * 1024 * 1024; // 10MB

      if (file.size > maxSize) {
        setError('File is too large! Please select an image under 10MB.');
        setProfilePicFile(null);
        setPreviewUrl(null);
        e.target.value = null;
        return;
      }

      setError(null);
      setProfilePicFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    const dataToSend = new FormData();
    for (const key in formData) {
      if (key === 'password' && formData[key] === '') {
        continue;
      }
      dataToSend.append(key, formData[key]);
    }
    if (profilePicFile) {
      dataToSend.append('profilePic', profilePicFile);
    }

    try {
      const token = localStorage.getItem('token');

      // ✅ FIXED: Using `api.put` instead of raw `axios.put`
      const response = await api.put('/api/auth/profile', dataToSend, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: `Bearer ${token}`,
        },
      });

      setSuccess(response.data.message || 'Profile updated successfully!');
      login(response.data.user, token);
      setProfilePicFile(null);
      setFormData((prev) => ({ ...prev, password: '' }));
      
      // ✅ FIXED: Uses getFullImageUrl to prevent undefined crashes or broken images
      setCurrentProfilePicUrl(
        response.data.user.profilePic ? getFullImageUrl(response.data.user.profilePic) : ''
      );
    } catch (err) {
      console.error('Profile update error:', err);
      setError(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setLoading(false);
    }
  };

  if (!user) return <div>Loading user data...</div>;
  if (loading)
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-indigo-600"></div>
      </div>
    );

  return (
    <div className="min-h-screen w-full flex items-center justify-center py-12 px-4">
      <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-sm"></div>

      <div className="relative w-full max-w-4xl bg-white/10 backdrop-blur-2xl border border-white/20 shadow-2xl rounded-[2.5rem] overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-3">
          {/* LEFT SIDEBAR: PROFILE IMAGE MANAGEMENT */}
          <div className="p-8 lg:p-12 bg-white/5 border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col items-center justify-center text-center">
            <div className="relative group mb-6">
              <div className="w-40 h-40 md:w-48 md:h-48 rounded-full border-4 border-indigo-500/30 p-1.5 overflow-hidden shadow-2xl">
                <img
                  src={previewUrl || currentProfilePicUrl || 'https://via.placeholder.com/150'}
                  alt="Profile"
                  className="w-full h-full object-cover rounded-full"
                />
              </div>
              <label
                htmlFor="profilePic"
                className="absolute bottom-2 right-2 bg-indigo-600 p-3 rounded-full cursor-pointer shadow-xl hover:bg-indigo-500 transition-all transform hover:scale-110 border-2 border-white/20"
              >
                <FaCamera className="text-white" />
                <input
                  type="file"
                  id="profilePic"
                  className="hidden"
                  accept="image/*"
                  onChange={handleFileChange}
                />
              </label>
            </div>
            <h3 className="text-xl font-black text-white tracking-tight">
              {formData.firstName} {formData.lastName}
            </h3>
            <p className="text-indigo-400 text-xs font-bold uppercase tracking-widest mt-2">
              {user?.role || 'Writer'}
            </p>
          </div>

          {/* RIGHT SIDE: FORM FIELDS */}
          <div className="col-span-2 p-8 lg:p-12">
            <header className="mb-10">
              <h2 className="text-3xl font-black text-white tracking-tighter uppercase">
                Identity Management
              </h2>
              <p className="text-slate-400 text-sm mt-1">
                Update your personal details and digital credentials.
              </p>
            </header>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Username */}
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-300 uppercase tracking-widest flex items-center gap-2 ml-1">
                    <FaUser className="text-indigo-500" /> Username
                  </label>
                  <input
                    name="username"
                    value={formData.username}
                    onChange={handleChange}
                    required
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all"
                  />
                </div>
                {/* Email */}
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-300 uppercase tracking-widest flex items-center gap-2 ml-1">
                    <FaEnvelope className="text-indigo-500" /> Email Address
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all"
                  />
                </div>
                {/* First Name */}
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-300 uppercase tracking-widest ml-1">
                    First Name
                  </label>
                  <input
                    name="firstName"
                    value={formData.firstName}
                    onChange={handleChange}
                    required
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all"
                  />
                </div>
                {/* Last Name */}
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-300 uppercase tracking-widest ml-1">
                    Last Name
                  </label>
                  <input
                    name="lastName"
                    value={formData.lastName}
                    onChange={handleChange}
                    required
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all"
                  />
                </div>
              </div>

              {/* BIO FIELD */}
              <div className="space-y-2 mt-6">
                <label className="text-[10px] font-black text-slate-300 uppercase tracking-widest flex items-center gap-2 ml-1">
                  Professional Bio
                </label>
                <textarea
                  name="bio"
                  value={formData.bio}
                  onChange={handleChange}
                  rows="4"
                  placeholder="Share your expertise and background..."
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all placeholder:text-slate-600 resize-none"
                />
                <p className="text-[13px] text-slate-400 font-medium italic">
                  * This will be visible on your public articles
                </p>
              </div>

              {/* Password */}
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-300 uppercase tracking-widest flex items-center gap-2 ml-1">
                  <FaLock className="text-indigo-500" /> Change Password
                </label>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all placeholder:text-slate-600"
                />
                <p className="text-[13px] text-slate-400 font-medium italic">
                  * Leave blank to maintain current password
                </p>
              </div>

              {/* STATUS MESSAGES */}
              {error && (
                <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs p-4 rounded-xl flex items-center gap-3">
                  {error}
                </div>
              )}
              {success && (
                <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs p-4 rounded-xl flex items-center gap-3">
                  <FaCheckCircle /> {success}
                </div>
              )}

              {/* ACTIONS */}
              <div className="flex items-center gap-4 pt-4">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 cursor-pointer disabled:bg-indigo-900 text-white font-black py-4 rounded-xl shadow-lg shadow-indigo-600/20 transition-all active:scale-[0.98] uppercase text-xs tracking-widest"
                >
                  {loading ? 'Transmitting Data...' : 'Save Profile Changes'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  className="px-6 py-4 border border-white/10 text-white font-bold rounded-xl hover:bg-white/5 transition-all text-xs uppercase tracking-widest"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default EditProfile;