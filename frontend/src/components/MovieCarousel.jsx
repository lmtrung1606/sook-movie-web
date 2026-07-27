import React, { useRef, useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { getMovieRating } from '../utils/ratingHelper';

const MovieCarousel = ({ title, movies, isContinueWatching, onRemoveItem }) => {
  const scrollRef = useRef(null);
  const navigate = useNavigate();
  const { user, toggleFavorite } = useContext(AuthContext);

  // Mouse drag-to-scroll state
  const [isMouseDown, setIsMouseDown] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeftPos, setScrollLeftPos] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const handleMouseDown = (e) => {
    if (e.button !== 0 || !scrollRef.current) return;
    setIsMouseDown(true);
    setIsDragging(false);
    setStartX(e.pageX - scrollRef.current.offsetLeft);
    setScrollLeftPos(scrollRef.current.scrollLeft);
  };

  const handleMouseMove = (e) => {
    if (!isMouseDown || !scrollRef.current) return;
    const x = e.pageX - scrollRef.current.offsetLeft;
    const walk = (x - startX) * 1.5;
    if (Math.abs(x - startX) > 5) {
      setIsDragging(true);
      scrollRef.current.scrollLeft = scrollLeftPos - walk;
    }
  };

  const handleMouseUpOrLeave = () => {
    setIsMouseDown(false);
    if (isDragging) {
      setTimeout(() => setIsDragging(false), 80);
    }
  };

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

  if (!movies || movies.length === 0) return null;

  const scroll = (direction) => {
    if (scrollRef.current) {
      const { scrollLeft, clientWidth } = scrollRef.current;
      const scrollTo = direction === 'left' ? scrollLeft - clientWidth + 100 : scrollLeft + clientWidth - 100;
      scrollRef.current.scrollTo({ left: scrollTo, behavior: 'smooth' });
    }
  };

  return (
    <div className="mb-6 md:mb-8 relative group select-none">
      <h3 className="text-lg sm:text-xl md:text-2xl font-bold mb-2 md:mb-3 px-4 md:px-6 text-gray-100 relative z-10">{title}</h3>
      
      <div className="relative">
        {/* Left Scroll Button */}
        <button 
          onClick={() => scroll('left')}
          className="absolute left-0 top-0 bottom-4 z-40 w-10 md:w-12 text-white hover:text-[#E50914] opacity-0 group-hover:opacity-100 transition-all duration-300 hidden md:flex items-center justify-center cursor-pointer"
        >
          <svg className="w-10 h-10 transition-transform hover:scale-125 drop-shadow-2xl" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        
        <div 
          ref={scrollRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUpOrLeave}
          onMouseLeave={handleMouseUpOrLeave}
          className={`flex gap-3 md:gap-4 overflow-x-auto px-4 md:px-6 pt-1 pb-4 scrollbar-hide snap-x select-none ${isMouseDown ? 'cursor-grabbing' : 'cursor-grab'}`}
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', touchAction: 'pan-y' }}
        >
          {movies.map((movie, index) => {
            const isFav = user?.favorites?.some(f => f.slug === movie.slug);
            const isFirst = index === 0;
            const isLast = index === movies.length - 1;
            const popupPosClass = isFirst ? 'left-0 translate-x-0' : isLast ? 'right-0 left-auto translate-x-0' : 'left-1/2 -translate-x-1/2';
            const imdbRating = getMovieRating(movie);

            return (
              <div 
                key={movie._id || movie.slug} 
                className="flex-none w-[140px] sm:w-[160px] md:w-[180px] lg:w-[200px] cursor-pointer group/item flex flex-col snap-start relative select-none"
                onClick={(e) => {
                  if (isDragging) {
                    e.preventDefault();
                    return;
                  }
                  navigate(isContinueWatching ? `/watch/${movie.slug}` : `/movie/${movie.slug}`);
                }}
              >
                {/* Normal Card View */}
                <div className="aspect-[2/3] w-full bg-gray-800 relative rounded-xl overflow-hidden shadow-md group-hover/item:shadow-2xl transition-shadow">
                  {onRemoveItem && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveItem(movie.slug);
                      }}
                      className="absolute top-2 right-2 z-30 w-6 h-6 bg-black/60 hover:bg-[#E50914] text-white rounded-full flex items-center justify-center transition-colors shadow"
                      title="Xóa"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}

                  <img 
                    src={`https://img.ophim.live/uploads/movies/${movie.thumb_url}`} 
                    alt={movie.name} 
                    draggable="false"
                    className="w-full h-full object-cover group-hover/item:scale-105 transition-transform duration-300 pointer-events-none select-none"
                    onError={(e) => { e.target.src = 'https://via.placeholder.com/200x300?text=No+Image' }}
                  />

                  {/* Bottom Badge like P.Đề / Vietsub */}
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-gray-900/85 border border-gray-700 text-gray-200 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-md backdrop-blur-sm shadow-md whitespace-nowrap">
                    {movie.lang || movie.quality || 'P.Đề'}
                  </div>

                  {isContinueWatching && movie.duration > 0 && (
                    <div className="absolute bottom-0 left-0 w-full h-1 bg-gray-700 z-20">
                      <div 
                        className="h-full bg-[#E50914]" 
                        style={{ width: `${Math.min(100, (movie.currentTime / movie.duration) * 100)}%` }}
                      ></div>
                    </div>
                  )}
                </div>

                {/* Normal Card Text below poster */}
                <div className="mt-2.5 flex flex-col px-0.5 min-w-0">
                  <span 
                    title={movie.name}
                    className="font-bold text-sm sm:text-base text-white truncate block leading-snug group-hover/item:text-[#ffcc4d] transition-colors"
                  >
                    {movie.name}
                  </span>
                  <span className="text-xs sm:text-sm text-gray-400 truncate block mt-0.5 font-normal">
                    {movie.origin_name || movie.year || ''}
                  </span>
                </div>

                {/* Expanded Hover Preview Card Popup (Desktop Only) */}
                <div className={`absolute -top-6 ${popupPosClass} w-[285px] sm:w-[315px] max-w-[85vw] z-50 opacity-0 pointer-events-none md:group-hover/item:opacity-100 md:group-hover/item:pointer-events-auto transition-all duration-300 ease-out transform scale-95 md:group-hover/item:scale-100 bg-[#191d29] rounded-2xl shadow-2xl border border-gray-700/80 overflow-hidden hidden md:block`}>
                  {/* Top Backdrop Image */}
                  <div className="aspect-[16/9] w-full relative bg-gray-900 overflow-hidden">
                    <img
                      src={`https://img.ophim.live/uploads/movies/${movie.poster_url || movie.thumb_url}`}
                      alt={movie.name}
                      draggable="false"
                      className="w-full h-full object-cover pointer-events-none select-none"
                      onError={(e) => { e.target.src = `https://img.ophim.live/uploads/movies/${movie.thumb_url}` }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#191d29] via-[#191d29]/30 to-transparent"></div>

                    {/* Mute Button Mock or Remove Button */}
                    {onRemoveItem ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveItem(movie.slug);
                        }}
                        className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-black/70 hover:bg-[#E50914] border border-gray-600 flex items-center justify-center text-white transition-colors shadow"
                        title="Xóa khỏi danh sách"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    ) : (
                      <div className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-black/60 border border-gray-600 flex items-center justify-center text-gray-300">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M17 14l2-2m0 0l2-2m-2 2l2 2" />
                        </svg>
                      </div>
                    )}
                  </div>

                  {/* Card Body */}
                  <div className="p-3.5 sm:p-4 flex flex-col gap-2.5 text-left">
                    <div>
                      <h4 className="font-bold text-sm sm:text-base text-white leading-snug line-clamp-1">{movie.name}</h4>
                      <p className="text-xs text-[#ffcc4d] font-semibold mt-0.5 line-clamp-1">{movie.origin_name || ''}</p>
                    </div>

                    {/* 3 Action Buttons Row */}
                    <div className="flex items-center gap-1.5 mt-1 w-full">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/watch/${movie.slug}`);
                        }}
                        className="flex-[1.25] bg-[#ffcc4d] hover:bg-[#e6b83b] text-black font-bold text-xs py-2 px-2.5 rounded-lg flex items-center justify-center gap-1 shadow transition-transform active:scale-95 cursor-pointer whitespace-nowrap min-w-0"
                      >
                        <svg className="w-3.5 h-3.5 fill-black flex-shrink-0" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                        <span>Xem ngay</span>
                      </button>

                      <button
                        onClick={(e) => handleToggleFavorite(e, movie)}
                        className="flex-1 bg-white/10 hover:bg-white/20 border border-gray-600/80 text-white font-semibold text-xs py-2 px-2 rounded-lg flex items-center justify-center gap-1 shadow transition-transform active:scale-95 cursor-pointer whitespace-nowrap min-w-0"
                      >
                        <svg className={`w-3.5 h-3.5 flex-shrink-0 ${isFav ? 'text-red-500 fill-current' : 'text-gray-300'}`} viewBox="0 0 24 24" fill={isFav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2}>
                          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                        </svg>
                        <span>{isFav ? 'Đã thích' : 'Thích'}</span>
                      </button>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/movie/${movie.slug}`);
                        }}
                        className="flex-1 bg-white/10 hover:bg-white/20 border border-gray-600/80 text-white font-semibold text-xs py-2 px-2 rounded-lg flex items-center justify-center gap-1 shadow transition-transform active:scale-95 cursor-pointer whitespace-nowrap min-w-0"
                      >
                        <svg className="w-3.5 h-3.5 text-gray-300 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>Chi tiết</span>
                      </button>
                    </div>

                    {/* Badges Row */}
                    <div className="flex items-center gap-1.5 text-xs font-bold flex-wrap mt-1">
                      {imdbRating && (
                        <span className="border border-[#ffcc4d] text-[#ffcc4d] px-1.5 py-0.5 rounded">
                          IMDb {imdbRating}
                        </span>
                      )}
                      <span className="bg-white text-black px-1.5 py-0.5 rounded font-extrabold">
                        {movie.quality || 'HD'}
                      </span>
                      {movie.year && (
                        <span className="bg-gray-800 text-gray-300 px-1.5 py-0.5 rounded border border-gray-700">
                          {movie.year}
                        </span>
                      )}
                      {movie.episode_current && (
                        <span className="bg-gray-800 text-gray-300 px-1.5 py-0.5 rounded border border-gray-700">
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
        
        {/* Right Scroll Button */}
        <button 
          onClick={() => scroll('right')}
          className="absolute right-0 top-0 bottom-6 z-40 w-10 md:w-12 text-white hover:text-[#E50914] opacity-0 group-hover:opacity-100 transition-all duration-300 hidden md:flex items-center justify-center cursor-pointer"
        >
          <svg className="w-10 h-10 transition-transform hover:scale-125 drop-shadow-2xl" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default MovieCarousel;
