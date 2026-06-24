import React, { useRef } from 'react';
import { useNavigate } from 'react-router-dom';

const MovieCarousel = ({ title, movies, isContinueWatching }) => {
  const scrollRef = useRef(null);
  const navigate = useNavigate();

  if (!movies || movies.length === 0) return null;

  const scroll = (direction) => {
    if (scrollRef.current) {
      const { scrollLeft, clientWidth } = scrollRef.current;
      const scrollTo = direction === 'left' ? scrollLeft - clientWidth + 100 : scrollLeft + clientWidth - 100;
      scrollRef.current.scrollTo({ left: scrollTo, behavior: 'smooth' });
    }
  };

  return (
    <div className="mb-8 relative group">
      <h3 className="text-xl md:text-2xl font-bold mb-4 px-4 md:px-6 text-gray-100">{title}</h3>
      
      {/* Scroll Buttons */}
      <button 
        onClick={() => scroll('left')}
        className="absolute left-0 top-1/2 -translate-y-1/2 z-40 bg-black/50 hover:bg-black/80 text-white h-full px-2 opacity-0 group-hover:opacity-100 transition-opacity hidden md:block"
      >
        &#10094;
      </button>
      
      <div 
        ref={scrollRef}
        className="flex gap-3 md:gap-4 overflow-x-auto px-4 md:px-6 pb-6 scrollbar-hide snap-x"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {movies.map((movie) => (
          <div 
            key={movie._id || movie.slug} 
            className="flex-none w-[140px] sm:w-[160px] md:w-[180px] lg:w-[200px] cursor-pointer group/item relative rounded-md overflow-hidden transition-all duration-300 transform hover:scale-105 hover:z-20 shadow-none hover:shadow-2xl hover:shadow-black snap-start"
            onClick={() => navigate(isContinueWatching ? `/watch/${movie.slug}` : `/movie/${movie.slug}`)}
          >
            <div className="aspect-[2/3] w-full bg-gray-800 relative">
              <img 
                src={`https://img.ophim.live/uploads/movies/${movie.thumb_url}`} 
                alt={movie.name} 
                className="w-full h-full object-cover"
                onError={(e) => { e.target.src = 'https://via.placeholder.com/200x300?text=No+Image' }}
              />
              
              {isContinueWatching && movie.duration > 0 && (
                <div className="absolute bottom-0 left-0 w-full h-1 bg-gray-700">
                  <div 
                    className="h-full bg-[#E50914]" 
                    style={{ width: `${Math.min(100, (movie.currentTime / movie.duration) * 100)}%` }}
                  ></div>
                </div>
              )}
            </div>
            
            <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/80 to-transparent opacity-0 group-hover/item:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3">
              <span className="font-bold text-sm text-white drop-shadow-md line-clamp-2">{movie.name}</span>
              {isContinueWatching ? (
                <span className="text-[10px] text-gray-300 mt-1">{movie.episodeName || `Tập ${movie.episodeIndex + 1}`}</span>
              ) : (
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] border border-gray-400 text-gray-300 px-1 rounded">{movie.quality || 'HD'}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      
      <button 
        onClick={() => scroll('right')}
        className="absolute right-0 top-1/2 -translate-y-1/2 z-40 bg-black/50 hover:bg-black/80 text-white h-full px-2 opacity-0 group-hover:opacity-100 transition-opacity hidden md:block"
      >
        &#10095;
      </button>
    </div>
  );
};

export default MovieCarousel;
