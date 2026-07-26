import React, { useEffect, useState, useContext, useCallback, useMemo } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import apiClient from '../utils/apiClient';
import { AuthContext } from '../context/AuthContext';
import SEO from '../components/SEO';
import toast from 'react-hot-toast';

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
  const { user, logout, toggleFavorite } = useContext(AuthContext);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const handleToggleFavorite = async (e, movie) => {
    e.stopPropagation();
    if (!user) {
      toast.error('Vui lòng đăng nhập để sử dụng tính năng này!');
      return;
    }
    try {
      const isFav = user?.favorites?.some(f => f.slug === movie.slug);
      await toggleFavorite({
        slug: movie.slug,
        name: movie.name,
        thumb_url: movie.thumb_url
      });
      toast.success(isFav ? 'Đã xóa khỏi Danh sách' : 'Đã thêm vào Danh sách của tôi');
    } catch {
      toast.error('Có lỗi xảy ra, vui lòng thử lại!');
    }
  };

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
            {filteredMovies.map(movie => {
              const isFav = user?.favorites?.some(f => f.slug === movie.slug);
              const score = (movie.tmdb?.vote_average && Number(movie.tmdb.vote_average) > 0) 
                ? movie.tmdb.vote_average 
                : (movie.imdb?.vote_average && Number(movie.imdb.vote_average) > 0) 
                  ? movie.imdb.vote_average 
                  : (movie.vote_average || movie.imdbRating || movie.rating);
              const imdbRating = score && !isNaN(score) && Number(score) > 0 ? Number(score).toFixed(1) : null;

              return (
                <div
                  key={movie._id}
                  className="cursor-pointer group flex flex-col relative"
                  onClick={() => navigate(`/movie/${movie.slug}`)}
                >
                  {/* Normal Card View (Image 1) */}
                  <div className="aspect-[2/3] w-full bg-gray-800 relative rounded-xl overflow-hidden shadow-md group-hover:shadow-2xl transition-shadow">
                    <img
                      src={`https://img.ophim.live/uploads/movies/${movie.thumb_url}`}
                      alt={movie.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => { e.target.src = 'https://via.placeholder.com/200x300?text=No+Image' }}
                    />
                    {/* Bottom Badge like P.Đề / Vietsub */}
                    <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-gray-900/85 border border-gray-700 text-gray-200 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-md backdrop-blur-sm shadow-md whitespace-nowrap">
                      {movie.lang || movie.quality || 'P.Đề'}
                    </div>
                  </div>

                  {/* Normal Card Text below poster */}
                  <div className="mt-2.5 flex flex-col px-0.5 min-w-0">
                    <span
                      title={movie.name}
                      className="font-bold text-sm sm:text-base text-white truncate block leading-snug group-hover:text-[#ffcc4d] transition-colors"
                    >
                      {movie.name}
                    </span>
                    <span className="text-xs sm:text-sm text-gray-400 truncate block mt-0.5 font-normal">
                      {movie.origin_name || movie.year || ''}
                    </span>
                  </div>

                  {/* Expanded Hover Preview Card Popup (Image 2) */}
                  <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-[290px] sm:w-[320px] max-w-[90vw] z-50 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-all duration-300 ease-out transform scale-95 group-hover:scale-100 bg-[#191d29] rounded-2xl shadow-2xl border border-gray-700/80 overflow-hidden">
                    {/* Top Backdrop Image */}
                    <div className="aspect-[16/9] w-full relative bg-gray-900 overflow-hidden">
                      <img
                        src={`https://img.ophim.live/uploads/movies/${movie.poster_url || movie.thumb_url}`}
                        alt={movie.name}
                        className="w-full h-full object-cover"
                        onError={(e) => { e.target.src = `https://img.ophim.live/uploads/movies/${movie.thumb_url}` }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#191d29] via-[#191d29]/30 to-transparent"></div>
                      {/* Mute Button Mock */}
                      <div className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-black/60 border border-gray-600 flex items-center justify-center text-gray-300">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                        </svg>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="p-4 sm:p-4.5 flex flex-col gap-2.5 text-left">
                      <div>
                        <h4 className="font-bold text-sm sm:text-base text-white leading-snug line-clamp-1">{movie.name}</h4>
                        <p className="text-xs text-[#ffcc4d] font-semibold mt-0.5 line-clamp-1">{movie.origin_name || ''}</p>
                      </div>

                      {/* 3 Action Buttons Row */}
                      <div className="flex items-center gap-2 mt-1 w-full">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/watch/${movie.slug}`);
                          }}
                          className="flex-1 bg-[#ffcc4d] hover:bg-[#e6b83b] text-black font-bold text-xs sm:text-sm py-2 px-2.5 rounded-lg flex items-center justify-center gap-1.5 shadow transition-transform active:scale-95 cursor-pointer whitespace-nowrap min-w-0"
                        >
                          <svg className="w-4 h-4 fill-black flex-shrink-0" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                          <span>Xem ngay</span>
                        </button>

                        <button
                          onClick={(e) => handleToggleFavorite(e, movie)}
                          className="flex-1 bg-white/10 hover:bg-white/20 border border-gray-600/80 text-white font-semibold text-xs sm:text-sm py-2 px-2.5 rounded-lg flex items-center justify-center gap-1.5 shadow transition-transform active:scale-95 cursor-pointer whitespace-nowrap min-w-0"
                        >
                          <svg className={`w-4 h-4 flex-shrink-0 ${isFav ? 'text-red-500 fill-current' : 'text-gray-300'}`} viewBox="0 0 24 24" fill={isFav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2}>
                            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                          </svg>
                          <span>{isFav ? 'Đã thích' : 'Thích'}</span>
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/movie/${movie.slug}`);
                          }}
                          className="flex-1 bg-white/10 hover:bg-white/20 border border-gray-600/80 text-white font-semibold text-xs sm:text-sm py-2 px-2.5 rounded-lg flex items-center justify-center gap-1.5 shadow transition-transform active:scale-95 cursor-pointer whitespace-nowrap min-w-0"
                        >
                          <svg className="w-4 h-4 text-gray-300 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span>Chi tiết</span>
                        </button>
                      </div>

                      {/* Badges Row */}
                      <div className="flex items-center gap-1.5 text-xs font-bold flex-wrap mt-1">
                        {imdbRating && (
                          <span className="border border-[#ffcc4d] text-[#ffcc4d] px-2 py-0.5 rounded">
                            IMDb {imdbRating}
                          </span>
                        )}
                        <span className="bg-white text-black px-2 py-0.5 rounded font-extrabold">
                          {movie.quality || 'HD'}
                        </span>
                        {movie.year && (
                          <span className="bg-gray-800 text-gray-300 px-2 py-0.5 rounded border border-gray-700">
                            {movie.year}
                          </span>
                        )}
                        {movie.episode_current && (
                          <span className="bg-gray-800 text-gray-300 px-2 py-0.5 rounded border border-gray-700">
                            {movie.episode_current}
                          </span>
                        )}
                      </div>

                      {/* Category Line */}
                      <p className="text-xs text-gray-400 line-clamp-1 mt-0.5">
                        {movie.category && movie.category.length > 0
                          ? movie.category.map(c => c.name).join(' • ')
                          : 'Phim Hấp Dẫn'}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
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
