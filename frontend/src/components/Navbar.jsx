import React, { useEffect, useState, useContext, useMemo, useCallback, useRef } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import { useSeasonalTheme } from '../context/SeasonalThemeContext';
import { SookSeasonalWordmark } from './seasonal/SeasonalIcons';
import SeasonalHeaderGarland from './seasonal/SeasonalHeaderGarland';
import { getMovieImageUrl } from '../utils/imageHelper';
import { loadBlacklistCache, fetchBlacklistWithCache } from '../utils/blacklistHelper';
import {
  DETAIL_PAGE_SELECT_PLACEHOLDER,
  parseFilterOptionValue,
  buildHomeFilterParams,
  buildHomeFilterUrl,
  resolveNavbarSelectValue,
} from '../utils/navbarHelper';

const FILTER_META_CACHE_KEY = 'sook_filter_meta_cache';
const SESSION_CACHE_TTL = 3 * 60 * 1000;

const loadNavMetaCache = () => {
  try {
    const raw = sessionStorage.getItem(FILTER_META_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() > parsed.expiry) {
      sessionStorage.removeItem(FILTER_META_CACHE_KEY);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
};

const saveNavMetaCache = (categories, countries) => {
  try {
    sessionStorage.setItem(
      FILTER_META_CACHE_KEY,
      JSON.stringify({
        data: { categories, countries },
        expiry: Date.now() + SESSION_CACHE_TTL,
      })
    );
  } catch {}
};

/**
 * Thanh điều hướng Netflix dùng chung cho Trang Chủ (/) và Trang Poster Phim (/movie/:slug)
 * Refs: REQ-UI-NFX-004
 */
const Navbar = ({
  currentFilter = { type: 'home', slug: 'home', name: 'Trang Chủ' },
  onApplyHomeFilter,
  externalBlacklist = null,
}) => {
  const { user, logout } = useContext(AuthContext);
  const { effectiveTheme, themeMeta } = useSeasonalTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const isHomePage = location.pathname === '/';

  const cachedMeta = useMemo(() => loadNavMetaCache(), []);
  const [categories, setCategories] = useState(() => cachedMeta?.categories || []);
  const [countries, setCountries] = useState(() => cachedMeta?.countries || []);
  const [internalBlacklist, setInternalBlacklist] = useState(
    () => loadBlacklistCache(user?.id) || { movieSlugs: [], categorySlugs: [], countrySlugs: [] }
  );

  const blacklist = externalBlacklist || internalBlacklist;

  const [searchInput, setSearchInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const searchContainerRef = useRef(null);

  // Đóng danh sách gợi ý khi chạm/click ra ngoài vùng tìm kiếm hoặc nhấn phím Escape (hỗ trợ vuốt cuộn mượt trên Mobile)
  useEffect(() => {
    if (!showSuggestions) return undefined;
    const handleOutsidePointer = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setShowSuggestions(false);
    };
    document.addEventListener('mousedown', handleOutsidePointer);
    document.addEventListener('touchstart', handleOutsidePointer, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsidePointer);
      document.removeEventListener('touchstart', handleOutsidePointer);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showSuggestions]);

  // Tải Blacklist nếu trang cha chưa truyền xuống (tái sử dụng cache 5 phút theo userId — REQ-OPT-007)
  useEffect(() => {
    if (externalBlacklist) return;
    fetchBlacklistWithCache(user?.id).then((data) => setInternalBlacklist(data));
  }, [externalBlacklist, user?.id]);

  // Tải danh sách Thể loại & Quốc gia (có cache sessionStorage để chuyển trang mượt 0ms)
  useEffect(() => {
    if (categories.length > 0 && countries.length > 0) return;
    let mounted = true;
    Promise.all([
      axios.get('https://phimapi.com/v1/api/the-loai'),
      axios.get('https://phimapi.com/v1/api/quoc-gia'),
    ])
      .then(([catRes, countRes]) => {
        if (!mounted) return;
        const nextCats = catRes.data?.data?.items || [];
        const nextCountries = countRes.data?.data?.items || [];
        setCategories(nextCats);
        setCountries(nextCountries);
        saveNavMetaCache(nextCats, nextCountries);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [categories.length, countries.length]);

  // Đổi nền Navbar sang #141414 đặc khi cuộn trang xuống
  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50);
    handleScroll();
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Đồng bộ ô tìm kiếm khi đang đứng ở chế độ tìm kiếm trên Trang Chủ, hoặc đóng menu khi chuyển route
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setShowSuggestions(false);
    if (isHomePage && currentFilter?.type === 'tim-kiem') {
      setSearchInput(currentFilter.slug || '');
    } else {
      setSearchInput('');
    }
  }, [location.pathname, isHomePage, currentFilter?.type, currentFilter?.slug]);

  const isMovieAllowed = useCallback(
    (m) => {
      if (!m) return false;
      if (blacklist.movieSlugs?.includes(m.slug)) return false;
      if (m.category && m.category.some((c) => blacklist.categorySlugs?.includes(c.slug))) {
        return false;
      }
      if (m.country && m.country.some((c) => blacklist.countrySlugs?.includes(c.slug))) {
        return false;
      }
      return true;
    },
    [blacklist]
  );

  const filteredCategories = useMemo(
    () => categories.filter((c) => !blacklist.categorySlugs?.includes(c.slug)),
    [categories, blacklist.categorySlugs]
  );

  const filteredCountries = useMemo(
    () => countries.filter((c) => !blacklist.countrySlugs?.includes(c.slug)),
    [countries, blacklist.countrySlugs]
  );

  // Auto-Suggest tìm kiếm phim theo thời gian thực (đã lọc Blacklist)
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setSuggestions([]);
      setShowSuggestions(false);
      return undefined;
    }

    // Nếu trên trang chủ đang xem đúng kết quả từ khóa này rồi thì không tự bung popup đè lên trừ khi người dùng gõ mới
    const timer = setTimeout(async () => {
      setIsSuggesting(true);
      try {
        const res = await axios.get(
          `https://phimapi.com/v1/api/tim-kiem?keyword=${encodeURIComponent(trimmed)}&limit=8`
        );
        const allowed = (res.data?.data?.items || []).filter(isMovieAllowed);
        setSuggestions(allowed.slice(0, 5));
        setShowSuggestions(true);
      } catch {
        setSuggestions([]);
      } finally {
        setIsSuggesting(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [searchInput, isMovieAllowed]);

  const dispatchFilterNavigation = useCallback(
    (filterTarget) => {
      const paramsObj = buildHomeFilterParams(filterTarget);
      setIsMobileMenuOpen(false);
      setShowSuggestions(false);

      if (isHomePage && typeof onApplyHomeFilter === 'function') {
        onApplyHomeFilter(paramsObj);
      } else {
        navigate(buildHomeFilterUrl(paramsObj));
      }
    },
    [isHomePage, navigate, onApplyHomeFilter]
  );

  const handleLogoClick = () => {
    setSearchInput('');
    dispatchFilterNavigation({ type: 'home', slug: 'home', name: 'Trang Chủ', page: '1' });
  };

  const handleFilterChange = (e) => {
    const parsed = parseFilterOptionValue(e.target.value);
    if (!parsed) return;
    setSearchInput('');
    dispatchFilterNavigation({ ...parsed, page: '1' });
  };

  const handleQuickDubbedClick = () => {
    setSearchInput('');
    dispatchFilterNavigation({
      type: 'danh-sach',
      slug: 'phim-thuyet-minh',
      name: 'Phim Thuyết Minh',
      page: '1',
    });
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const keyword = searchInput.trim();
    if (!keyword) return;
    dispatchFilterNavigation({
      type: 'tim-kiem',
      slug: keyword,
      name: `Kết quả cho "${keyword}"`,
      page: '1',
    });
  };

  const handleSelectSuggestion = (movieSlug) => {
    setShowSuggestions(false);
    setIsMobileMenuOpen(false);
    navigate(`/movie/${movieSlug}`);
  };

  const selectValue = resolveNavbarSelectValue({ isHomePage, currentFilter });
  const isDubbedActive = isHomePage && currentFilter?.slug === 'phim-thuyet-minh';

  return (
    <nav
      className={`fixed top-0 w-full z-50 transition-all duration-300 px-4 md:px-6 py-3.5 md:py-4 pt-safe-nav flex flex-wrap items-center justify-between ${
        isScrolled || isMobileMenuOpen
          ? 'bg-[#141414] shadow-lg'
          : 'bg-gradient-to-b from-black/85 via-black/45 to-transparent'
      }`}
    >
      {effectiveTheme !== 'none' && themeMeta.hairlineClass && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r ${themeMeta.hairlineClass}`}
        />
      )}
      <SeasonalHeaderGarland hidden={isMobileMenuOpen} />
      <div className="flex items-center justify-between w-full md:w-auto">
        <button
          type="button"
          onClick={handleLogoClick}
          className="font-black text-[#E50914] tracking-wider cursor-pointer focus:outline-none hover:opacity-90 transition flex items-center"
        >
          <SookSeasonalWordmark theme={effectiveTheme} />
        </button>

        {/* Hamburger Icon for Mobile */}
        <button
          type="button"
          className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-white focus:outline-none"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          aria-label="Mở menu điều hướng"
        >
          <svg
            className="w-9 h-9 sm:w-10 sm:h-10"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2.2}
              d={
                isMobileMenuOpen
                  ? 'M6 18L18 6M6 6l12 12'
                  : 'M4 6h16M4 12h16M4 18h16'
              }
            />
          </svg>
        </button>
      </div>

      <div
        className={`w-full md:w-auto md:flex flex-col md:flex-row items-center gap-3 lg:gap-4 mt-3.5 md:mt-0 max-h-[calc(100dvh-68px)] overflow-y-auto md:max-h-none md:overflow-visible pb-3 md:pb-0 transition-all duration-300 ${
          isMobileMenuOpen ? 'flex' : 'hidden'
        }`}
      >
        {/* Dropdown Danh mục / Thể loại / Quốc gia (text-base trên mobile chống iOS auto-zoom — REQ-MOB-001) */}
        <select
          className="w-full md:w-auto bg-black/55 text-white text-base md:text-sm pl-3 pr-8 py-2.5 md:py-2 border border-white/20 rounded cursor-pointer hover:bg-black/75 hover:border-white/40 focus:outline-none focus:border-white transition appearance-none bg-no-repeat bg-[length:18px] bg-[position:right_0.75rem_center]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='white'%3E%3Cpath fill-rule='evenodd' d='M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z'/%3E%3C/svg%3E")`,
          }}
          onChange={handleFilterChange}
          value={selectValue}
        >
          {!isHomePage && (
            <option value={DETAIL_PAGE_SELECT_PLACEHOLDER} hidden>
              Trang Chủ
            </option>
          )}
          <option value="home|home|Trang Chủ" className="bg-[#181818] text-white">
            Trang Chủ
          </option>
          <option
            value="danh-sach|phim-moi-cap-nhat|Mới Cập Nhật"
            className="bg-[#181818] text-white"
          >
            Mới Cập Nhật
          </option>
          <option
            value="danh-sach|phim-chieu-rap|Phim Chiếu Rạp"
            className="bg-[#181818] text-white"
          >
            Phim Chiếu Rạp
          </option>
          <option
            value="danh-sach|phim-vietsub|Phim Vietsub"
            className="bg-[#181818] text-white"
          >
            Phim Vietsub
          </option>
          <option
            value="danh-sach|phim-thuyet-minh|Phim Thuyết Minh"
            className="bg-[#181818] text-white"
          >
            Phim Thuyết Minh
          </option>
          <option
            value="danh-sach|phim-long-tieng|Phim Lồng Tiếng"
            className="bg-[#181818] text-white"
          >
            Phim Lồng Tiếng
          </option>
          <optgroup label="Thể Loại" className="bg-[#181818] text-white">
            {filteredCategories.map((c) => (
              <option
                key={c._id}
                value={`the-loai|${c.slug}|${c.name}`}
                className="bg-[#181818] text-white"
              >
                {c.name}
              </option>
            ))}
          </optgroup>
          <optgroup label="Quốc Gia" className="bg-[#181818] text-white">
            {filteredCountries.map((c) => (
              <option
                key={c._id}
                value={`quoc-gia|${c.slug}|${c.name}`}
                className="bg-[#181818] text-white"
              >
                {c.name}
              </option>
            ))}
          </optgroup>
        </select>

        {/* Nút nhanh Thuyết Minh (đồng bộ icon SVG sắc nét & phong cách Netflix) */}
        <button
          type="button"
          onClick={handleQuickDubbedClick}
          className={`w-full md:w-auto px-3 py-2 rounded text-sm font-semibold transition border flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
            isDubbedActive
              ? 'bg-[#E50914] border-[#E50914] text-white shadow-md'
              : 'bg-black/55 hover:bg-white/[0.12] text-white border-white/20 hover:border-white/40'
          }`}
        >
          <svg
            className="w-4 h-4 text-[#E50914] shrink-0"
            style={isDubbedActive ? { color: '#ffffff' } : undefined}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" x2="12" y1="19" y2="22" />
          </svg>
          <span>Thuyết Minh</span>
        </button>

        {/* Lọc Nâng Cao */}
        <Link
          to="/filter"
          className="w-full md:w-auto bg-[#262626]/90 hover:bg-[#363636] text-white px-3 py-2 rounded text-sm transition border border-white/20 hover:border-white/40 flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
            />
          </svg>
          <span>Lọc Nâng Cao</span>
        </Link>

        {/* Ô Tìm kiếm phim + Auto-Suggest */}
        <div ref={searchContainerRef} className="relative w-full md:w-auto">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center bg-black/55 border border-white/20 rounded overflow-hidden hover:border-white/50 transition focus-within:border-white"
          >
            <input
              type="text"
              placeholder="Tìm kiếm phim..."
              className="flex-1 bg-transparent px-3 py-2 text-base md:text-sm text-white focus:outline-none w-full md:w-48 placeholder-gray-400 min-w-0"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onFocus={() => {
                if (suggestions.length > 0 || isSuggesting) setShowSuggestions(true);
              }}
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setSuggestions([]);
                  setShowSuggestions(false);
                }}
                aria-label="Xóa từ khóa tìm kiếm"
                className="p-1.5 text-gray-400 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
            <button
              type="submit"
              className="px-3 py-2 text-gray-400 hover:text-white transition-colors duration-200 cursor-pointer shrink-0"
              aria-label="Tìm kiếm"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </button>
          </form>

          {/* Auto-suggest Dropdown: relative trên Mobile để giãn khung menu không bị cắt ngang; md:absolute nổi trên Desktop */}
          {showSuggestions && (
            <div className="relative md:absolute md:top-full md:right-0 md:w-80 lg:w-96 w-full mt-2 bg-[#181818] border border-white/15 rounded-md shadow-2xl overflow-hidden z-50 max-h-64 md:max-h-80 overflow-y-auto scrollbar-thin">
              {isSuggesting ? (
                <div className="p-4 text-center text-gray-400 text-sm">Đang tìm...</div>
              ) : suggestions.length > 0 ? (
                suggestions.map((item) => (
                  <button
                    key={item._id || item.slug}
                    type="button"
                    onClick={() => handleSelectSuggestion(item.slug)}
                    className="w-full text-left flex items-center gap-3 p-3 hover:bg-white/[0.08] active:bg-white/[0.12] cursor-pointer border-b border-white/[0.07] last:border-0 transition-colors"
                  >
                    <img
                      src={getMovieImageUrl(item.thumb_url)}
                      alt={item.name}
                      className="w-10 h-14 object-cover rounded shadow-md shrink-0"
                      onError={(e) => {
                        e.target.src = 'https://via.placeholder.com/40x56?text=No+Image';
                      }}
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-bold text-white line-clamp-1">
                        {item.name}
                      </span>
                      <span className="text-xs text-gray-400 line-clamp-1">
                        {item.origin_name || ''} ({item.year || 'N/A'})
                      </span>
                    </div>
                  </button>
                ))
              ) : (
                <div className="p-4 text-center text-gray-400 text-sm">
                  Không tìm thấy phim
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sảnh Chờ */}
        <Link
          to="/lobby"
          className="w-full md:w-auto text-center hover:text-white text-gray-300 px-3 py-2 rounded text-sm transition whitespace-nowrap font-semibold flex items-center justify-center gap-2"
        >
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
            />
          </svg>
          <span>Sảnh Chờ</span>
        </Link>

        {/* Tài khoản / Đăng xuất / Đăng nhập */}
        {user ? (
          <div className="w-full md:w-auto flex items-center justify-center md:justify-start gap-3 md:ml-2 md:border-l md:border-white/20 md:pl-4 pt-2 md:pt-0 border-t border-white/15 md:border-t-0 mt-2 md:mt-0">
            <Link
              to="/profile"
              className="flex items-center gap-2 hover:opacity-80 transition cursor-pointer"
            >
              <img
                src={
                  user.avatarUrl ||
                  `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username}`
                }
                alt="avatar"
                className="w-8 h-8 rounded bg-gray-800 border border-gray-600 shrink-0"
              />
              <span className="text-white font-bold text-sm flex items-center gap-1">
                <span>Chào,</span>
                <span className="truncate max-w-[100px] sm:max-w-[150px]">
                  {user.displayName || user.username}
                </span>
              </span>
            </Link>
            <button
              type="button"
              onClick={logout}
              className="bg-gray-800 hover:bg-gray-700 text-white px-8 md:px-4 py-1.5 rounded-full text-xs transition whitespace-nowrap cursor-pointer"
            >
              Đăng xuất
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            className="bg-[#E50914] hover:bg-red-700 text-white font-bold px-14 md:px-5 py-1.5 rounded-full text-sm transition whitespace-nowrap mt-2 md:mt-0 md:ml-2 text-center"
          >
            Đăng nhập
          </Link>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
