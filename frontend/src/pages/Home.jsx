import React, { useEffect, useState, useContext, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import apiClient from '../utils/apiClient';
import { AuthContext } from '../context/AuthContext';
import MovieCarousel from '../components/MovieCarousel';
import SidebarLeaderboard from '../components/SidebarLeaderboard';
import Navbar from '../components/Navbar';
import toast from 'react-hot-toast';
import { getMovieRating } from '../utils/ratingHelper';
import { getMovieImageUrl } from '../utils/imageHelper';
import { getAudioBadgeInfo } from '../utils/audioHelper';
import { loadBlacklistCache, fetchBlacklistWithCache } from '../utils/blacklistHelper';
import { mergeWatchHistory, removeLocalWatchHistoryItem } from '../utils/watchHistoryHelper';
import { useSeasonalTheme } from '../context/SeasonalThemeContext';
import {
  buildSeasonalCuratedMovies,
  interleaveMovieBuckets,
} from '../utils/seasonalThemeCore';
import SeasonalEditorialPill from '../components/seasonal/SeasonalEditorialPill';
import SeasonalShowcaseSection from '../components/seasonal/SeasonalShowcaseSection';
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
  const { user, removeFavorite, toggleFavorite, removeWatchHistoryItem } = useContext(AuthContext);
  const { effectiveTheme, themeMeta, pinnedMovies } = useSeasonalTheme();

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
  const [seasonalApiMovies, setSeasonalApiMovies] = useState([]);
  const [watchHistory, setWatchHistory] = useState([]);

  // Blacklist state — ưu tiên cache localStorage 5 phút theo userId (REQ-OPT-007)
  const [blacklist, setBlacklist] = useState(() => loadBlacklistCache(user?.id) || { movieSlugs: [], categorySlugs: [], countrySlugs: [] });

  const [loading, setLoading] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const filterType = searchParams.get('type') || 'home';
  const filterSlug = searchParams.get('slug') || 'home';
  const filterName = searchParams.get('name') || 'Trang Chủ';
  const currentFilter = { type: filterType, slug: filterSlug, name: filterName };

  const currentPage = parseInt(searchParams.get('page') || '1', 10);
  const [totalPages, setTotalPages] = useState(1);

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

  // Tải ngầm (non-blocking) phim đúng chủ đề lễ hội (Giáng Sinh / Năm Mới / Tết) với cache 15 phút (0ms chậm FCP)
  useEffect(() => {
    if (effectiveTheme === 'none' || filterType !== 'home') {
      setSeasonalApiMovies([]);
      return undefined;
    }

    const queries = themeMeta?.apiSearchQueries || [];
    if (queries.length === 0) return undefined;

    const cacheKey = `sook_seasonal_movies_v2_${effectiveTheme}`;
    try {
      const raw = sessionStorage.getItem(cacheKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Date.now() < parsed.expiry && Array.isArray(parsed.data)) {
          setSeasonalApiMovies(parsed.data);
          return undefined;
        }
      }
    } catch {
      // Ignore sessionStorage parse error
    }

    let cancelled = false;
    Promise.allSettled(
      queries.map((q) =>
        axios.get(
          `https://phimapi.com/v1/api/tim-kiem?keyword=${encodeURIComponent(q)}&limit=6`
        )
      )
    ).then((results) => {
      if (cancelled) return;
      const buckets = [];
      for (const r of results) {
        if (r.status === 'fulfilled') {
          const items = r.value?.data?.data?.items || [];
          if (items.length > 0) buckets.push(items);
        }
      }
      // Đan xen kết quả từng thương hiệu kinh điển (Home Alone, The Grinch, Klaus...) để kệ phim luôn đa dạng
      const interleaved = interleaveMovieBuckets(buckets);
      setSeasonalApiMovies(interleaved);
      try {
        sessionStorage.setItem(
          cacheKey,
          JSON.stringify({ data: interleaved, expiry: Date.now() + 15 * 60 * 1000 })
        );
      } catch {
        // Ignore quota errors
      }
    });

    return () => {
      cancelled = true;
    };
  }, [effectiveTheme, filterType, themeMeta?.apiSearchQueries]);

  const seasonalCuratedMovies = useMemo(() => {
    if (effectiveTheme === 'none') return [];
    const allowedPinned = Array.isArray(pinnedMovies)
      ? pinnedMovies.filter(isMovieAllowed)
      : [];
    const allowedDedicated = seasonalApiMovies.filter(isMovieAllowed);
    return buildSeasonalCuratedMovies(
      [
        { items: allowedPinned, isAdminPinned: true },
        { items: allowedDedicated, isDedicatedSeasonal: true },
        { items: filteredHomeData.theater },
        { items: filteredHomeData.trending },
        { items: filteredHomeData.movies },
        { items: filteredHomeData.dubbed },
        { items: filteredHomeData.anime },
      ],
      effectiveTheme,
      18
    );
  }, [effectiveTheme, pinnedMovies, seasonalApiMovies, isMovieAllowed, filteredHomeData]);

  // Fetch & normalize watch history giữa MongoDB và localStorage (REQ-AUTH-013)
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

      const merged = mergeWatchHistory(user.watchHistory || [], localHistory, 20);
      setWatchHistory(merged);
    } catch (e) {
      console.error('Error loading history', e);
    }
  }, [filterType, filterSlug, user]);

  const handleRemoveHistory = async (slug) => {
    if (!user) return;
    try {
      setWatchHistory(prev => prev.filter(movie => movie.slug !== slug));
      if (removeWatchHistoryItem) {
        await removeWatchHistoryItem(slug);
      } else {
        removeLocalWatchHistoryItem(user.username, slug);
        await apiClient.delete(`/api/auth/history/${slug}`);
      }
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

  // For Hero Section, use the first trending movie if home, otherwise first grid movie
  // Lấy từ filtered list để không vô tình feature phim bị chặn
  const featuredMovie = currentFilter.type === 'home'
    ? (filteredHomeData.trending.length > 0 ? filteredHomeData.trending[0] : null)
    : (filteredMovies.length > 0 ? filteredMovies[0] : null);

  return (
    <div className="min-h-screen bg-[#141414] text-white font-sans pb-12 overflow-x-hidden">
      {/* Shared Netflix-style Navbar (REQ-UI-NFX-004) */}
      <Navbar
        currentFilter={currentFilter}
        onApplyHomeFilter={(params) => setSearchParams(params)}
        externalBlacklist={blacklist}
      />

      {/* Hero Section (Featured Movie) */}
      {!loading && featuredMovie && currentPage === 1 && (
        <div className="relative w-full min-h-[460px] md:min-h-[560px] lg:min-h-[85vh] flex flex-col justify-end pt-28 md:pt-32 pb-12 md:pb-20 lg:pb-24 mb-10 md:mb-12">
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

          <div className="relative z-10 w-full max-w-2xl px-4 md:px-0 md:ml-16 text-center md:text-left">
            <SeasonalEditorialPill variant="hero" />
            <h2
              title={featuredMovie.name}
              className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black mb-2 md:mb-4 leading-tight shadow-black drop-shadow-2xl line-clamp-2 md:line-clamp-3"
            >
              {featuredMovie.name}
            </h2>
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
            {effectiveTheme !== 'none' && seasonalCuratedMovies.length > 0 && (
              <SeasonalShowcaseSection movies={seasonalCuratedMovies} />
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
        <div className={`max-w-[1400px] mx-auto px-6 ${!featuredMovie || currentPage > 1 ? 'pt-24' : ''}`}>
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
