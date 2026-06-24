import React, { useEffect, useState, useContext } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';

const Home = () => {
  const { user, logout } = useContext(AuthContext);
  const [movies, setMovies] = useState([]);
  const [categories, setCategories] = useState([]);
  const [countries, setCountries] = useState([]);
  
  const [loading, setLoading] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [searchInput, setSearchInput] = useState('');
  
  const [currentFilter, setCurrentFilter] = useState({ type: 'danh-sach', slug: 'phim-moi-cap-nhat', name: 'Phim Mới Cập Nhật' });
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isScrolled, setIsScrolled] = useState(false);

  const navigate = useNavigate();

  // Scroll listener for Navbar
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const fetchFilters = async () => {
      try {
        const [catRes, countRes] = await Promise.all([
          axios.get('https://ophim1.com/v1/api/the-loai'),
          axios.get('https://ophim1.com/v1/api/quoc-gia')
        ]);
        const allCategories = catRes.data.data.items || [];
        const safeCategories = allCategories.filter(c => !c.name.includes('18+') && c.slug !== 'phim-18');
        setCategories(safeCategories);
        setCountries(countRes.data.data.items || []);
      } catch (err) {
        console.error("Lỗi fetch filters:", err);
      }
    };
    fetchFilters();
  }, []);

  useEffect(() => {
    const fetchMovies = async () => {
      setLoading(true);
      try {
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
      } catch (error) {
        console.error("Lỗi fetch phim:", error);
      }
      setLoading(false);
    };
    fetchMovies();
  }, [currentFilter, currentPage]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    setCurrentFilter({ type: 'tim-kiem', slug: searchInput.trim(), name: `Kết quả cho "${searchInput}"` });
    setCurrentPage(1);
  };

  const handleFilterChange = (e) => {
    const value = e.target.value;
    if (!value) return;
    const [type, slug, name] = value.split('|');
    setCurrentFilter({ type, slug, name });
    setCurrentPage(1);
    setSearchInput('');
  };

  const createRoom = (source, type = 'ophim') => {
    if (type === 'ophim') {
      navigate(`/movie/${source}`);
    } else {
      const roomId = Math.random().toString(36).substring(2, 8);
      navigate(`/room/${roomId}?custom_url=${encodeURIComponent(source)}`);
    }
  };

  const featuredMovie = movies.length > 0 ? movies[0] : null;

  return (
    <div className="min-h-screen bg-[#141414] text-white font-sans pb-12">
      
      {/* Netflix-style Navbar */}
      <nav className={`fixed top-0 w-full z-50 transition-all duration-300 px-6 py-4 flex flex-col md:flex-row items-center justify-between gap-4 ${isScrolled ? 'bg-[#141414] shadow-lg' : 'bg-gradient-to-b from-black/80 to-transparent'}`}>
        <h1 className="text-3xl font-black text-[#E50914] tracking-wider cursor-pointer" onClick={() => window.location.reload()}>SOOK</h1>
        
        <div className="flex items-center gap-4 w-full md:w-auto">
          <select 
            className="bg-black/50 text-white text-sm px-3 py-2 border border-gray-600 rounded cursor-pointer hover:bg-black/70 focus:outline-none focus:border-white transition"
            onChange={handleFilterChange}
            value={`${currentFilter.type}|${currentFilter.slug}|${currentFilter.name}`}
          >
            <option value="danh-sach|phim-moi-cap-nhat|Phim Mới Cập Nhật">Mới Cập Nhật</option>
            <optgroup label="Thể Loại">
              {categories.map(c => <option key={c._id} value={`the-loai|${c.slug}|${c.name}`}>{c.name}</option>)}
            </optgroup>
            <optgroup label="Quốc Gia">
              {countries.map(c => <option key={c._id} value={`quoc-gia|${c.slug}|${c.name}`}>{c.name}</option>)}
            </optgroup>
          </select>

          <form onSubmit={handleSearch} className="flex bg-black/50 border border-gray-600 rounded overflow-hidden hover:border-white transition focus-within:border-white">
            <input 
              type="text" 
              placeholder="Tìm kiếm phim..."
              className="bg-transparent px-3 py-2 text-sm text-white focus:outline-none w-32 md:w-48 placeholder-gray-400"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            <button type="submit" className="px-3 text-gray-400 hover:text-white">🔍</button>
          </form>

          <Link to="/lobby" className="bg-gray-800 hover:bg-gray-700 text-white px-3 py-1.5 rounded text-sm transition whitespace-nowrap font-semibold flex items-center gap-1 border border-gray-600">
            🏠 Sảnh Chờ
          </Link>

          {user ? (
            <div className="flex items-center gap-3 ml-2 border-l border-gray-600 pl-4">
              <Link to="/profile" className="flex items-center gap-2 hover:opacity-80 transition cursor-pointer">
                <img src={user.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username}`} alt="avatar" className="w-8 h-8 rounded bg-gray-800 border border-gray-600" />
                <span className="text-white font-bold hidden sm:block text-sm">Chào, {user.displayName || user.username}</span>
              </Link>
              <button onClick={logout} className="bg-gray-800 hover:bg-gray-700 text-white px-3 py-1.5 rounded text-sm transition whitespace-nowrap ml-2">Đăng xuất</button>
            </div>
          ) : (
            <Link to="/login" className="bg-[#E50914] hover:bg-red-700 text-white font-bold px-4 py-1.5 rounded text-sm transition ml-2 whitespace-nowrap border-l border-gray-600 pl-4">Đăng nhập</Link>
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
              className="w-full h-full object-cover opacity-70"
              onError={(e) => { e.target.src = `https://img.ophim.live/uploads/movies/${featuredMovie.thumb_url}` }}
            />
            {/* Vingette and bottom gradient */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/40 to-transparent"></div>
            <div className="absolute inset-0 bg-gradient-to-r from-[#141414] via-[#141414]/50 to-transparent"></div>
          </div>
          
          <div className="absolute bottom-1/4 left-6 md:left-16 max-w-2xl">
            <h2 className="text-4xl md:text-6xl font-black mb-4 leading-tight shadow-black drop-shadow-2xl">{featuredMovie.name}</h2>
            <p className="text-gray-300 mb-6 text-lg line-clamp-3">
              Cùng rủ bạn bè hoặc nửa kia của bạn vào phòng để thưởng thức siêu phẩm này ngay lập tức. Tính năng đồng bộ thời gian thực siêu mượt mà!
            </p>
            <div className="flex gap-3">
              <button 
                onClick={() => navigate(`/watch/${featuredMovie.slug}`)}
                className="bg-white text-black px-8 py-3 rounded font-bold text-lg hover:bg-gray-200 transition flex items-center gap-2"
              >
                ▶ Xem ngay
              </button>
              <button 
                onClick={() => navigate(`/movie/${featuredMovie.slug}`)}
                className="bg-[#333]/80 hover:bg-[#444] text-white px-8 py-3 rounded font-bold text-lg transition flex items-center gap-2 border border-gray-600"
              >
                ℹ Thông tin
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Link Strip */}
      <div className={`max-w-7xl mx-auto px-6 ${(!loading && featuredMovie && currentPage === 1) ? '-mt-8 relative z-10' : 'mt-32'} mb-12`}>
        <div className="bg-gradient-to-r from-gray-900 to-black border border-gray-800 p-6 rounded-lg shadow-2xl flex flex-col md:flex-row items-center gap-4">
          <div className="flex-shrink-0">
            <span className="bg-[#E50914] text-white text-xs font-bold px-2 py-1 rounded uppercase tracking-wider">Custom Link</span>
          </div>
          <input 
            type="text" 
            placeholder="Bạn có link YouTube hoặc MP4 riêng? Dán vào đây..."
            className="flex-1 bg-transparent border-b border-gray-600 px-2 py-2 text-white focus:outline-none focus:border-[#E50914] transition w-full"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
          />
          <button 
            onClick={() => createRoom(customUrl, 'custom')}
            className="bg-[#E50914] hover:bg-red-700 px-6 py-2 rounded font-semibold transition-colors whitespace-nowrap"
          >
            Tạo phòng
          </button>
        </div>
      </div>

      {/* Movie Grid */}
      <div className="max-w-[1400px] mx-auto px-6">
        <h3 className="text-xl md:text-2xl font-bold mb-6 text-gray-100">{currentFilter.name}</h3>
        
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 mb-12">
            {Array.from({ length: 18 }).map((_, i) => (
              <div key={i} className="rounded-md overflow-hidden">
                <div className="aspect-[2/3] w-full skeleton-shimmer rounded-md"></div>
                <div className="pt-3 space-y-2">
                  <div className="h-3 skeleton-shimmer rounded w-3/4"></div>
                  <div className="h-2 skeleton-shimmer rounded w-1/2"></div>
                </div>
              </div>
            ))}
          </div>
        ) : movies.length === 0 ? (
          <div className="text-center text-gray-500 py-20 text-lg">Không có phim nào phù hợp.</div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 mb-12">
            {movies.map((movie) => (
              <div 
                key={movie._id} 
                className="cursor-pointer group relative rounded-md overflow-hidden transition-all duration-300 transform hover:scale-110 hover:z-20 shadow-none hover:shadow-2xl hover:shadow-black"
                onClick={() => createRoom(movie.slug, 'ophim')}
              >
                <div className="aspect-[2/3] w-full bg-gray-800">
                  <img 
                    src={`https://img.ophim.live/uploads/movies/${movie.thumb_url}`} 
                    alt={movie.name} 
                    className="w-full h-full object-cover"
                    onError={(e) => { e.target.src = 'https://via.placeholder.com/200x300?text=No+Image' }}
                  />
                </div>
                {/* Overlay that appears on hover for Netflix effect */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3">
                  <span className="font-bold text-sm text-white drop-shadow-md line-clamp-2">{movie.name}</span>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] border border-gray-400 text-gray-300 px-1 rounded">{movie.quality || 'HD'}</span>
                    <span className="text-[10px] text-[#46d369] font-bold">Mới</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination Netflix Style (Subtle) */}
        {totalPages > 1 && !loading && (
          <div className="flex justify-center items-center gap-6 mt-8 border-t border-gray-800 pt-8">
            <button 
              disabled={currentPage === 1}
              onClick={() => { setCurrentPage(p => p - 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              className="text-gray-400 hover:text-white disabled:opacity-30 transition font-bold"
            >
              ← Trang trước
            </button>
            <span className="text-sm font-semibold text-gray-500">
              Trang <span className="text-white">{currentPage}</span> trên {totalPages}
            </span>
            <button 
              disabled={currentPage === totalPages}
              onClick={() => { setCurrentPage(p => p + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              className="text-gray-400 hover:text-white disabled:opacity-30 transition font-bold"
            >
              Trang sau →
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Home;
