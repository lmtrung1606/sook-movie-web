import React, { useEffect, useState, useContext, useCallback, useMemo } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { getMovieRating } from '../utils/ratingHelper';
import { getMovieImageUrl } from '../utils/imageHelper';
import { getAudioBadgeInfo } from '../utils/audioHelper';
import { loadBlacklistCache, fetchBlacklistWithCache } from '../utils/blacklistHelper';
import { useSeasonalTheme } from '../context/SeasonalThemeContext';
import { SookSeasonalWordmark } from '../components/seasonal/SeasonalIcons';
import SeasonalHeaderGarland from '../components/seasonal/SeasonalHeaderGarland';

const Filter = () => {
  const { user, logout, toggleFavorite } = useContext(AuthContext);
  const { effectiveTheme, themeMeta } = useSeasonalTheme();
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
  const [blacklist, setBlacklist] = useState(() => loadBlacklistCache(user?.id) || { movieSlugs: [], categorySlugs: [], countrySlugs: [] });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Parse current params
  const currentCategory = searchParams.get('category') || '';
  const currentCountry = searchParams.get('country') || '';
  const currentYear = searchParams.get('year') || '';
  const currentSortField = searchParams.get('sortField') || 'modified.time';
  const currentSortType = searchParams.get('sortType') || 'desc';
  const currentPage = parseInt(searchParams.get('page') || '1', 10);
  const currentStatus = searchParams.get('status') || '';
  const currentSortLang = searchParams.get('sort_lang') || '';

  // Generate years (2010 to current)
  const currentYearDate = new Date().getFullYear();
  const years = Array.from({ length: currentYearDate - 2009 }, (_, i) => currentYearDate - i);

  useEffect(() => {
    const fetchFilters = async () => {
      try {
        const [catRes, countRes] = await Promise.all([
          axios.get('https://phimapi.com/v1/api/the-loai'),
          axios.get('https://phimapi.com/v1/api/quoc-gia')
        ]);
        setCategories(catRes.data.data.items || []);
        setCountries(countRes.data.data.items || []);
      } catch (err) {
        console.error("Lỗi fetch filters:", err);
      }
    };
    fetchFilters();

    fetchBlacklistWithCache(user?.id).then(data => setBlacklist(data));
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
        if (currentSortLang) params.append('sort_lang', currentSortLang);
        params.append('sortField', currentSortField);
        params.append('sortType', currentSortType);
        params.append('page', currentPage);

        const res = await axios.get(`https://phimapi.com/v1/api/danh-sach/phim-moi-cap-nhat?${params.toString()}`);
        setMovies(res.data.data.items || []);
        const pagination = res.data.data.params?.pagination;
        setTotalPages(pagination ? Math.ceil(pagination.totalItems / pagination.totalItemsPerPage) : 1);
      } catch (error) {
        console.error("Lỗi fetch phim:", error);
      }
      setLoading(false);
    };
    fetchMovies();
  }, [currentCategory, currentCountry, currentYear, currentSortField, currentSortType, currentPage, currentStatus, currentSortLang]);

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
      {/* Navbar Simple */}
      <nav className="relative w-full z-50 bg-[#141414] shadow-lg px-4 md:px-6 py-4 flex flex-wrap items-center justify-between border-b border-gray-800">
        {effectiveTheme !== 'none' && themeMeta.hairlineClass && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r ${themeMeta.hairlineClass}`}
          />
        )}
        <SeasonalHeaderGarland hidden={isMobileMenuOpen} />
        <div className="flex items-center justify-between w-full md:w-auto">
          <Link to="/" className="font-black text-[#E50914] tracking-wider cursor-pointer hover:opacity-80 transition flex items-center">
            <SookSeasonalWordmark theme={effectiveTheme} />
          </Link>
          <button className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-white" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
            <svg className="w-9 h-9 sm:w-10 sm:h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d={isMobileMenuOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} /></svg>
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
      <div className="max-w-[1400px] mx-auto px-4 md:px-6 mt-6 sm:mt-8 pb-safe">
        <div className="bg-[#181818] border border-gray-800 rounded-xl p-4 sm:p-6 mb-8 shadow-2xl">
          <div className="flex items-center justify-between mb-5 sm:mb-6 border-b border-gray-700 pb-4 gap-2">
             <h2 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight text-white flex items-center gap-2 whitespace-nowrap min-w-0">
               <svg className="w-5 h-5 sm:w-6 sm:h-6 text-[#E50914] flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" /></svg>
               <span className="truncate">Lọc phim nâng cao</span>
             </h2>
             <button onClick={handleReset} className="text-xs sm:text-sm font-bold text-gray-300 hover:text-white bg-gray-800 hover:bg-gray-700 px-3.5 sm:px-4 py-2 rounded transition flex-shrink-0">Đặt lại</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5 sm:gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Ngôn Ngữ / Âm Thanh</label>
              <select name="sort_lang" value={currentSortLang} onChange={handleFilterChange} className="w-full bg-[#333] text-white p-2.5 rounded outline-none focus:ring-1 focus:ring-[#E50914] text-base sm:text-sm">
                <option value="">Tất cả Âm Thanh</option>
                <option value="thuyet-minh">🎙️ Thuyết Minh</option>
                <option value="long-tieng">🔊 Lồng Tiếng</option>
                <option value="vietsub">💬 Phụ Đề (Vietsub)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Thể Loại</label>
              <select name="category" value={currentCategory} onChange={handleFilterChange} className="w-full bg-[#333] text-white p-2.5 rounded outline-none focus:ring-1 focus:ring-[#E50914] text-base sm:text-sm">
                <option value="">Tất cả Thể Loại</option>
                {filteredCategories.map(c => <option key={c._id} value={c.slug}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Quốc Gia</label>
              <select name="country" value={currentCountry} onChange={handleFilterChange} className="w-full bg-[#333] text-white p-2.5 rounded outline-none focus:ring-1 focus:ring-[#E50914] text-base sm:text-sm">
                <option value="">Tất cả Quốc Gia</option>
                {filteredCountries.map(c => <option key={c._id} value={c.slug}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Năm Phát Hành</label>
              <select name="year" value={currentYear} onChange={handleFilterChange} className="w-full bg-[#333] text-white p-2.5 rounded outline-none focus:ring-1 focus:ring-[#E50914] text-base sm:text-sm">
                <option value="">Tất cả các Năm</option>
                {years.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Tình Trạng</label>
              <select name="status" value={currentStatus} onChange={handleFilterChange} className="w-full bg-[#333] text-white p-2.5 rounded outline-none focus:ring-1 focus:ring-[#E50914] text-base sm:text-sm">
                <option value="">Tất cả</option>
                <option value="ongoing">Đang tiến hành (Phim bộ)</option>
                <option value="completed">Đã hoàn tất (Trọn bộ)</option>
                <option value="trailer">Sắp chiếu (Trailer)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Sắp xếp theo</label>
              <select name="sortField" value={currentSortField} onChange={handleFilterChange} className="w-full bg-[#333] text-white p-2.5 rounded outline-none focus:ring-1 focus:ring-[#E50914] text-base sm:text-sm">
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
              const imdbRating = getMovieRating(movie);

              return (
                <div
                  key={movie._id}
                  className="cursor-pointer group flex flex-col relative transition-transform duration-300 hover:scale-105 hover:z-20"
                  onClick={() => navigate(`/movie/${movie.slug}`)}
                >
                  {/* Normal Card View (Image 1) */}
                  <div className="aspect-[2/3] w-full bg-gray-800 relative rounded-xl overflow-hidden shadow-md group-hover:shadow-2xl transition-shadow">
                    <img
                      src={getMovieImageUrl(movie.thumb_url)}
                      alt={movie.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => { e.target.src = 'https://via.placeholder.com/200x300?text=No+Image' }}
                    />
                    {/* Bottom Badge like P.Đề / Vietsub */}
                    {(() => { const badge = getAudioBadgeInfo(movie.lang, movie.quality); return (
                    <div className={`absolute bottom-2 left-1/2 -translate-x-1/2 border text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-md backdrop-blur-sm shadow-md whitespace-nowrap max-w-[92%] truncate ${badge.className}`}>
                      {badge.label}
                    </div>
                    ); })()}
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
