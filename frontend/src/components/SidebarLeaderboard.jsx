import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { getMovieImageUrl } from '../utils/imageHelper';

const SidebarLeaderboard = ({ movies: externalMovies, loading: externalLoading }) => {
  const [fetchedMovies, setFetchedMovies] = useState([]);
  const [internalLoading, setInternalLoading] = useState(externalMovies === undefined);
  const navigate = useNavigate();

  useEffect(() => {
    // Nếu cha (Home.jsx) đã truyền sẵn danh sách phim trending đã lọc Blacklist -> không gọi trùng API nữa (REQ-OPT-009)
    if (externalMovies !== undefined) {
      setInternalLoading(false);
      return;
    }

    const fetchTopMovies = async () => {
      try {
        const res = await axios.get('https://phimapi.com/v1/api/danh-sach/phim-moi-cap-nhat?sortField=view&sortType=desc&limit=10');
        // If API doesn't support limit properly, just slice it
        const movies = res.data.data.items || [];
        setFetchedMovies(movies.slice(0, 10));
      } catch (error) {
        console.error("Error fetching top movies:", error);
      }
      setInternalLoading(false);
    };
    fetchTopMovies();
  }, [externalMovies]);

  const loading = externalMovies !== undefined ? Boolean(externalLoading) : internalLoading;
  const topMovies = externalMovies !== undefined ? externalMovies.slice(0, 10) : fetchedMovies;

  if (loading) {
    return (
      <div className="w-full bg-[#181818] rounded-xl p-4 border border-gray-800">
        <h3 className="text-base md:text-lg font-bold text-white mb-4 uppercase tracking-wider flex items-center gap-2 whitespace-nowrap">
          <svg className="w-5 h-5 text-[#E50914]" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
          Bảng Xếp Hạng
        </h3>
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex gap-3 h-20 w-full skeleton-shimmer rounded"></div>
          ))}
        </div>
      </div>
    );
  }

  if (topMovies.length === 0) return null;

  return (
    <div className="w-full bg-[#181818] rounded-xl p-4 md:p-5 border border-gray-800 shadow-2xl">
      <h3 className="text-base md:text-lg font-bold text-white mb-5 uppercase tracking-wider flex items-center gap-2 whitespace-nowrap">
        <svg className="w-5 h-5 text-[#E50914]" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
        Bảng Xếp Hạng Lượt Xem
      </h3>
      
      <div className="flex flex-col gap-4">
        {topMovies.map((movie, index) => (
          <div 
            key={movie._id} 
            className="group flex items-center gap-3 md:gap-4 cursor-pointer p-2 -mx-2 rounded-lg hover:bg-[#252525] transition-colors"
            onClick={() => navigate(`/movie/${movie.slug}`)}
          >
            {/* Number */}
            <div className={`text-4xl md:text-5xl font-black w-10 md:w-12 text-center flex-shrink-0 drop-shadow-md tracking-tighter
              ${index === 0 ? 'text-[#E50914]' : 
                index === 1 ? 'text-[#FF4500]' : 
                index === 2 ? 'text-[#FFA500]' : 'text-gray-600'} 
              group-hover:scale-110 transition-transform`}
              style={index < 3 ? {} : { WebkitTextStroke: '1px #666', color: 'transparent' }}
            >
              {index + 1}
            </div>
            
            {/* Thumbnail */}
            <div className="w-12 h-16 md:w-14 md:h-20 bg-gray-800 rounded flex-shrink-0 overflow-hidden shadow-lg relative">
               <img 
                 src={getMovieImageUrl(movie.thumb_url)} 
                 alt={movie.name} 
                 loading="lazy"
                 decoding="async"
                 className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                 onError={(e) => { e.target.src = 'https://via.placeholder.com/60x80?text=No+Img' }}
               />
               {/* Overlay view */}
               <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
               </div>
            </div>
            
            {/* Info */}
            <div className="flex flex-col min-w-0 relative">
              <span 
                title={movie.name} 
                className="font-bold text-sm md:text-base text-gray-200 group-hover:text-white truncate leading-snug"
              >
                {movie.name}
              </span>
              {/* Floating full name tooltip on item hover (Desktop Only) */}
              <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-1 opacity-0 pointer-events-none md:group-hover:opacity-100 transition-all duration-200 z-50 w-max max-w-[220px] bg-[#1f1f1f] text-white text-xs font-semibold p-2.5 rounded-lg shadow-2xl border border-gray-700 text-center whitespace-normal break-words hidden md:block">
                {movie.name}
                <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-[#1f1f1f]"></div>
              </div>
              <span className="text-xs text-gray-500 line-clamp-1 mt-1">{movie.origin_name || ''}</span>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-[10px] md:text-xs text-[#46d369] font-bold border border-[#46d369]/30 bg-[#46d369]/10 px-1 rounded">{movie.quality || 'HD'}</span>
                <span className="text-[10px] md:text-xs text-gray-400">{movie.year}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default SidebarLeaderboard;
