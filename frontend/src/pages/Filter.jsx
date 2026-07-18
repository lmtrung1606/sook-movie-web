import React, { useEffect, useState, useContext, useCallback, useMemo } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import apiClient from '../utils/apiClient';
import { AuthContext } from '../context/AuthContext';
import SEO from '../components/SEO';

const BL_CACHE_KEY = 'sook_blacklist_cache';

const loadBlacklistCache = () => {
  try {
    const raw = localStorage.getItem(BL_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() > parsed.expiry) return null;
    return parsed.data;
  } catch { return null; }
};

const Filter = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Filter States
  const [categories, setCategories] = useState([]);
  const [countries, setCountries] = useState([]);
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [totalPages, setTotalPages] = useState(1);
  const [blacklist, setBlacklist] = useState(() => loadBlacklistCache() || { movieSlugs: [], categorySlugs: [], countrySlugs: [] });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Parse current params
  const currentCategory = searchParams.get('category') || '';
  const currentCountry = searchParams.get('country') || '';
  const currentYear = searchParams.get('year') || '';
  const currentSortField = searchParams.get('sortField') || 'modified.time';
  const currentSortType = searchParams.get('sortType') || 'desc';
  const currentPage = parseInt(searchParams.get('page') || '1', 10);
  const currentStatus = searchParams.get('status') || '';

  // Generate years (2010 to current)
  const currentYearDate = new Date().getFullYear();
  const years = Array.from({ length: currentYearDate - 2009 }, (_, i) => currentYearDate - i);

  useEffect(() => {
    const fetchFilters = async () => {
      try {
        const [catRes, countRes] = await Promise.all([
          axios.get('https://ophim1.com/v1/api/the-loai'),
          axios.get('https://ophim1.com/v1/api/quoc-gia')
        ]);
        setCategories(catRes.data.data.items || []);
        setCountries(countRes.data.data.items || []);
      } catch (err) {
        console.error("Lỗi fetch filters:", err);
      }
    };
    fetchFilters();

    const headers = user?.id ? { 'x-user-id': user.id } : {};
    apiClient.get('/api/admin/blacklist/public', { headers })
      .then(res => setBlacklist(res.data))
      .catch(() => {});
  }, [user?.id]);

  const isMovieAllowed = useCallback((m) => {
    if (blacklist.movieSlugs.includes(m.slug)) return false;
    if (m.category && m.category.some(c => blacklist.categorySlugs.includes(c.slug))) return false;
    if (m.country && m.country.some(c => blacklist.countrySlugs.includes(c.slug))) return false;
    return true;
  }, [blacklist]);

  const filteredCategories = useMemo(() => categories.filter(c => !blacklist.categorySlugs.includes(c.slug)), [categories, blacklist.categorySlugs]);
  const filteredCountries = useMemo(() => countries.filter(c => !blacklist.countrySlugs.includes(c.slug)), [countries, blacklist.countrySlugs]);

  useEffect(() => {
    const fetchMovies = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (currentCategory) params.append('category', currentCategory);
        if (currentCountry) params.append('country', currentCountry);
        if (currentYear) params.append('year', currentYear);
        if (currentStatus) params.append('status', currentStatus);
        params.append('sortField', currentSortField);
        params.append('sortType', currentSortType);
        params.append('page', currentPage);

        const res = await axios.get(`https://ophim1.com/v1/api/danh-sach/phim-moi-cap-nhat?${params.toString()}`);
        setMovies(res.data.data.items || []);
        const pagination = res.data.data.params?.pagination;
        setTotalPages(pagination ? Math.ceil(pagination.totalItems / pagination.totalItemsPerPage) : 1);
      } catch (error) {
        console.error("Lỗi fetch phim:", error);
      }
      setLoading(false);
    };
    fetchMovies();
  }, [currentCategory, currentCountry, currentYear, currentSortField, currentSortType, currentPage, currentStatus]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    if (value) {
      searchParams.set(name, value);
    } else {
      searchParams.delete(name);
    }
    searchParams.set('page', '1');
    setSearchParams(searchParams);
  };

  const handleReset = () => {
    setSearchParams({});
  };

  const filteredMovies = useMemo(() => movies.filter(isMovieAllowed), [movies, isMovieAllowed]);

  return (
    <div className="min-h-screen bg-[#141414] text-white font-sans pb-12 overflow-x-hidden">
      <SEO title="Lọc Phim Nâng Cao - SOOK" description="Khám phá và lọc hàng ngàn bộ phim theo sở thích của bạn." />

      {/* Navbar Simple */}
      <nav className="w-full z-50 bg-[#141414] shadow-lg px-4 md:px-6 py-4 flex flex-wrap items-center justify-between border-b border-gray-800">
        <div className="flex items-center justify-between w-full md:w-auto">
          <Link to="/" className="text-3xl font-black text-[#E50914] tracking-wider cursor-pointer hover:opacity-80 transition">SOOK</Link>
          <button className="md:hidden text-white" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={isMobileMenuOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} /></svg>
          </button>
        </div>
        <div className={`w-full md:w-auto md:flex items-center gap-4 mt-4 md:mt-0 ${isMobileMenuOpen ? 'block' : 'hidden'}`}>
          <Link to="/" className="text-gray-300 hover:text-white font-semibold flex items-center gap-2 mb-2 md:mb-0">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg> Trở về Trang Chủ
          </Link>
          {user ? (
            <div className="flex items-center gap-3 border-t md:border-t-0 md:border-l border-gray-700 pt-2 md:pt-0 md:pl-4">
              <Link to="/profile" className="flex items-center gap-2 hover:opacity-80">
                <img src={user.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username}`} alt="avatar" className="w-8 h-8 rounded bg-gray-800" />
                <span className="font-bold text-sm">{user.displayName || user.username}</span>
              </Link>
              <button onClick={logout} className="bg-gray-800 hover:bg-gray-700 px-4 py-1.5 rounded-full text-xs">Đăng xuất</button>
            </div>
          ) : (
             <Link to="/login" className="bg-[#E50914] hover:bg-red-700 px-5 py-1.5 rounded-full text-sm font-bold block text-center mt-2 md:mt-0">Đăng nhập</Link>
          )}
        </div>
      </nav>

      {/* Advanced Filter UI */}
      <div className="max-w-[1400px] mx-auto px-4 md:px-6 mt-8">
        <div className="bg-[#181818] border border-gray-800 rounded-xl p-6 mb-8 shadow-2xl">
          <div className="flex items-center justify-between mb-6 border-b border-gray-700 pb-4 gap-2">
             <h2 className="text-2xl md:text-3xl font-black tracking-tight text-white flex items-center gap-2 whitespace-nowrap min-w-0">
               <svg className="w-6 h-6 text-[#E50914] flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" /></svg>
               <span className="truncate">Lọc phim nâng cao</span>
             </h2>
             <button onClick={handleReset} className="text-sm font-bold text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 px-4 py-2 rounded transition flex-shrink-0">Đặt lại</button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Thể Loại</label>
              <select name="category" value={currentCategory} onChange={handleFilterChange} className="w-full bg-[#333] text-white p-2.5 rounded outline-none focus:ring-1 focus:ring-[#E50914] text-sm">
                <option value="">Tất cả Thể Loại</option>
                {filteredCategories.map(c => <option key={c._id} value={c.slug}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Quốc Gia</label>
              <select name="country" value={currentCountry} onChange={handleFilterChange} className="w-full bg-[#333] text-white p-2.5 rounded outline-none focus:ring-1 focus:ring-[#E50914] text-sm">
                <option value="">Tất cả Quốc Gia</option>
                {filteredCountries.map(c => <option key={c._id} value={c.slug}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Năm Phát Hành</label>
              <select name="year" value={currentYear} onChange={handleFilterChange} className="w-full bg-[#333] text-white p-2.5 rounded outline-none focus:ring-1 focus:ring-[#E50914] text-sm">
                <option value="">Tất cả các Năm</option>
                {years.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Tình Trạng</label>
              <select name="status" value={currentStatus} onChange={handleFilterChange} className="w-full bg-[#333] text-white p-2.5 rounded outline-none focus:ring-1 focus:ring-[#E50914] text-sm">
                <option value="">Tất cả</option>
                <option value="ongoing">Đang tiến hành (Phim bộ)</option>
                <option value="completed">Đã hoàn tất (Trọn bộ)</option>
                <option value="trailer">Sắp chiếu (Trailer)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Sắp xếp theo</label>
              <select name="sortField" value={currentSortField} onChange={handleFilterChange} className="w-full bg-[#333] text-white p-2.5 rounded outline-none focus:ring-1 focus:ring-[#E50914] text-sm">
                <option value="modified.time">Mới cập nhật</option>
                <option value="view">Lượt xem nhiều nhất</option>
                <option value="year">Năm sản xuất (Mới nhất)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Results Grid */}
        <h3 className="text-xl font-bold mb-6 text-gray-300">
          Kết quả lọc <span className="text-white">({filteredMovies.length} phim trang này)</span>
        </h3>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 mb-12">
            {Array.from({ length: 12 }).map((_, i) => <div key={i} className="aspect-[2/3] w-full skeleton-shimmer rounded-md"></div>)}
          </div>
        ) : filteredMovies.length === 0 ? (
          <div className="text-center text-gray-500 py-20 text-lg bg-[#181818] rounded-xl border border-gray-800">
            Không tìm thấy bộ phim nào phù hợp với các tiêu chí lọc.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 mb-12">
            {filteredMovies.map(movie => (
              <div
                key={movie._id}
                className="cursor-pointer group relative rounded-md overflow-hidden transition-all duration-300 transform hover:scale-110 hover:z-20 hover:shadow-2xl hover:shadow-black"
                onClick={() => navigate(`/movie/${movie.slug}`)}
              >
                <div className="aspect-[2/3] w-full bg-gray-800">
                  <img
                    src={`https://img.ophim.live/uploads/movies/${movie.thumb_url}`}
                    alt={movie.name}
                    className="w-full h-full object-cover"
                    onError={(e) => { e.target.src = 'https://via.placeholder.com/200x300?text=No+Image' }}
                  />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3">
                  <span className="font-bold text-sm text-white drop-shadow-md line-clamp-2">{movie.name}</span>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="text-[10px] border border-gray-400 text-gray-300 px-1 rounded">{movie.quality || 'HD'}</span>
                    <span className="text-[10px] text-[#46d369] font-bold">{movie.year || ''}</span>
                    <span className="text-[10px] bg-black/60 px-1 rounded text-gray-300">{movie.episode_current}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div className="flex justify-center items-center gap-6 mt-8 mb-12 border-t border-gray-800 pt-8">
            <button
              disabled={currentPage === 1}
              onClick={() => { searchParams.set('page', currentPage - 1); setSearchParams(searchParams); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              className="text-gray-400 hover:text-white disabled:opacity-30 transition font-bold bg-gray-800/50 px-4 py-2 rounded-full"
            >← Trang trước</button>
            <span className="text-sm font-semibold text-gray-500">Trang <span className="text-white">{currentPage}</span> trên {totalPages}</span>
            <button
              disabled={currentPage === totalPages}
              onClick={() => { searchParams.set('page', currentPage + 1); setSearchParams(searchParams); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              className="text-gray-400 hover:text-white disabled:opacity-30 transition font-bold bg-gray-800/50 px-4 py-2 rounded-full"
            >Trang sau →</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Filter;
