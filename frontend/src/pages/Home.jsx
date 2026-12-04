import React, { useEffect, useState, useContext, useMemo, useCallback } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import apiClient from '../utils/apiClient';
import { AuthContext } from '../context/AuthContext';
import MovieCarousel from '../components/MovieCarousel';
import SidebarLeaderboard from '../components/SidebarLeaderboard';
import SEO from '../components/SEO';
import toast from 'react-hot-toast';
import { getMovieRating } from '../utils/ratingHelper';
import { getMovieImageUrl } from '../utils/imageHelper';
import { getAudioBadgeInfo } from '../utils/audioHelper';
import { loadBlacklistCache, fetchBlacklistWithCache } from '../utils/blacklistHelper';
// import AIChatWidget from '../components/AIChatWidget'; // Tạm ẩn chờ nạp tiền API

const HOME_SESSION_CACHE_KEY = 'sook_home_data_cache';
const FILTER_META_CACHE_KEY = 'sook_filter_meta_cache';
const SESSION_CACHE_TTL = 3 * 60 * 1000; // 3 phút (REQ-OPT-009)

const loadSessionCache = (key) => {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() > parsed.expiry) {
      sessionStorage.removeItem(key);
      return null;
    }
    return parsed.data;
  } catch { return null; }
};

const saveSessionCache = (key, data) => {
  try {
    sessionStorage.setItem(key, JSON.stringify({ data, expiry: Date.now() + SESSION_CACHE_TTL }));
  } catch { }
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
  const [homeData, setHomeData] = useState({ trending: [], movies: [], series: [], anime: [], upcoming: [], tvshows: [], theater: [], dubbed: [], voiced: [] });
  const [watchHistory, setWatchHistory] = useState([]);

  const [categories, setCategories] = useState([]);
  const [countries, setCountries] = useState([]);

  // Blacklist state — ưu tiên cache localStorage 5 phút theo userId (REQ-OPT-007)
  const [blacklist, setBlacklist] = useState(() => loadBlacklistCache(user?.id) || { movieSlugs: [], categorySlugs: [], countrySlugs: [] });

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

  // Fetch blacklist (tái sử dụng localStorage cache 5 phút theo userId — REQ-OPT-007)
  useEffect(() => {
    fetchBlacklistWithCache(user?.id).then(data => setBlacklist(data));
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
    dubbed: homeData.dubbed.filter(isMovieAllowed),
    voiced: homeData.voiced.filter(isMovieAllowed),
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
    const cachedMeta = loadSessionCache(FILTER_META_CACHE_KEY);
    if (cachedMeta) {
      setCategories(cachedMeta.categories || []);
      setCountries(cachedMeta.countries || []);
      return;
    }

    const fetchFilters = async () => {
      try {
        const [catRes, countRes] = await Promise.all([
          axios.get('https://phimapi.com/v1/api/the-loai'),
          axios.get('https://phimapi.com/v1/api/quoc-gia')
        ]);
        const nextCategories = catRes.data.data.items || [];
        const nextCountries = countRes.data.data.items || [];
        setCategories(nextCategories);
        setCountries(nextCountries);
        saveSessionCache(FILTER_META_CACHE_KEY, { categories: nextCategories, countries: nextCountries });
      } catch (err) {
        console.error("Lỗi fetch filters:", err);
      }
    };
    fetchFilters();
  }, []);

  // Fetch movies based on filter
  useEffect(() => {
    const fetchMovies = async () => {
      if (currentFilter.type === 'home') {
        const cachedHome = loadSessionCache(HOME_SESSION_CACHE_KEY);
        if (cachedHome) {
          setHomeData(cachedHome);
          setLoading(false);
          return;
        }
      }

      setLoading(true);
      try {
        if (currentFilter.type === 'home') {
          // Fetch Netflix-style home rows
          const [trendingRes, moviesRes, seriesRes, animeRes, upcomingRes, tvRes, theaterRes, dubbedRes, voicedRes] = await Promise.all([
            axios.get('https://phimapi.com/v1/api/danh-sach/phim-moi-cap-nhat?sortField=view&sortType=desc'),
            axios.get('https://phimapi.com/v1/api/danh-sach/phim-le?sortField=modified.time&sortType=desc'),
            axios.get('https://phimapi.com/v1/api/danh-sach/phim-bo?sortField=view&sortType=desc'),
            axios.get('https://phimapi.com/v1/api/danh-sach/hoat-hinh?sortField=view&sortType=desc'),
            axios.get('https://phimapi.com/v1/api/danh-sach/phim-sap-chieu'),
            axios.get('https://phimapi.com/v1/api/danh-sach/tv-shows'),
            axios.get('https://phimapi.com/v1/api/danh-sach/phim-chieu-rap'),
            axios.get('https://phimapi.com/v1/api/danh-sach/phim-thuyet-minh').catch(() => ({ data: { data: { items: [] } } })),
            axios.get('https://phimapi.com/v1/api/danh-sach/phim-long-tieng').catch(() => ({ data: { data: { items: [] } } }))
          ]);
          const nextHomeData = {
            trending: trendingRes.data.data.items || [],
            movies: moviesRes.data.data.items || [],
            series: seriesRes.data.data.items || [],
            anime: animeRes.data.data.items || [],
            upcoming: upcomingRes.data.data.items || [],
            tvshows: tvRes.data.data.items || [],
            theater: theaterRes.data.data.items || [],
            dubbed: dubbedRes.data?.data?.items || [],
            voiced: voicedRes.data?.data?.items || []
          };
          setHomeData(nextHomeData);
          saveSessionCache(HOME_SESSION_CACHE_KEY, nextHomeData);
        } else {
          // Fetch Grid View data
          let endpoint = '';
          if (currentFilter.type === 'danh-sach') {
            endpoint = `https://phimapi.com/v1/api/danh-sach/${currentFilter.slug}?page=${currentPage}`;
          } else if (currentFilter.type === 'tim-kiem') {
            endpoint = `https://phimapi.com/v1/api/tim-kiem?keyword=${currentFilter.slug}&page=${currentPage}`;
          } else if (currentFilter.type === 'the-loai') {
            endpoint = `https://phimapi.com/v1/api/the-loai/${currentFilter.slug}?page=${currentPage}`;
          } else if (currentFilter.type === 'quoc-gia') {
            endpoint = `https://phimapi.com/v1/api/quoc-gia/${currentFilter.slug}?page=${currentPage}`;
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
          const res = await axios.get(`https://phimapi.com/v1/api/tim-kiem?keyword=${searchInput.trim()}&limit=8`);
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

          <button
            type="button"
            onClick={() => setSearchParams({ type: 'danh-sach', slug: 'phim-thuyet-minh', name: 'Phim Thuyết Minh', page: '1' })}
            className={`w-full md:w-auto px-3 py-2 rounded text-sm font-semibold transition border flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${currentFilter.slug === 'phim-thuyet-minh' ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-300 border-emerald-700/70'}`}
          >
            <span>🎙️</span>
            <span>Thuyết Minh</span>
          </button>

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
                      onClick={() => createRoom(movie.slug, 'kkphim')}
                      className="flex items-center gap-3 p-3 hover:bg-gray-800 cursor-pointer border-b border-gray-700 last:border-0 transition-colors"
                    >
                      <img
                        src={getMovieImageUrl(movie.thumb_url)}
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
              src={getMovieImageUrl(featuredMovie.poster_url || featuredMovie.thumb_url)}
              alt={featuredMovie.name}
              fetchPriority="high"
              decoding="async"
              className="w-full h-full object-cover opacity-60"
              onError={(e) => { e.target.src = getMovieImageUrl(featuredMovie.thumb_url); }}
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
            <MovieCarousel title="Phim Thuyết Minh Mới" movies={filteredHomeData.dubbed} />
            <MovieCarousel title="Phim Lồng Tiếng Đặc Sắc" movies={filteredHomeData.voiced} />
            <MovieCarousel title="Phim Chiếu Rạp" movies={filteredHomeData.theater} />
            <MovieCarousel title="Phim Sắp Chiếu (Trailer)" movies={filteredHomeData.upcoming} />
            <MovieCarousel title="Phim Bộ Đang Hot" movies={filteredHomeData.series} />
            <MovieCarousel title="TV Shows & Truyền Hình" movies={filteredHomeData.tvshows} />
            <MovieCarousel title="Phim Lẻ Mới Nhất" movies={filteredHomeData.movies} />
            <MovieCarousel title="Hoạt Hình & Anime" movies={filteredHomeData.anime} />
          </div>
          
          {/* Sidebar Leaderboard */}
          <div className="w-full lg:w-[320px] xl:w-[350px] flex-shrink-0 mt-8 lg:mt-4 mb-12">
             <SidebarLeaderboard movies={filteredHomeData.trending} loading={loading} />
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
                return (
                  <div
                    key={movie._id}
                    className="cursor-pointer group flex flex-col relative transition-transform duration-300 hover:scale-105 hover:z-20"
                    onClick={() => navigate(`/movie/${movie.slug}`)}
                  >
                    {/* Normal Card View (Image 1) */}
                    <div className="aspect-[2/3] w-full bg-gray-800 relative rounded-xl overflow-hidden shadow-md group-hover:shadow-2xl transition-shadow select-none">
                      <img
                        src={getMovieImageUrl(movie.thumb_url)}
                        alt={movie.name}
                        loading="lazy"
                        decoding="async"
                        draggable="false"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 pointer-events-none select-none"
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
