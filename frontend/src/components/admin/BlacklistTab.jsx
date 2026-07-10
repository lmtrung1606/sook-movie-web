import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import apiClient from '../../utils/apiClient';
import { toast } from 'react-hot-toast';

// ─── Type Badge ───────────────────────────────────────────────────────────────
const TypeBadge = ({ type }) => {
  const cfg = {
    movie:    { label: 'Phim',      cls: 'bg-[#E50914]/10 text-[#E50914]' },
    category: { label: 'Thể loại', cls: 'bg-amber-500/10 text-amber-400' },
    country:  { label: 'Quốc gia', cls: 'bg-sky-500/10 text-sky-400' },
  }[type] || { label: type, cls: 'bg-gray-700/60 text-gray-400' };
  return (
    <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase tracking-wide flex-shrink-0 ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
};

// ─── Skeleton ─────────────────────────────────────────────────────────────────
const LoadingSkeleton = () => (
  <div className="p-4 space-y-2">
    {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-[60px] skeleton-shimmer rounded-lg" />)}
  </div>
);

const EmptyState = () => (
  <div className="py-16 flex flex-col items-center gap-2">
    <svg className="w-8 h-8 text-gray-700 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
    <p className="text-gray-600 text-sm">Danh sách trống</p>
  </div>
);

// ─── BLRow ────────────────────────────────────────────────────────────────────
const BLRow = ({ name, slug, type, thumb, date, onRemove }) => (
  <div className="flex items-center gap-4 px-5 py-3.5 hover:bg-[#171717] transition-colors group">
    <div className="w-8 h-11 rounded overflow-hidden bg-[#222] flex-shrink-0 flex items-center justify-center text-gray-700">
      {type === 'movie' && thumb
        ? <img src={`https://img.ophim.live/uploads/movies/${thumb}`} alt="" className="w-full h-full object-cover" onError={e => e.target.style.opacity='0'} />
        : type === 'category'
          ? <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" /></svg>
          : <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" /></svg>
      }
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-white text-sm font-medium line-clamp-1">{name}</p>
      <p className="text-gray-600 text-xs font-mono mt-0.5">{slug}</p>
    </div>
    <TypeBadge type={type} />
    {date && <span className="text-gray-700 text-xs flex-shrink-0 hidden md:block tabular-nums">{new Date(date).toLocaleDateString('vi-VN')}</span>}
    <button onClick={onRemove} className="text-gray-700 hover:text-red-400 transition-colors flex-shrink-0 opacity-0 group-hover:opacity-100 p-1" title="Xoa">
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
      </svg>
    </button>
  </div>
);

// ─── Main ─────────────────────────────────────────────────────────────────────
const BlacklistTab = ({ handleAuthError, refreshTrigger }) => {
  const [scope, setScope] = useState('global');

  // User picker
  const [userQuery, setUserQuery]       = useState('');
  const [userResults, setUserResults]   = useState([]);
  const [userLoading, setUserLoading]   = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [showUserDrop, setShowUserDrop] = useState(false);

  // Global BL
  const [globalItems, setGlobalItems]     = useState([]);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [listFilter, setListFilter]       = useState('all');

  // Personal BL
  const [personalData, setPersonalData]       = useState(null);
  const [personalLoading, setPersonalLoading] = useState(false);

  // Add form
  const [addType, setAddType]                   = useState('movie');
  const [movieInput, setMovieInput]             = useState('');
  const [movieSuggs, setMovieSuggs]             = useState([]);
  const [suggLoading, setSuggLoading]           = useState(false);
  const [movieSelected, setMovieSelected]       = useState(null);
  const [showSugg, setShowSugg]                 = useState(false);
  const [catSelected, setCatSelected]           = useState('');
  const [countrySelected, setCountrySelected]   = useState('');
  const [categories, setCategories]             = useState([]);
  const [countries, setCountries]               = useState([]);

  const fetchGlobal = useCallback(async () => {
    setGlobalLoading(true);
    try { const r = await apiClient.get('/api/admin/blacklist'); setGlobalItems(r.data); }
    catch (e) { handleAuthError(e); }
    setGlobalLoading(false);
  }, [handleAuthError]);

  const fetchPersonal = useCallback(async (userId) => {
    setPersonalLoading(true);
    try { const r = await apiClient.get(`/api/admin/users/${userId}/blacklist`); setPersonalData(r.data); }
    catch (e) { handleAuthError(e); }
    setPersonalLoading(false);
  }, [handleAuthError]);

  useEffect(() => { fetchGlobal(); }, [fetchGlobal, refreshTrigger]);

  useEffect(() => {
    if (categories.length) return;
    Promise.all([
      axios.get('https://ophim1.com/v1/api/the-loai'),
      axios.get('https://ophim1.com/v1/api/quoc-gia'),
    ]).then(([c, co]) => { setCategories(c.data.data.items || []); setCountries(co.data.data.items || []); }).catch(() => {});
  }, [categories.length]);

  // Movie autocomplete
  useEffect(() => {
    if (!movieInput.trim()) { setMovieSuggs([]); setShowSugg(false); return; }
    if (movieSelected && movieSelected.name === movieInput) { setShowSugg(false); return; }
    const t = setTimeout(async () => {
      setSuggLoading(true);
      try { const r = await apiClient.get(`/api/admin/movies/search?keyword=${encodeURIComponent(movieInput.trim())}`); setMovieSuggs(r.data || []); setShowSugg(true); }
      catch { setMovieSuggs([]); }
      setSuggLoading(false);
    }, 400);
    return () => clearTimeout(t);
  }, [movieInput, movieSelected]);

  // User search
  useEffect(() => {
    if (!userQuery.trim()) { setUserResults([]); return; }
    if (selectedUser && selectedUser.username === userQuery) return;
    const t = setTimeout(async () => {
      setUserLoading(true);
      try { const r = await apiClient.get(`/api/admin/users?search=${encodeURIComponent(userQuery.trim())}&limit=8`); setUserResults(r.data.users || []); setShowUserDrop(true); }
      catch { setUserResults([]); }
      setUserLoading(false);
    }, 300);
    return () => clearTimeout(t);
  }, [userQuery, selectedUser]);

  const selectUser = (u) => { setSelectedUser(u); setUserQuery(u.username); setShowUserDrop(false); fetchPersonal(u._id); };

  const handleSubmit = async () => {
    let payload = null;
    if (addType === 'movie') {
      if (!movieSelected) { toast.error('Vui lòng chọn một bộ phim'); return; }
      payload = { type: 'movie', slug: movieSelected.slug, name: movieSelected.name, thumb_url: movieSelected.thumb_url || '' };
    } else if (addType === 'category') {
      const cat = categories.find(c => c.slug === catSelected);
      if (!cat) { toast.error('Vui lòng chọn thể loại'); return; }
      payload = { type: 'category', slug: cat.slug, name: cat.name };
    } else {
      const co = countries.find(c => c.slug === countrySelected);
      if (!co) { toast.error('Vui lòng chọn quốc gia'); return; }
      payload = { type: 'country', slug: co.slug, name: co.name };
    }
    try {
      if (scope === 'global') {
        await apiClient.post('/api/admin/blacklist', payload);
        toast.success(`Đã thêm "${payload.name}" vào danh sách chặn toàn cục`);
        fetchGlobal();
      } else {
        if (!selectedUser) { toast.error('Vui lòng chọn user'); return; }
        await apiClient.post(`/api/admin/users/${selectedUser._id}/blacklist`, payload);
        toast.success(`Đã thêm "${payload.name}" vào BL của ${selectedUser.username}`);
        fetchPersonal(selectedUser._id);
      }
      setMovieSelected(null); setMovieInput(''); setCatSelected(''); setCountrySelected('');
    } catch (e) { handleAuthError(e); toast.error(e.response?.data?.message || 'Lỗi thêm blacklist'); }
  };

  const handleRemoveGlobal = async (item) => {
    if (!window.confirm(`Xóa "${item.name}" khỏi danh sách chặn?`)) return;
    try { await apiClient.delete(`/api/admin/blacklist/${item._id}`); toast.success(`Đã xóa "${item.name}"`); fetchGlobal(); }
    catch (e) { handleAuthError(e); toast.error('Lỗi xóa'); }
  };

  const handleRemovePersonal = async (type, slug, name) => {
    if (!window.confirm(`Xóa "${name}" khỏi BL của ${selectedUser.username}?`)) return;
    try {
      await apiClient.delete(`/api/admin/users/${selectedUser._id}/blacklist`, { data: { type, slug } });
      toast.success(`Đã xóa "${name}"`);
      fetchPersonal(selectedUser._id);
    } catch (e) { handleAuthError(e); toast.error('Lỗi xóa'); }
  };

  const displayedGlobal = listFilter === 'all' ? globalItems : globalItems.filter(i => i.type === listFilter);
  const personalRows = personalData ? [
    ...((personalData.personalBlacklist?.movieSlugs || []).map(s => ({ type: 'movie', slug: s, name: s }))),
    ...((personalData.personalBlacklist?.categorySlugs || []).map(s => ({ type: 'category', slug: s, name: s }))),
    ...((personalData.personalBlacklist?.countrySlugs || []).map(s => ({ type: 'country', slug: s, name: s }))),
  ] : [];
  const displayedPersonal = listFilter === 'all' ? personalRows : personalRows.filter(r => r.type === listFilter);
  const stats = [{ label: 'Phim', key: 'movie' }, { label: 'Thể loại', key: 'category' }, { label: 'Quốc gia', key: 'country' }];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Kiểm duyệt</h2>
          <p className="text-gray-500 text-sm mt-1">Quản lý nội dung bị ẩn trên website</p>
        </div>
        <div className="flex items-center bg-[#1a1a1a] border border-gray-800 rounded-xl p-1 gap-0.5">
          {[{ key: 'global', label: 'Toàn cục' }, { key: 'user', label: 'Theo user' }].map(s => (
            <button key={s.key} onClick={() => { setScope(s.key); setListFilter('all'); }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${scope === s.key ? 'bg-white text-black shadow-sm' : 'text-gray-500 hover:text-white'}`}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_1.6fr] gap-5">
        {/* Add Form */}
        <div className="bg-[#111] border border-gray-800/70 rounded-2xl overflow-hidden self-start">
          <div className="px-5 py-4 border-b border-gray-800/60 flex items-center gap-2.5">
            <svg className="w-4 h-4 text-[#E50914]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4"/></svg>
            <span className="text-sm font-semibold text-white">Thêm vào danh sách chặn</span>
          </div>
          <div className="p-5 space-y-5">

            {/* User picker */}
            {scope === 'user' && (
              <div>
                <label className="block text-gray-500 text-[11px] uppercase tracking-widest mb-2 font-medium">Chọn user</label>
                <div className="relative">
                  <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-600 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                  <input type="text" placeholder="Tìm user theo tên..." value={userQuery}
                    onChange={e => { setUserQuery(e.target.value); setSelectedUser(null); }}
                    onFocus={() => userResults.length && setShowUserDrop(true)}
                    onBlur={() => setTimeout(() => setShowUserDrop(false), 180)}
                    className="w-full bg-[#1a1a1a] border border-gray-700/80 text-white pl-10 pr-4 py-3 rounded-xl text-sm outline-none focus:border-gray-500 transition placeholder-gray-600"/>
                  {userLoading && <div className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-gray-500 border-t-white rounded-full animate-spin"/>}
                  {showUserDrop && userResults.length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-1.5 bg-[#1a1a1a] border border-gray-700/80 rounded-xl shadow-2xl z-50 max-h-[240px] overflow-y-auto">
                      {userResults.map(u => (
                        <div key={u._id} onMouseDown={() => selectUser(u)} className="flex items-center gap-3 px-4 py-2.5 cursor-pointer hover:bg-[#222] border-b border-gray-800/40 last:border-0">
                          <img src={u.avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover bg-gray-800 flex-shrink-0" onError={e => e.target.style.opacity='0'}/>
                          <div className="flex-1 min-w-0">
                            <p className="text-white text-sm font-medium">{u.username}</p>
                            {u.displayName !== u.username && <p className="text-gray-500 text-xs">{u.displayName}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {selectedUser && (
                  <div className="mt-2 flex items-center gap-2 text-xs text-gray-400 bg-[#1a1a1a] border border-gray-800/60 rounded-lg px-3 py-2">
                    <img src={selectedUser.avatarUrl} alt="" className="w-5 h-5 rounded-full"/>
                    <span>Đang thao tác với <strong className="text-white">{selectedUser.username}</strong></span>
                  </div>
                )}
              </div>
            )}

            {/* Type selector */}
            <div>
              <label className="block text-gray-500 text-[11px] uppercase tracking-widest mb-2 font-medium">Loại nội dung</label>
              <div className="flex gap-1.5">
                {[{ key: 'movie', label: 'Phim' }, { key: 'category', label: 'Thể loại' }, { key: 'country', label: 'Quốc gia' }].map(t => (
                  <button key={t.key} onClick={() => { setAddType(t.key); setMovieSelected(null); setMovieInput(''); }}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all border ${addType === t.key ? 'bg-white text-black border-white' : 'bg-transparent text-gray-500 border-gray-800 hover:text-white hover:border-gray-600'}`}>
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Movie search */}
            {addType === 'movie' && (
              <div>
                <label className="block text-gray-500 text-[11px] uppercase tracking-widest mb-2 font-medium">Tìm kiếm phim</label>
                <div className="relative">
                  <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-600 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                  <input type="text" placeholder="Nhập tên phim..." value={movieInput}
                    onChange={e => { setMovieInput(e.target.value); setMovieSelected(null); }}
                    onFocus={() => movieSuggs.length && setShowSugg(true)}
                    onBlur={() => setTimeout(() => setShowSugg(false), 180)}
                    className="w-full bg-[#1a1a1a] border border-gray-700/80 text-white pl-10 pr-4 py-3 rounded-xl text-sm outline-none focus:border-gray-500 transition placeholder-gray-600"/>
                  {suggLoading && <div className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-gray-500 border-t-white rounded-full animate-spin"/>}
                  {showSugg && movieSuggs.length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-1.5 bg-[#1a1a1a] border border-gray-700/80 rounded-xl shadow-2xl z-50 max-h-[280px] overflow-y-auto">
                      {movieSuggs.map(m => (
                        <div key={m._id} onMouseDown={() => { setMovieSelected(m); setMovieInput(m.name); setShowSugg(false); }} className="flex items-center gap-3 px-4 py-2.5 cursor-pointer hover:bg-[#222] border-b border-gray-800/40 last:border-0">
                          <div className="w-8 h-11 rounded overflow-hidden bg-[#2a2a2a] flex-shrink-0"><img src={`https://img.ophim.live/uploads/movies/${m.thumb_url}`} alt="" className="w-full h-full object-cover" onError={e => e.target.style.opacity='0'}/></div>
                          <div className="flex-1 min-w-0"><p className="text-white text-sm font-medium line-clamp-1">{m.name}</p><p className="text-gray-500 text-xs">{m.origin_name} - {m.year}</p></div>
                          <span className="text-gray-600 text-[10px] font-mono hidden sm:block">{m.slug}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {movieSelected && (
                  <div className="mt-2 flex items-center gap-2.5 bg-[#1a1a1a] border border-gray-800/60 rounded-lg px-3 py-2.5">
                    <div className="w-7 h-10 rounded overflow-hidden bg-[#2a2a2a] flex-shrink-0"><img src={`https://img.ophim.live/uploads/movies/${movieSelected.thumb_url}`} alt="" className="w-full h-full object-cover" onError={e => e.target.style.opacity='0'}/></div>
                    <div className="flex-1 min-w-0"><p className="text-white text-xs font-medium line-clamp-1">{movieSelected.name}</p><p className="text-gray-600 text-[10px] font-mono">{movieSelected.slug}</p></div>
                    <svg className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"/></svg>
                  </div>
                )}
              </div>
            )}

            {/* Category */}
            {addType === 'category' && (
              <div>
                <label className="block text-gray-500 text-[11px] uppercase tracking-widest mb-2 font-medium">Thể loại</label>
                <div className="relative">
                  <select value={catSelected} onChange={e => setCatSelected(e.target.value)} className="w-full bg-[#1a1a1a] border border-gray-700/80 text-white px-4 py-3 rounded-xl text-sm outline-none focus:border-gray-500 transition appearance-none pr-9">
                    <option value="">— Chọn thể loại —</option>
                    {categories.map(c => <option key={c._id} value={c.slug}>{c.name}</option>)}
                  </select>
                  <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-600 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/></svg>
                </div>
              </div>
            )}

            {/* Country */}
            {addType === 'country' && (
              <div>
                <label className="block text-gray-500 text-[11px] uppercase tracking-widest mb-2 font-medium">Quốc gia</label>
                <div className="relative">
                  <select value={countrySelected} onChange={e => setCountrySelected(e.target.value)} className="w-full bg-[#1a1a1a] border border-gray-700/80 text-white px-4 py-3 rounded-xl text-sm outline-none focus:border-gray-500 transition appearance-none pr-9">
                    <option value="">— Chọn quốc gia —</option>
                    {countries.map(c => <option key={c._id} value={c.slug}>{c.name}</option>)}
                  </select>
                  <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-600 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/></svg>
                </div>
              </div>
            )}

            <button onClick={handleSubmit} className="w-full flex items-center justify-center gap-2 bg-[#E50914] hover:bg-[#c11119] active:scale-[.98] text-white text-sm font-semibold py-2.5 rounded-xl transition-all">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4"/></svg>
              Thêm vào danh sách chặn
            </button>
          </div>
        </div>

        {/* List Panel */}
        <div className="bg-[#111] border border-gray-800/70 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-800/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
              <span className="text-sm font-semibold text-white">
                {scope === 'global' ? `Chặn toàn cục (${globalItems.length})` : selectedUser ? `Chặn của ${selectedUser.username} (${personalRows.length})` : 'Chọn user để xem'}
              </span>
            </div>
            <div className="flex gap-0.5">
              {[{ key: 'all', label: 'Tất cả' }, { key: 'movie', label: 'Phim' }, { key: 'category', label: 'Thể loại' }, { key: 'country', label: 'Quốc gia' }].map(f => (
                <button key={f.key} onClick={() => setListFilter(f.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${listFilter === f.key ? 'bg-[#222] text-white' : 'text-gray-600 hover:text-gray-300'}`}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Stat counters */}
          {scope === 'global' && (
            <div className="grid grid-cols-3 border-b border-gray-800/50">
              {stats.map(s => (
                <div key={s.key} className="py-3 flex flex-col items-center border-r border-gray-800/50 last:border-0">
                  <span className="text-lg font-bold text-white tabular-nums">{globalItems.filter(i => i.type === s.key).length}</span>
                  <span className="text-gray-600 text-[11px]">{s.label}</span>
                </div>
              ))}
            </div>
          )}

          {scope === 'user' && selectedUser && personalData && (
            <div className="grid grid-cols-3 border-b border-gray-800/50">
              {stats.map(s => {
                const fieldMap = { movie: 'movieSlugs', category: 'categorySlugs', country: 'countrySlugs' };
                const count = (personalData.personalBlacklist?.[fieldMap[s.key]] || []).length;
                return (
                  <div key={s.key} className="py-3 flex flex-col items-center border-r border-gray-800/50 last:border-0">
                    <span className="text-lg font-bold text-white tabular-nums">{count}</span>
                    <span className="text-gray-600 text-[11px]">{s.label}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* List rows */}
          {scope === 'global' && (globalLoading ? <LoadingSkeleton /> : displayedGlobal.length === 0 ? <EmptyState /> : (
            <div className="divide-y divide-gray-800/40">
              {displayedGlobal.map(item => <BLRow key={item._id} name={item.name} slug={item.slug} type={item.type} thumb={item.thumb_url} date={item.createdAt} onRemove={() => handleRemoveGlobal(item)}/>)}
            </div>
          ))}

          {scope === 'user' && !selectedUser && (
            <div className="py-20 flex flex-col items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#1a1a1a] border border-gray-800 flex items-center justify-center">
                <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
              </div>
              <p className="text-gray-500 text-sm">Chọn một user để xem danh sách chặn cá nhân</p>
            </div>
          )}

          {scope === 'user' && selectedUser && (personalLoading ? <LoadingSkeleton /> : displayedPersonal.length === 0 ? <EmptyState /> : (
            <div className="divide-y divide-gray-800/40">
              {displayedPersonal.map((row, i) => <BLRow key={`${row.type}-${row.slug}-${i}`} name={row.name} slug={row.slug} type={row.type} onRemove={() => handleRemovePersonal(row.type, row.slug, row.name)}/>)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default BlacklistTab;
