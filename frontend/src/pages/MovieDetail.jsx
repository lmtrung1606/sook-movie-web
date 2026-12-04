import React, { useEffect, useState, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import apiClient from '../utils/apiClient';
import { AuthContext } from '../context/AuthContext';
import { toast } from 'react-hot-toast';
import MovieCarousel from '../components/MovieCarousel';
import SEO from '../components/SEO';
import { getMovieImageUrl } from '../utils/imageHelper';
import { sanitizeMovieHtml } from '../utils/sanitizeHtml';

const MovieDetail = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, toggleFavorite } = useContext(AuthContext);
  const [movie, setMovie] = useState(null);
  const [relatedMovies, setRelatedMovies] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [roomPassword, setRoomPassword] = useState('');

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        // Lấy blacklist để check xem phim/thể loại/quốc gia này có bị chặn không
        let bl = null;
        const cached = localStorage.getItem('sook_blacklist_cache');
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            if (Date.now() < parsed.expiry) bl = parsed.data;
          } catch {}
        }
        if (!bl) {
          try {
            const headers = user?.id ? { 'x-user-id': user.id } : {};
            const blRes = await apiClient.get('/api/admin/blacklist/public', { headers });
            bl = blRes.data;
          } catch {}
        }

        // Kiểm tra chặn theo slug phim trước (nhanh nhất)
        if (bl && bl.movieSlugs?.includes(slug)) {
          navigate('/404', { replace: true });
          return;
        }

        // Lấy thông tin cá nhân xem có chặn riêng không
        if (user?.id) {
          try {
            const personalBlRes = await apiClient.get('/api/users/profile');
            const personalBl = personalBlRes.data?.blacklist || [];
            if (personalBl.some(item => item.slug === slug && item.type === 'movie')) {
              navigate('/404', { replace: true });
              return;
            }
          } catch {}
        }

        const res = await axios.get(`https://phimapi.com/v1/api/phim/${slug}`);
        const fetchedMovie = res.data.data.item;
        
        // Cần lấy blacklist hiện tại từ biến bl hoặc cache
        let activeBl = bl;
        if (!activeBl) {
          try {
            const blRaw = localStorage.getItem('sook_blacklist_cache');
            if (blRaw) activeBl = JSON.parse(blRaw).data;
          } catch {}
        }

        // Kiểm tra chặn Thể loại / Quốc gia sau khi có thông tin phim
        if (activeBl) {
          const isCatBlocked = fetchedMovie.category?.some(c => activeBl.categorySlugs.includes(c.slug));
          const isCountryBlocked = fetchedMovie.country?.some(c => activeBl.countrySlugs.includes(c.slug));
          if (isCatBlocked || isCountryBlocked) {
            navigate('/404', { replace: true });
            return;
          }
        }

        setMovie(fetchedMovie);

        // Lấy phim đề xuất dựa trên thể loại đầu tiên
        if (fetchedMovie.category && fetchedMovie.category.length > 0) {
          const catSlug = fetchedMovie.category[0].slug;
          const relatedRes = await axios.get(`https://phimapi.com/v1/api/the-loai/${catSlug}`);
          let related = relatedRes.data.data.items.filter(m => m.slug !== slug);
          
          if (activeBl) {
            related = related.filter(m => {
              if (activeBl.movieSlugs.includes(m.slug)) return false;
              if (m.category?.some(c => activeBl.categorySlugs.includes(c.slug))) return false;
              if (m.country?.some(c => activeBl.countrySlugs.includes(c.slug))) return false;
              return true;
            });
          }
          
          setRelatedMovies(related);
        }
      } catch (err) {
        console.error(err);
      }
      setLoading(false);
    };
    fetchDetail();
  }, [slug]);


  const createRoom = () => {
    if (!user) {
      toast.error('Vui lòng đăng nhập để tạo phòng!');
      navigate('/login');
      return;
    }
    setShowModal(true);
  };

  const handleConfirmCreate = () => {
    const roomId = Math.random().toString(36).substring(2, 8);
    const posterUrl = movie.poster_url || movie.thumb_url || '';

    // Only non-sensitive data goes to URL
    const params = new URLSearchParams({
      slug,
      movieName: movie.name || '',
      moviePoster: posterUrl
    });

    // Extract category/country slugs for blacklist filtering in lobby
    const movieCategories = (movie.category || []).map(c => c.slug).filter(Boolean);
    const movieCountry = (movie.country || []).map(c => c.slug).filter(Boolean);

    // Sensitive data goes to memory state to prevent URL leakage
    navigate(`/room/${roomId}?${params.toString()}`, {
      state: {
        isHost: true,
        isPrivate: isPrivate,
        roomPassword: roomPassword,
        movieCategories,
        movieCountry
      }
    });
  };

  const isFavorite = user?.favorites?.some(f => f.slug === slug);

  const handleToggleFavorite = async () => {
    if (!user) {
      toast.error('Vui lòng đăng nhập để thêm vào danh sách yêu thích!');
      navigate('/login');
      return;
    }
    try {
      await toggleFavorite({
        slug: movie.slug,
        name: movie.name,
        thumb_url: movie.thumb_url
      });
      toast.success(isFavorite ? 'Đã xóa khỏi danh sách yêu thích' : 'Đã thêm vào danh sách yêu thích');
    } catch (error) {
      toast.error('Có lỗi xảy ra!');
    }
  };

  if (loading) return <div className="min-h-screen bg-[#141414] text-white flex justify-center items-center">Loading...</div>;
  if (!movie) return <div className="min-h-screen bg-[#141414] text-white flex justify-center items-center">Phim không tồn tại.</div>;

  const seoDescription = movie.content?.replace(/<[^>]+>/g, '').substring(0, 150) + '...';

  return (
    <div className="min-h-screen bg-[#141414] text-white flex flex-col font-sans overflow-x-hidden">
      <SEO
        title={movie.name}
        description={seoDescription}
        image={getMovieImageUrl(movie.poster_url || movie.thumb_url)}
        url={`/movie/${slug}`}
      />

      <nav className="absolute top-0 w-full z-50 px-6 py-4 flex items-center justify-between">
        <img src="/logo.png" alt="SOOK Logo" className="h-8 md:h-10 cursor-pointer object-contain hover:opacity-80 transition" onClick={() => navigate('/')} />
        <button onClick={() => navigate('/')} className="text-gray-400 hover:text-white font-semibold">Trở về</button>
      </nav>

      <div className="relative w-full h-[70vh] md:h-[85vh]">
        <div className="absolute inset-0">
          <img
            src={getMovieImageUrl(movie.poster_url || movie.thumb_url)}
            alt={movie.name}
            className="w-full h-full object-cover opacity-50"
            onError={(e) => { e.target.src = getMovieImageUrl(movie.thumb_url); }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/60 to-transparent"></div>
          <div className="absolute inset-0 bg-gradient-to-r from-[#141414] via-[#141414]/80 to-transparent"></div>
        </div>

        <div className="absolute bottom-12 md:bottom-1/4 left-0 right-0 px-4 md:px-0 md:left-16 md:right-auto max-w-3xl z-10 text-center md:text-left">
          <h1 className="text-4xl md:text-7xl font-black mb-2 shadow-black drop-shadow-2xl mx-auto">{movie.name}</h1>
          <h2 className="text-lg md:text-2xl text-gray-300 font-semibold mb-6">{movie.origin_name} ({movie.year})</h2>

          <div className="flex flex-wrap justify-center md:justify-start items-center gap-2 md:gap-4 mb-6">
            <span className="text-[#46d369] font-bold text-sm md:text-base">{movie.quality} {movie.lang}</span>
            <span className="border border-gray-500 px-2 rounded text-xs md:text-sm">{movie.time}</span>
            <span className="text-gray-300 text-xs md:text-sm">{movie.episode_current}</span>
          </div>

          <div
            className="text-gray-300 mb-8 text-lg line-clamp-4 leading-relaxed hidden md:block"
            dangerouslySetInnerHTML={{ __html: sanitizeMovieHtml(movie.content) }}
          ></div>

          <div className="flex flex-col sm:flex-row items-center sm:items-start justify-center md:justify-start gap-3 w-full">
            <button
              onClick={() => navigate(`/watch/${slug}`)}
              className="w-[85%] max-w-[320px] sm:w-auto bg-white text-[#141414] px-4 sm:px-6 py-2 md:py-2.5 rounded-full font-bold text-base md:text-lg hover:bg-white/80 transition"
            >
              <div className="flex items-center justify-center relative w-full sm:w-auto gap-2">
                <svg className="w-6 h-6 absolute left-2 sm:static" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                <span>Phát</span>
              </div>
            </button>
            <button
              onClick={createRoom}
              className="w-[85%] max-w-[320px] sm:w-auto bg-[#6d6d6eb3] hover:bg-[#6d6d6e] text-white px-4 sm:px-6 py-2 md:py-2.5 rounded-full font-bold text-base md:text-lg transition"
            >
              <div className="flex items-center justify-center relative w-full sm:w-auto gap-2">
                <svg className="w-6 h-6 absolute left-2 sm:static" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15h2v-2h-2v2zm0-4h2V7h-2v6z" /></svg>
                <span>Xem chung</span>
              </div>
            </button>
            <button
              onClick={handleToggleFavorite}
              className="w-[85%] max-w-[320px] sm:w-auto bg-[#6d6d6eb3] hover:bg-[#6d6d6e] text-white px-4 sm:px-6 py-2 md:py-2.5 rounded-full font-bold text-base md:text-lg transition"
            >
              <div className="flex items-center justify-center relative w-full sm:w-auto gap-2">
                {isFavorite ? (
                  <>
                    <svg className="w-6 h-6 absolute left-2 sm:static" fill="currentColor" viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" /></svg>
                    <span>Đã thêm</span>
                  </>
                ) : (
                  <>
                    <svg className="w-6 h-6 absolute left-2 sm:static" fill="currentColor" viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" /></svg>
                    <span>Danh sách</span>
                  </>
                )}
              </div>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-12 grid md:grid-cols-2 gap-12 border-t border-gray-800">
        <div>
          <h3 className="text-gray-500 text-sm mb-3 font-bold uppercase tracking-wider">Diễn viên</h3>
          <div className="flex flex-wrap gap-2">
            {movie.actor?.map((a, i) => (
              <span 
                key={i} 
                onClick={() => navigate(`/?type=tim-kiem&slug=${encodeURIComponent(a)}&name=Kết quả cho "${encodeURIComponent(a)}"&page=1`)}
                className="bg-gray-800 border border-gray-700 hover:border-gray-500 text-gray-300 hover:text-white px-3 py-1 rounded-full text-sm cursor-pointer transition-colors"
              >
                {a}
              </span>
            ))}
          </div>
        </div>
        <div>
          <h3 className="text-gray-500 text-sm mb-3 font-bold uppercase tracking-wider">Đạo diễn</h3>
          <div className="flex flex-wrap gap-2">
            {movie.director?.map((d, i) => (
              <span 
                key={i} 
                onClick={() => navigate(`/?type=tim-kiem&slug=${encodeURIComponent(d)}&name=Kết quả cho "${encodeURIComponent(d)}"&page=1`)}
                className="text-gray-300 hover:text-[#E50914] cursor-pointer font-semibold transition-colors"
              >
                {d}{i < movie.director.length - 1 ? ',' : ''}
              </span>
            )) || <span className="text-gray-300">Đang cập nhật</span>}
          </div>

          <h3 className="text-gray-500 text-sm mt-6 mb-3 font-bold uppercase tracking-wider">Thể loại</h3>
          <div className="flex flex-wrap gap-2">
            {movie.category?.map((c, i) => (
              <span 
                key={i} 
                onClick={() => navigate(`/?type=the-loai&slug=${c.slug}&name=${encodeURIComponent(c.name)}&page=1`)}
                className="text-gray-300 hover:text-white cursor-pointer transition"
              >
                {c.name}{i < movie.category.length - 1 ? ', ' : ''}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Related Movies */}
      {relatedMovies.length > 0 && (
        <div className="max-w-[1600px] mx-auto overflow-hidden pb-12">
          <MovieCarousel title="Có thể bạn sẽ thích" movies={relatedMovies} />
        </div>
      )}

      {/* Modal Tạo Phòng */}
      {showModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[100] backdrop-blur-sm">
          <div className="bg-[#1a1a1a] border border-gray-700 rounded-xl p-5 md:p-8 w-[90%] md:w-full max-w-md shadow-2xl">
            <h2 className="text-xl md:text-2xl font-bold text-white mb-4 md:mb-6 flex items-center gap-2">
              <svg className="w-6 h-6 md:w-7 md:h-7 text-[#c11119]" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z" />
              </svg>
              Tạo Phòng Xem Chung
            </h2>
            <p className="text-gray-400 text-sm mb-4 md:mb-6">Phim: <span className="text-white font-semibold">{movie.name}</span></p>

            <div className="mb-4 md:mb-6">
              <label className="text-gray-300 font-semibold block mb-2 md:mb-3 text-sm md:text-base">Chế độ phòng:</label>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => { setIsPrivate(false); setRoomPassword(''); }}
                  className={`flex-1 py-2 md:py-3 rounded-full font-bold transition border flex items-center justify-center gap-2 text-sm md:text-base ${!isPrivate ? 'bg-[#c11119] border-[#c11119] text-white' : 'bg-gray-800 border-gray-600 text-gray-400 hover:border-gray-400'}`}
                >
                  <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                  </svg>
                  Công khai
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrivate(true)}
                  className={`flex-1 py-2 md:py-3 rounded-full font-bold transition border flex items-center justify-center gap-2 text-sm md:text-base ${isPrivate ? 'bg-[#c11119] border-[#c11119] text-white' : 'bg-gray-800 border-gray-600 text-gray-400 hover:border-gray-400'}`}
                >
                  <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  Riêng tư
                </button>
              </div>
            </div>

            {isPrivate && (
              <div className="mb-4 md:mb-6">
                <label className="text-gray-400 text-xs md:text-sm block mb-1 md:mb-2">Mật khẩu phòng:</label>
                <input
                  type="text"
                  value={roomPassword}
                  onChange={(e) => setRoomPassword(e.target.value)}
                  placeholder="Nhập mật khẩu..."
                  className="w-full bg-[#333] text-white px-3 md:px-4 py-2.5 md:py-3 rounded outline-none focus:ring-2 focus:ring-[#c11119] transition text-sm"
                  required
                />
              </div>
            )}

            <div className="bg-[#333]/50 rounded-[4px] p-3 md:p-4 mb-4 md:mb-6 text-xs md:text-sm text-gray-400 border border-gray-700/50 space-y-1.5 md:space-y-2">
              <div className="flex items-start gap-2">
                <svg className="w-4 h-4 text-gray-300 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                <p>Mọi người trong phòng đều có thể điều khiển video</p>
              </div>
              <div className="flex items-start gap-2">
                <svg className="w-4 h-4 text-gray-300 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                <p>Tối đa 3 người trong 1 phòng</p>
              </div>
              {!isPrivate && (
                <div className="flex items-start gap-2">
                  <svg className="w-4 h-4 text-gray-300 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                  <p>Phòng sẽ hiển thị ở <span className="text-white">Sảnh chờ</span> cho mọi người tham gia</p>
                </div>
              )}
            </div>

            <div className="flex gap-2 md:gap-3">
              <button
                onClick={handleConfirmCreate}
                disabled={isPrivate && !roomPassword.trim()}
                className="flex-1 bg-[#c11119] hover:bg-[#9a0e14] text-white font-bold py-2.5 md:py-3 rounded-full transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm md:text-base"
              >
                <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Tạo phòng
              </button>
              <button
                onClick={() => setShowModal(false)}
                className="bg-gray-700 hover:bg-gray-600 text-white font-bold py-2.5 md:py-3 px-5 md:px-6 rounded-full transition text-sm md:text-base"
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MovieDetail;
