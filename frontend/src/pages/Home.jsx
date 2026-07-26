import React, { useEffect, useState, useContext, useMemo, useCallback } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import apiClient from '../utils/apiClient';
import { AuthContext } from '../context/AuthContext';
import MovieCarousel from '../components/MovieCarousel';
import SidebarLeaderboard from '../components/SidebarLeaderboard';
import SEO from '../components/SEO';
import toast from 'react-hot-toast';
// import AIChatWidget from '../components/AIChatWidget'; // Tạm ẩn chờ nạp tiền API

// Helpers cho cache blacklist localStorage (TTL 5 phút)
const BL_CACHE_KEY = 'sook_blacklist_cache';
const BL_CACHE_TTL = 5 * 60 * 1000;
const loadBlacklistCache = () => {
  try {
    const raw = localStorage.getItem(BL_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() > parsed.expiry) { localStorage.removeItem(BL_CACHE_KEY); return null; }
    return parsed.data;
  } catch { return null; }
};
const saveBlacklistCache = (data) => {
  try { localStorage.setItem(BL_CACHE_KEY, JSON.stringify({ data, expiry: Date.now() + BL_CACHE_TTL })); } catch { }
};

const Home = () => {
  const { user, logout, removeFavorite, toggleFavorite } = useContext(AuthContext);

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
  const [movies, setMovies] = useState([]); // for grid view
  const [homeData, setHomeData] = useState({ trending: [], movies: [], series: [], anime: [], upcoming: [], tvshows: [], theater: [] });
  const [watchHistory, setWatchHistory] = useState([]);

  const [categories, setCategories] = useState([]);
  const [countries, setCountries] = useState([]);

  // Blacklist state — fetch once on mount, cache localStorage 5 phút
  const [blacklist, setBlacklist] = useState(() => loadBlacklistCache() || { movieSlugs: [], categorySlugs: [], countrySlugs: [] });

  const [loading, setLoading] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const filterType = searchParams.get('type') || 'home';
  const filterSlug = searchParams.get('slug') || 'home';
  const filterName = searchParams.get('name') || 'Trang Chủ';
  const currentFilter = { type: filterType, slug: filterSlug, name: filterName };

  const currentPage = parseInt(searchParams.get('page') || '1', 10);
  const [totalPages, setTotalPages] = useState(1);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const navigate = useNavigate();

  // Fetch blacklist (với localStorage cache 5 phút)
  // Nếu user đã login, truyền userId để server merge Personal BL vào Global BL
  useEffect(() => {
    const headers = user?.id ? { 'x-user-id': user.id } : {};
    apiClient.get('/api/admin/blacklist/public', { headers })
      .then(res => { setBlacklist(res.data); saveBlacklistCache(res.data); })
      .catch(() => {
        const cached = loadBlacklistCache();
        if (cached) setBlacklist(cached);
      });
  }, [user?.id]);

  // Helper để kiểm tra 1 phim có bị chặn (theo phim/thể loại/quốc gia)
  const isMovieAllowed = useCallback((m) => {
    if (blacklist.movieSlugs.includes(m.slug)) return false;
    if (m.category && m.category.some(c => blacklist.categorySlugs.includes(c.slug))) return false;
    if (m.country && m.country.some(c => blacklist.countrySlugs.includes(c.slug))) return false;
    return true;
  }, [blacklist]);

  // Derived filtered data (tính lại khi blacklist hoặc data thay đổi)
  const filteredHomeData = useMemo(() => ({
    trending: homeData.trending.filter(isMovieAllowed),
    movies: homeData.movies.filter(isMovieAllowed),
    series: homeData.series.filter(isMovieAllowed),
    anime: homeData.anime.filter(isMovieAllowed),
    upcoming: homeData.upcoming.filter(isMovieAllowed),
    tvshows: homeData.tvshows.filter(isMovieAllowed),
    theater: homeData.theater.filter(isMovieAllowed),
  }), [homeData, isMovieAllowed]);

  const filteredMovies = useMemo(() => movies.filter(isMovieAllowed), [movies, isMovieAllowed]);
  const filteredCategories = useMemo(() => categories.filter(c => !blacklist.categorySlugs.includes(c.slug)), [categories, blacklist.categorySlugs]);
  const filteredCountries = useMemo(() => countries.filter(c => !blacklist.countrySlugs.includes(c.slug)), [countries, blacklist.countrySlugs]);

  // Scroll listener for Navbar
  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Fetch watch history
  useEffect(() => {
    try {
      if (!user) {
        setWatchHistory([]);
        return;
      }
      
      let localHistory = [];
      const historyStr = localStorage.getItem(`watchHistory_${user.username}`);
      if (historyStr) {
        localHistory = JSON.parse(historyStr);
      }
      
      if (user.watchHistory && user.watchHistory.length > 0) {
        // Merge db and local, preferring newer timestamps
        const dbHistory = user.watchHistory;
        const merged = [...dbHistory];
        
        localHistory.forEach(localItem => {
          const dbItemIndex = merged.findIndex(h => h.slug === localItem.slug);
          if (dbItemIndex !== -1) {
             const dbItem = merged[dbItemIndex];
             if (localItem.updatedAt > new Date(dbItem.updatedAt).getTime()) {
               merged[dbItemIndex] = localItem;
             }
          } else {
             merged.push(localItem);
          }
        });
        
        merged.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
        setWatchHistory(merged.slice(0, 20));
      } else {
        setWatchHistory(localHistory);
      }
    } catch (e) {
      console.error('Error loading history', e);
    }
  }, [filterType, filterSlug, user]);

  const handleRemoveHistory = async (slug) => {
    if (!user) return;
    try {
      // 1. Cập nhật state UI ngay lập tức
      setWatchHistory(prev => prev.filter(movie => movie.slug !== slug));

      // 2. Xoá ở localStorage
      const historyStr = localStorage.getItem(`watchHistory_${user.username}`);
      if (historyStr) {
        let history = JSON.parse(historyStr);
        history = history.filter(movie => movie.slug !== slug);
        localStorage.setItem(`watchHistory_${user.username}`, JSON.stringify(history));
      }

      // 3. Xoá ở Backend
      await apiClient.delete(`/api/auth/history/${slug}`);
    } catch (e) {
      console.error('Error removing history', e);
    }
  };

  const handleRemoveFavorite = async (slug) => {
    if (!user) return;
    try {
      await removeFavorite(slug);
    } catch (e) {
      console.error('Error removing favorite', e);
    }
  };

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
  }, []);

  // Fetch movies based on filter
  useEffect(() => {
    const fetchMovies = async () => {
      setLoading(true);
      try {
        if (currentFilter.type === 'home') {
          // Fetch Netflix-style home rows
          const [trendingRes, moviesRes, seriesRes, animeRes, upcomingRes, tvRes, theaterRes] = await Promise.all([
            axios.get('https://ophim1.com/v1/api/danh-sach/phim-moi-cap-nhat?sortField=view&sortType=desc'),
            axios.get('https://ophim1.com/v1/api/danh-sach/phim-le?sortField=modified.time&sortType=desc'),
            axios.get('https://ophim1.com/v1/api/danh-sach/phim-bo?sortField=view&sortType=desc'),
            axios.get('https://ophim1.com/v1/api/danh-sach/hoat-hinh?sortField=view&sortType=desc'),
            axios.get('https://ophim1.com/v1/api/danh-sach/phim-sap-chieu'),
            axios.get('https://ophim1.com/v1/api/danh-sach/tv-shows'),
            axios.get('https://ophim1.com/v1/api/danh-sach/phim-chieu-rap')
          ]);
          setHomeData({
            trending: trendingRes.data.data.items || [],
            movies: moviesRes.data.data.items || [],
            series: seriesRes.data.data.items || [],
            anime: animeRes.data.data.items || [],
            upcoming: upcomingRes.data.data.items || [],
            tvshows: tvRes.data.data.items || [],
            theater: theaterRes.data.data.items || []
          });
        } else {
          // Fetch Grid View data
          let endpoint = '';
          if (currentFilter.type === 'danh-sach') {
            endpoint = `https://ophim1.com/v1/api/danh-sach/${currentFilter.slug}?page=${currentPage}`;
          } else if (currentFilter.type === 'tim-kiem') {
            endpoint = `https://ophim1.com/v1/api/tim-kiem?keyword=${currentFilter.slug}&page=${currentPage}`;
          } else if (currentFilter.type === 'the-loai') {
            endpoint = `https://ophim1.com/v1/api/the-loai/${currentFilter.slug}?page=${currentPage}`;
          } else if (currentFilter.type === 'quoc-gia') {
            endpoint = `https://ophim1.com/v1/api/quoc-gia/${currentFilter.slug}?page=${currentPage}`;
          }

          const res = await axios.get(endpoint);
          setMovies(res.data.data.items || []);

          const pagination = res.data.data.params?.pagination;
          if (pagination) {
            setTotalPages(Math.ceil(pagination.totalItems / pagination.totalItemsPerPage) || 1);
          } else {
            setTotalPages(1);
          }
        }
      } catch (error) {
        console.error("Lỗi fetch phim:", error);
      }
      setLoading(false);
    };
    fetchMovies();
  }, [filterType, filterSlug, filterName, currentPage]);

  // Debounce for Auto-Suggest
  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (searchInput.trim().length > 0) {
        setIsSuggesting(true);
        try {
          const res = await axios.get(`https://ophim1.com/v1/api/tim-kiem?keyword=${searchInput.trim()}&limit=8`);
          // Lọc suggest theo blacklist
          const filtered = (res.data.data.items || []).filter(isMovieAllowed);
          setSuggestions(filtered.slice(0, 5));
          setShowSuggestions(true);
        } catch (error) {
          console.error("Lỗi fetch suggest:", error);
        }
        setIsSuggesting(false);
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [searchInput]);

  // Sync SearchInput with URL if on search page
  useEffect(() => {
    if (filterType === 'tim-kiem') {
      setSearchInput(filterSlug);
    } else {
      setSearchInput('');
    }
  }, [filterType, filterSlug]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    setSearchParams({ type: 'tim-kiem', slug: searchInput.trim(), name: `Kết quả cho "${searchInput}"`, page: '1' });
    setShowSuggestions(false);
  };

  const handleFilterChange = (e) => {
    const value = e.target.value;
    if (!value) return;
    const [type, slug, name] = value.split('|');
    setSearchParams({ type, slug, name, page: '1' });
    setSearchInput('');
  };

  const createRoom = (source) => {
    navigate(`/movie/${source}`);
  };

  // For Hero Section, use the first trending movie if home, otherwise first grid movie
  // Lấy từ filtered list để không vô tình feature phim bị chặn
  const featuredMovie = currentFilter.type === 'home'
    ? (filteredHomeData.trending.length > 0 ? filteredHomeData.trending[0] : null)
    : (filteredMovies.length > 0 ? filteredMovies[0] : null);

  return (
    <div className="min-h-screen bg-[#141414] text-white font-sans pb-12 overflow-x-hidden">
      <SEO />

      {/* Netflix-style Navbar */}
      <nav className={`fixed top-0 w-full z-50 transition-all duration-300 px-4 md:px-6 py-4 flex flex-wrap items-center justify-between ${isScrolled || isMobileMenuOpen ? 'bg-[#141414] shadow-lg' : 'bg-gradient-to-b from-black/80 to-transparent'}`}>
        <div className="flex items-center justify-between w-full md:w-auto">
          <h1 className="text-3xl font-black text-[#E50914] tracking-wider cursor-pointer" onClick={() => { setSearchParams({ type: 'home', slug: 'home', name: 'Trang Chủ', page: '1' }); }}>SOOK</h1>

          {/* Hamburger Icon for Mobile */}
          <button
            className="md:hidden text-white focus:outline-none"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={isMobileMenuOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
            </svg>
          </button>
        </div>

        <div className={`w-full md:w-auto md:flex flex-col md:flex-row items-center gap-4 mt-4 md:mt-0 transition-all duration-300 ${isMobileMenuOpen ? 'flex' : 'hidden'}`}>
          <select
            className="w-full md:w-auto bg-black/50 text-white text-sm pl-3 pr-8 py-2 border border-gray-600 rounded cursor-pointer hover:bg-black/70 focus:outline-none focus:border-white transition appearance-none bg-no-repeat bg-[length:18px] bg-[position:right_0.75rem_center]"
            style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='white'%3E%3Cpath fill-rule='evenodd' d='M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z'/%3E%3C/svg%3E")` }}
            onChange={handleFilterChange}
            value={`${currentFilter.type}|${currentFilter.slug}|${currentFilter.name}`}
          >
            <option value="home|home|Trang Chủ">Trang Chủ</option>
            <option value="danh-sach|phim-moi-cap-nhat|Mới Cập Nhật">Mới Cập Nhật</option>
            <option value="danh-sach|phim-chieu-rap|Phim Chiếu Rạp">Phim Chiếu Rạp</option>
            <option value="danh-sach|phim-vietsub|Phim Vietsub">Phim Vietsub</option>
            <option value="danh-sach|phim-thuyet-minh|Phim Thuyết Minh">Phim Thuyết Minh</option>
            <option value="danh-sach|phim-long-tieng|Phim Lồng Tiếng">Phim Lồng Tiếng</option>
            <optgroup label="Thể Loại">
              {filteredCategories.map(c => <option key={c._id} value={`the-loai|${c.slug}|${c.name}`}>{c.name}</option>)}
            </optgroup>
            <optgroup label="Quốc Gia">
              {filteredCountries.map(c => <option key={c._id} value={`quoc-gia|${c.slug}|${c.name}`}>{c.name}</option>)}
            </optgroup>
          </select>

          <Link to="/filter" className="w-full md:w-auto bg-[#333] hover:bg-[#444] text-white px-3 py-2 rounded text-sm transition border border-gray-600 flex items-center justify-center gap-2 whitespace-nowrap">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" /></svg>
            Lọc Nâng Cao
          </Link>

          <div className="relative w-full md:w-auto">
            <form onSubmit={handleSearch} className="flex bg-black/50 border border-gray-600 rounded overflow-hidden hover:border-white transition focus-within:border-white">
              <input
                type="text"
                placeholder="Tìm kiếm phim..."
                className="flex-1 bg-transparent px-3 py-2 text-sm text-white focus:outline-none w-full md:w-48 placeholder-gray-400"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onFocus={() => { if (suggestions.length > 0) setShowSuggestions(true); }}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              />
              <button type="submit" className="px-3 text-gray-400 hover:text-white transition-colors duration-200">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </button>
            </form>

            {/* Auto-suggest Dropdown */}
            {showSuggestions && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-[#181818] border border-gray-700 rounded-md shadow-2xl overflow-hidden z-50 max-h-80 overflow-y-auto">
                {isSuggesting ? (
                  <div className="p-4 text-center text-gray-400 text-sm">Đang tìm...</div>
                ) : suggestions.length > 0 ? (
                  suggestions.map(movie => (
                    <div
                      key={movie._id}
                      onClick={() => createRoom(movie.slug, 'ophim')}
                      className="flex items-center gap-3 p-3 hover:bg-gray-800 cursor-pointer border-b border-gray-700 last:border-0 transition-colors"
                    >
                      <img
                        src={`https://img.ophim.live/uploads/movies/${movie.thumb_url}`}
                        alt={movie.name}
                        className="w-10 h-14 object-cover rounded shadow-md"
                        onError={(e) => { e.target.src = 'https://via.placeholder.com/40x56?text=No+Image' }}
                      />
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-white line-clamp-1">{movie.name}</span>
                        <span className="text-xs text-gray-400">{movie.origin_name || ''} ({movie.year || 'N/A'})</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-4 text-center text-gray-400 text-sm">Không tìm thấy phim</div>
                )}
              </div>
            )}
          </div>

          <Link to="/lobby" className="w-full md:w-auto text-center hover:text-white text-gray-300 px-3 py-2 rounded text-sm transition whitespace-nowrap font-semibold flex items-center justify-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            Sảnh Chờ
          </Link>

          {user ? (
            <div className="w-full md:w-auto flex items-center justify-center md:justify-start gap-3 md:ml-2 md:border-l md:border-gray-600 md:pl-4 pt-2 md:pt-0 border-t border-gray-600 md:border-t-0 mt-2 md:mt-0">
              <Link to="/profile" className="flex items-center gap-2 hover:opacity-80 transition cursor-pointer">
                <img src={user.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username}`} alt="avatar" className="w-8 h-8 rounded bg-gray-800 border border-gray-600 flex-shrink-0" />
                <span className="text-white font-bold text-sm flex items-center gap-1">
                  <span>Chào,</span>
                  <span className="truncate max-w-[100px] sm:max-w-[150px]">{user.displayName || user.username}</span>
                </span>
              </Link>
              <button onClick={logout} className="bg-gray-800 hover:bg-gray-700 text-white px-8 md:px-4 py-1.5 rounded-full text-xs transition whitespace-nowrap">Đăng xuất</button>
            </div>
          ) : (
            <Link to="/login" className="bg-[#E50914] hover:bg-red-700 text-white font-bold px-14 md:px-5 py-1.5 rounded-full text-sm transition whitespace-nowrap mt-2 md:mt-0 md:ml-2 text-center">Đăng nhập</Link>
          )}
        </div>
      </nav>

      {/* Hero Section (Featured Movie) */}
      {!loading && featuredMovie && currentPage === 1 && (
        <div className="relative w-full h-[70vh] md:h-[85vh] mb-12">
          <div className="absolute inset-0">
            <img
              src={`https://img.ophim.live/uploads/movies/${featuredMovie.poster_url || featuredMovie.thumb_url}`}
              alt={featuredMovie.name}
              className="w-full h-full object-cover opacity-60"
              onError={(e) => { e.target.src = `https://img.ophim.live/uploads/movies/${featuredMovie.thumb_url}` }}
            />
            {/* Vingette and bottom gradient */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/40 to-transparent"></div>
            <div className="absolute inset-0 bg-gradient-to-r from-[#141414] via-[#141414]/50 to-transparent"></div>
          </div>

          <div className="absolute bottom-12 md:bottom-1/4 left-0 right-0 px-4 md:px-0 md:left-16 md:right-auto max-w-2xl z-10 text-center md:text-left">
            <h2 className="text-4xl md:text-6xl font-black mb-2 md:mb-4 leading-tight shadow-black drop-shadow-2xl">{featuredMovie.name}</h2>
            <p className="text-gray-300 mb-4 md:mb-6 text-sm md:text-lg line-clamp-3 mx-auto md:mx-0 max-w-lg md:max-w-none">
              Cùng rủ bạn bè hoặc nửa kia của bạn vào phòng để thưởng thức siêu phẩm này ngay lập tức. Tính năng đồng bộ thời gian thực siêu mượt mà!
            </p>
            <div className="flex flex-col sm:flex-row items-center sm:items-start justify-center md:justify-start gap-3 w-full">
              <button
                onClick={() => navigate(`/watch/${featuredMovie.slug}`)}
                className="w-[85%] max-w-[320px] sm:w-auto bg-white text-black px-4 sm:px-6 md:px-8 py-2 md:py-2.5 rounded-full font-bold text-base md:text-lg hover:bg-white/80 transition"
              >
                <div className="flex items-center justify-center relative w-full sm:w-auto gap-2">
                  <svg className="w-6 h-6 absolute left-2 sm:static" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                  <span>Phát</span>
                </div>
              </button>
              <button
                onClick={() => navigate(`/movie/${featuredMovie.slug}`)}
                className="w-[85%] max-w-[320px] sm:w-auto bg-[#6d6d6eb3] hover:bg-[#6d6d6e] text-white px-4 sm:px-6 md:px-8 py-2 md:py-2.5 rounded-full font-bold text-base md:text-lg transition"
              >
                <div className="flex items-center justify-center relative w-full sm:w-auto gap-2">
                  <svg className="w-6 h-6 absolute left-2 sm:static" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                  <span>Thông tin khác</span>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}


      {loading ? (
        <div className="max-w-[1400px] mx-auto px-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 mb-12">
          {Array.from({ length: 18 }).map((_, i) => (
            <div key={i} className="rounded-md overflow-hidden">
              <div className="aspect-[2/3] w-full skeleton-shimmer rounded-md"></div>
            </div>
          ))}
        </div>
      ) : currentFilter.type === 'home' ? (
        <div className="max-w-[1600px] mx-auto overflow-hidden flex flex-col lg:flex-row gap-6 px-4 lg:px-6">
          <div className="flex-1 min-w-0">
            {watchHistory.length > 0 && (
              <MovieCarousel title="Tiếp Tục Xem" movies={watchHistory} isContinueWatching={true} onRemoveItem={handleRemoveHistory} />
            )}
            {user?.favorites?.length > 0 && (
              <MovieCarousel title="Danh Sách Của Tôi" movies={user.favorites} onRemoveItem={handleRemoveFavorite} />
            )}
            <MovieCarousel title="Top Thịnh Hành" movies={filteredHomeData.trending} />
            <MovieCarousel title="Phim Chiếu Rạp" movies={filteredHomeData.theater} />
            <MovieCarousel title="Phim Sắp Chiếu (Trailer)" movies={filteredHomeData.upcoming} />
            <MovieCarousel title="Phim Bộ Đang Hot" movies={filteredHomeData.series} />
            <MovieCarousel title="TV Shows & Truyền Hình" movies={filteredHomeData.tvshows} />
            <MovieCarousel title="Phim Lẻ Mới Nhất" movies={filteredHomeData.movies} />
            <MovieCarousel title="Hoạt Hình & Anime" movies={filteredHomeData.anime} />
          </div>
          
          {/* Sidebar Leaderboard */}
          <div className="w-full lg:w-[320px] xl:w-[350px] flex-shrink-0 mt-8 lg:mt-4 mb-12">
             <SidebarLeaderboard />
          </div>
        </div>
      ) : (
        /* Grid View for Search/Filters */
        <div className="max-w-[1400px] mx-auto px-6">
          <h3 className="text-xl md:text-2xl font-bold mb-6 text-gray-100">{currentFilter.name}</h3>

          {filteredMovies.length === 0 ? (
            <div className="text-center text-gray-500 py-20 text-lg">Không có phim nào phù hợp.</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 mb-12">
              {filteredMovies.map((movie) => {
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
          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-6 mt-8 border-t border-gray-800 pt-8">
              <button
                disabled={currentPage === 1}
                onClick={() => {
                  searchParams.set('page', currentPage - 1);
                  setSearchParams(searchParams);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="text-gray-400 hover:text-white disabled:opacity-30 transition font-bold bg-gray-800/50 px-4 py-2 rounded-full"
              >
                ← Trang trước
              </button>
              <span className="text-sm font-semibold text-gray-500">
                Trang <span className="text-white">{currentPage}</span> trên {totalPages}
              </span>
              <button
                disabled={currentPage === totalPages}
                onClick={() => {
                  searchParams.set('page', currentPage + 1);
                  setSearchParams(searchParams);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="text-gray-400 hover:text-white disabled:opacity-30 transition font-bold bg-gray-800/50 px-4 py-2 rounded-full"
              >
                Trang sau →
              </button>
            </div>
          )}
        </div>
      )}
      {/* <AIChatWidget /> */}
    </div>
  );
};

export default Home;
