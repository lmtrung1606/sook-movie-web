import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import Hls from 'hls.js';
import socket from '../services/socket';

window.Hls = Hls;

const Watch = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [movie, setMovie] = useState(null);
  const [episodes, setEpisodes] = useState([]);
  const [currentEpIndex, setCurrentEpIndex] = useState(0);
  const [videoUrl, setVideoUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const videoRef = React.useRef(null);
  const hlsRef = React.useRef(null);
  const savedTimeRef = React.useRef(0);

  useEffect(() => {
    const fetchMovie = async () => {
      try {
        const res = await axios.get(`https://ophim1.com/v1/api/phim/${slug}`);
        const item = res.data.data.item;
        setMovie(item);

        const eps = item.episodes?.[0]?.server_data || [];
        if (!eps.length || !eps[0].link_m3u8) {
          setError('Phim này chưa có bản vietsub hoặc đang cập nhật.');
        } else {
          setEpisodes(eps);
          // Check history
          try {
            const historyStr = localStorage.getItem('watchHistory');
            const history = historyStr ? JSON.parse(historyStr) : [];
            const saved = history.find(h => h.slug === slug);
            if (saved) {
              setCurrentEpIndex(saved.episodeIndex || 0);
              const targetEpUrl = eps[saved.episodeIndex || 0]?.link_m3u8 || eps[0].link_m3u8;
              setVideoUrl(targetEpUrl);
              savedTimeRef.current = saved.currentTime || 0;
            } else {
              setVideoUrl(eps[0].link_m3u8);
            }
          } catch(e) {
             setVideoUrl(eps[0].link_m3u8);
          }
        }
      } catch (err) {
        setError('Không thể tải dữ liệu phim.');
      }
      setLoading(false);
    };
    fetchMovie();
    
    // Kết nối socket để báo cho admin biết có người đang xem solo
    socket.connect();
    socket.emit('join-solo-watch', slug);

    return () => {
      // Disconnect socket khi rời khỏi trang Watch
      socket.disconnect();
    };
  }, [slug]);

  // HLS player
  useEffect(() => {
    if (!videoUrl || !videoRef.current) return;
    
    if (hlsRef.current) {
      hlsRef.current.destroy();
    }

    if (Hls.isSupported()) {
      const hls = new Hls();
      hls.loadSource(videoUrl);
      hls.attachMedia(videoRef.current);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (savedTimeRef.current > 0 && videoRef.current) {
          videoRef.current.currentTime = savedTimeRef.current;
          savedTimeRef.current = 0; // reset sau khi tua
        }
      });
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) setError('Lỗi tải video. Có thể do nhà mạng chặn nguồn phim.');
      });
      hlsRef.current = hls;
    } else if (videoRef.current.canPlayType('application/vnd.apple.mpegurl')) {
      videoRef.current.src = videoUrl;
      videoRef.current.addEventListener('loadedmetadata', () => {
        if (savedTimeRef.current > 0) {
          videoRef.current.currentTime = savedTimeRef.current;
          savedTimeRef.current = 0;
        }
      });
    }

    return () => {
      if (hlsRef.current) hlsRef.current.destroy();
    };
  }, [videoUrl]);

  // Lưu lịch sử xem phim
  useEffect(() => {
    if (!movie) return;

    const saveHistory = () => {
      if (!videoRef.current) return;
      const time = videoRef.current.currentTime;
      if (time < 10) return; // Không lưu nếu xem dưới 10s

      const historyItem = {
        slug: movie.slug,
        name: movie.name,
        thumb_url: movie.thumb_url,
        episodeIndex: currentEpIndex,
        episodeName: episodes[currentEpIndex]?.name || '',
        currentTime: time,
        duration: videoRef.current.duration || 0,
        updatedAt: Date.now()
      };

      try {
        const historyStr = localStorage.getItem('watchHistory');
        let history = historyStr ? JSON.parse(historyStr) : [];
        history = history.filter(h => h.slug !== movie.slug);
        history.unshift(historyItem);
        history = history.slice(0, 20); // Lưu tối đa 20 phim gần nhất
        localStorage.setItem('watchHistory', JSON.stringify(history));
      } catch (e) {
        console.error('Failed to save history', e);
      }
    };

    const interval = setInterval(saveHistory, 10000); // Save mỗi 10s
    return () => {
      clearInterval(interval);
      saveHistory(); // Lần cuối trước khi thoát
    };
  }, [movie, currentEpIndex, episodes]);

  const handleChangeEpisode = (idx) => {
    setCurrentEpIndex(idx);
    setVideoUrl(episodes[idx].link_m3u8);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex flex-col">
        <div className="h-14 bg-black/90 border-b border-gray-900"></div>
        <div className="flex-1 skeleton-shimmer"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-500 text-xl mb-4">{error}</p>
          <button onClick={() => navigate(-1)} className="text-gray-400 hover:text-white transition">← Quay lại</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      {/* Top bar — Netflix watch style */}
      <div className="bg-black/90 backdrop-blur-sm px-4 md:px-6 py-3 flex items-center justify-between border-b border-gray-900/50 z-50">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="text-gray-400 hover:text-white transition text-xl">←</button>
          <div className="hidden sm:block">
            <p className="text-white text-sm font-semibold truncate max-w-md">{movie?.name}</p>
            {episodes.length > 1 && (
              <p className="text-gray-500 text-xs">{episodes[currentEpIndex]?.name}</p>
            )}
          </div>
        </div>
        <Link to="/"><img src="/logo.png" alt="SOOK Logo" className="h-8 md:h-10 object-contain hover:opacity-80 transition" /></Link>
      </div>

      {/* Video Player — full width */}
      <div className="relative w-full aspect-video bg-black flex items-center justify-center">
        <video
          ref={videoRef}
          controls
          autoPlay
          className="w-full h-full"
        />
      </div>

      {/* Movie info + Episodes */}
      <div className="max-w-7xl mx-auto w-full px-4 md:px-6 py-6">
        {/* Movie title row */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold">{movie?.name}</h1>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-[#46d369] text-sm font-semibold">{movie?.quality}</span>
              <span className="text-gray-500 text-sm">{movie?.year}</span>
              <span className="text-gray-500 text-sm">{movie?.time}</span>
              <span className="text-gray-500 text-sm">{movie?.lang}</span>
            </div>
          </div>
          <button
            onClick={() => navigate(`/movie/${slug}`)}
            className="text-sm text-gray-400 hover:text-white bg-[#333] hover:bg-[#444] px-4 py-2 rounded transition"
          >
            👥 Xem chung với bạn bè
          </button>
        </div>

        {/* Description */}
        {movie?.content && (
          <div className="text-gray-400 text-sm leading-relaxed mb-8 line-clamp-3 max-w-4xl" dangerouslySetInnerHTML={{ __html: movie.content }}></div>
        )}

        {/* Episode selector */}
        {episodes.length > 1 && (
          <div className="border-t border-gray-800 pt-6">
            <h3 className="text-white font-semibold mb-4">Danh sách tập</h3>
            <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12 gap-2">
              {episodes.map((ep, idx) => (
                <button
                  key={idx}
                  onClick={() => handleChangeEpisode(idx)}
                  className={`py-2 px-1 rounded text-sm font-semibold transition-all ${
                    currentEpIndex === idx
                      ? 'bg-[#E50914] text-white'
                      : 'bg-[#1a1a1a] text-gray-400 hover:bg-[#333] hover:text-white'
                  }`}
                >
                  {ep.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Watch;
