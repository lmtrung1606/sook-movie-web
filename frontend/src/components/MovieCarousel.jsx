import React, { useRef, useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { getMovieImageUrl } from '../utils/imageHelper';
import { getAudioBadgeInfo } from '../utils/audioHelper';

const MovieCarousel = ({ title, movies, isContinueWatching, onRemoveItem, lightSurface = false }) => {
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
      <h3
        className={`text-lg sm:text-xl md:text-2xl font-bold mb-2 md:mb-3 px-4 md:px-6 relative z-10 ${
          lightSurface ? 'text-slate-900' : 'text-gray-100'
        }`}
      >
        {title}
      </h3>
      
      <div className="relative">
        {/* Left Scroll Button */}
        <button 
          onClick={() => scroll('left')}
          className={`absolute left-0 top-0 bottom-4 z-40 w-10 md:w-12 opacity-0 group-hover:opacity-100 transition-all duration-300 hidden md:flex items-center justify-center cursor-pointer ${
            lightSurface ? 'text-slate-800 hover:text-[#E50914]' : 'text-white hover:text-[#E50914]'
          }`}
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
          className={`flex gap-3 md:gap-4 overflow-x-auto px-4 md:px-6 pt-1 pb-4 scrollbar-hide ${isDragging ? '' : 'snap-x'} select-none ${isMouseDown ? 'cursor-grabbing' : 'cursor-grab'}`}
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', touchAction: 'pan-x pan-y', WebkitOverflowScrolling: 'touch' }}
        >
          {movies.map((movie) => {
            return (
              <div 
                key={movie._id || movie.slug} 
                className="flex-none w-[140px] sm:w-[160px] md:w-[180px] lg:w-[200px] cursor-pointer group/item flex flex-col snap-start relative select-none transition-transform duration-300 hover:scale-105 hover:z-20"
                onClick={(e) => {
                  if (isDragging) {
                    e.preventDefault();
                    return;
                  }
                  navigate(isContinueWatching ? `/watch/${movie.slug}` : `/movie/${movie.slug}`);
                }}
              >
                {/* Normal Card View */}
                <div
                  className={`aspect-[2/3] w-full relative rounded-xl overflow-hidden transition-shadow ${
                    lightSurface
                      ? 'bg-slate-200 shadow-md ring-1 ring-black/10 group-hover/item:shadow-xl'
                      : 'bg-gray-800 shadow-md group-hover/item:shadow-2xl'
                  }`}
                >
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
                    src={getMovieImageUrl(movie.thumb_url)} 
                    alt={movie.name} 
                    loading="lazy"
                    decoding="async"
                    draggable="false"
                    className="w-full h-full object-cover group-hover/item:scale-105 transition-transform duration-300 pointer-events-none select-none"
                    onError={(e) => { e.target.src = 'https://via.placeholder.com/200x300?text=No+Image' }}
                  />

                  {/* Bottom Badge like P.Đề / Vietsub */}
                  {(() => { const badge = getAudioBadgeInfo(movie.lang, movie.quality); return (
                  <div className={`absolute bottom-2 left-1/2 -translate-x-1/2 border text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-md backdrop-blur-sm shadow-md whitespace-nowrap max-w-[92%] truncate ${badge.className}`}>
                    {badge.label}
                  </div>
                  ); })()}

                  {(() => {
                    const progressTime = Number(movie.currentTime ?? movie.time ?? 0);
                    const totalDuration = Number(movie.duration || 0);
                    if (!isContinueWatching || totalDuration <= 0 || progressTime <= 0) return null;
                    return (
                      <div className="absolute bottom-0 left-0 w-full h-1 bg-gray-700 z-20">
                        <div
                          className="h-full bg-[#E50914]"
                          style={{ width: `${Math.min(100, Math.max(2, (progressTime / totalDuration) * 100))}%` }}
                        ></div>
                      </div>
                    );
                  })()}
                </div>

                {/* Normal Card Text below poster */}
                <div className="mt-2.5 flex flex-col px-0.5 min-w-0">
                  <span 
                    title={movie.name}
                    className={`font-bold text-sm sm:text-base truncate block leading-snug transition-colors ${
                      lightSurface
                        ? 'text-slate-900 group-hover/item:text-[#E50914]'
                        : 'text-white group-hover/item:text-[#ffcc4d]'
                    }`}
                  >
                    {movie.name}
                  </span>
                  <span
                    className={`text-xs sm:text-sm truncate block mt-0.5 font-normal ${
                      lightSurface ? 'text-slate-500' : 'text-gray-400'
                    }`}
                  >
                    {movie.origin_name || movie.year || ''}
                  </span>
                </div>

                
              </div>
            );
          })}
        </div>
        
        {/* Right Scroll Button */}
        <button 
          onClick={() => scroll('right')}
          className={`absolute right-0 top-0 bottom-6 z-40 w-10 md:w-12 opacity-0 group-hover:opacity-100 transition-all duration-300 hidden md:flex items-center justify-center cursor-pointer ${
            lightSurface ? 'text-slate-800 hover:text-[#E50914]' : 'text-white hover:text-[#E50914]'
          }`}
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
