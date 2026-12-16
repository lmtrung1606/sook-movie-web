import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import Hls from 'hls.js';
import socket from '../services/socket';
import { AuthContext } from '../context/AuthContext';
import { toast } from 'react-hot-toast';
import { saveOmdbRatingToCache } from '../utils/ratingHelper';
import { getMovieImageUrl } from '../utils/imageHelper';
import {
  PREFERRED_AUDIO_STORAGE_KEY,
  classifyServerAudioType,
  findPreferredServerIndex,
  findMatchingEpisodeIndex,
} from '../utils/audioHelper';
import { extractEpisodeNumber } from '../utils/srtParser';
import { sanitizeMovieHtml } from '../utils/sanitizeHtml';
import AIVoiceoverPanel from '../components/AIVoiceoverPanel';
import NetflixPlayerOverlay from '../components/NetflixPlayerOverlay';
import { fetchBlacklistWithCache } from '../utils/blacklistHelper';

window.Hls = Hls;
const SOLO_IDLE_RELEASE_MS = 15 * 60 * 1000; // 15 phút tab ẩn + tạm dừng sẽ nhả Solo Watch (REQ-SOLO-001)

const Watch = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [movie, setMovie] = useState(null);
  const [servers, setServers] = useState([]);
  const [episodes, setEpisodes] = useState([]);
  const [currentEpIndex, setCurrentEpIndex] = useState(0);
  const [currentServerIndex, setCurrentServerIndex] = useState(0);
  const [videoUrl, setVideoUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const videoRef = React.useRef(null);
  const playerContainerRef = React.useRef(null);
  const hlsRef = React.useRef(null);
  const savedTimeRef = React.useRef(0);
  const resumePlayingRef = React.useRef(false);
  const lastSyncedTimeRef = React.useRef(-1);
  const lastSyncedEpRef = React.useRef(-1);
  const soloActiveRef = React.useRef(true);
  const soloIdleTimerRef = React.useRef(null);
  const { user, syncWatchHistory } = React.useContext(AuthContext);
  const [omdbData, setOmdbData] = useState(null);
  const [preferredAudio, setPreferredAudio] = useState(() => {
    try {
      return localStorage.getItem(PREFERRED_AUDIO_STORAGE_KEY) || 'default';
    } catch {
      return 'default';
    }
  });

  // Auto-play state
  const [showNextEpPrompt, setShowNextEpPrompt] = useState(false);
  const [countdown, setCountdown] = useState(5);
  const [isPseudoFs, setIsPseudoFs] = useState(false);

  useEffect(() => {
    const fetchMovie = async () => {
      try {
        // Kiểm tra blacklist qua cache 5 phút theo userId (REQ-OPT-007)
        const activeBl = await fetchBlacklistWithCache(user?.id);
        if (activeBl?.movieSlugs?.includes(slug)) {
          navigate('/404', { replace: true });
          return;
        }

        const res = await axios.get(`https://phimapi.com/v1/api/phim/${slug}`);
        const item = res.data.data.item;

        // Kiểm tra chặn Thể loại / Quốc gia sau khi có thông tin phim
        if (activeBl) {
          const isCatBlocked = item.category?.some(c => activeBl.categorySlugs.includes(c.slug));
          const isCountryBlocked = item.country?.some(c => activeBl.countrySlugs.includes(c.slug));
          if (isCatBlocked || isCountryBlocked) {
            navigate('/404', { replace: true });
            return;
          }
        }

        setMovie(item);

        const allServers = item.episodes;
        if (!allServers || !allServers.length || !allServers[0].server_data || !allServers[0].server_data.length) {
          setError('Phim này chưa có bản vietsub hoặc đang cập nhật.');
        } else {
          setServers(allServers);
          let savedPref = 'default';
          try {
            savedPref = localStorage.getItem(PREFERRED_AUDIO_STORAGE_KEY) || 'default';
          } catch {}
          const initialServerIdx = findPreferredServerIndex(allServers, savedPref);
          const initialEpisodes = allServers[initialServerIdx]?.server_data || allServers[0].server_data;
          setEpisodes(initialEpisodes);
          let targetEpIndex = 0;
          let targetEpUrl = initialEpisodes[0]?.link_m3u8 || allServers[0].server_data[0].link_m3u8;

          // Check history
          try {
            let saved = null;
            if (user && user.watchHistory && user.watchHistory.length > 0) {
               // Get from DB
               saved = user.watchHistory.find(h => h.slug === slug);
               // Also check local storage in case local is newer (offline mode)
               const localStr = localStorage.getItem(`watchHistory_${user.username}`);
               if (localStr) {
                 const localHistory = JSON.parse(localStr);
                 const localSaved = localHistory.find(h => h.slug === slug);
                 if (localSaved && localSaved.updatedAt > new Date(saved?.updatedAt || 0).getTime()) {
                   saved = localSaved;
                 }
               }
            } else if (user) {
               const historyStr = localStorage.getItem(`watchHistory_${user.username}`);
               if (historyStr) {
                 saved = JSON.parse(historyStr).find(h => h.slug === slug);
               }
            }

            if (saved) {
              const rawSavedIdx = saved.episodeIndex || 0;
              targetEpIndex = rawSavedIdx >= 0 && rawSavedIdx < initialEpisodes.length ? rawSavedIdx : 0;
              targetEpUrl = initialEpisodes[targetEpIndex]?.link_m3u8 || initialEpisodes[0]?.link_m3u8;
              savedTimeRef.current = saved.time || saved.currentTime || 0; // DB uses 'time', local uses 'currentTime'
            }
          } catch (e) {
            console.error('Error loading history:', e);
          }

          setCurrentEpIndex(targetEpIndex);
          setCurrentServerIndex(initialServerIdx);
          setVideoUrl(targetEpUrl);
        }
      } catch (err) {
        setError('Không thể tải dữ liệu phim.');
      }
      setLoading(false);
    };
    fetchMovie();

    // Kết nối socket để báo cho admin biết có người đang xem solo, tự đăng ký lại khi reconnect (REQ-SOLO-001)
    soloActiveRef.current = true;
    const emitJoinSolo = () => {
      if (!soloActiveRef.current) return;
      socket.emit('join-solo-watch', slug, (res) => {
        if (res && res.success === false) {
          alert(res.message || 'Phim này đã bị cấm.');
          navigate('/');
        }
      });
    };

    socket.on('connect', emitJoinSolo);
    if (socket.connected) {
      emitJoinSolo();
    } else {
      socket.connect();
    }

    return () => {
      if (soloIdleTimerRef.current) {
        clearTimeout(soloIdleTimerRef.current);
        soloIdleTimerRef.current = null;
      }
      if (socket.connected) {
        socket.emit('leave-solo-watch');
      }
      socket.off('connect', emitJoinSolo);
      socket.disconnect();
    };
  }, [slug]);

  // Fetch OMDB data for IMDB Rating and Cast
  useEffect(() => {
    if (!movie) return;
    const fetchOmdb = async () => {
      try {
        const query = movie.origin_name || movie.name;
        const res = await axios.get(`https://www.omdbapi.com/?apikey=b6003d8a&t=${encodeURIComponent(query)}`);
        if (res.data && res.data.Response === "True") {
          setOmdbData(res.data);
          if (res.data.imdbRating && res.data.imdbRating !== 'N/A') {
            saveOmdbRatingToCache(movie.slug, res.data.imdbRating);
          }
        }
      } catch (e) {
        console.error('Failed to fetch OMDB data', e);
      }
    };
    fetchOmdb();
  }, [movie]);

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
        if (resumePlayingRef.current && videoRef.current) {
          resumePlayingRef.current = false;
          videoRef.current.play().catch(() => {});
        }
      });
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) setError('Lỗi tải video. Có thể do nhà mạng chặn nguồn phim.');
      });
      hlsRef.current = hls;
    } else if (videoRef.current.canPlayType('application/vnd.apple.mpegurl')) {
      videoRef.current.src = videoUrl;
      videoRef.current.addEventListener('loadedmetadata', () => {
        if (savedTimeRef.current > 0 && videoRef.current) {
          videoRef.current.currentTime = savedTimeRef.current;
          savedTimeRef.current = 0;
        }
        if (resumePlayingRef.current && videoRef.current) {
          resumePlayingRef.current = false;
          videoRef.current.play().catch(() => {});
        }
      }, { once: true });
    }

    return () => {
      if (hlsRef.current) hlsRef.current.destroy();
    };
  }, [videoUrl]);

  // Lưu lịch sử xem phim
  useEffect(() => {
    if (!videoRef.current || !movie) return;

    const saveLocalHistory = () => {
        if (!user || !videoRef.current) return;
        const time = videoRef.current.currentTime;
        if (time < 10) return;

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
          const historyKey = `watchHistory_${user.username}`;
          const historyStr = localStorage.getItem(historyKey);
          let history = historyStr ? JSON.parse(historyStr) : [];
          history = history.filter(h => h.slug !== movie.slug);
          history.unshift(historyItem);
          history = history.slice(0, 20); // Lưu tối đa 20 phim gần nhất
          localStorage.setItem(historyKey, JSON.stringify(history));
        } catch (e) {
          console.error('Failed to save local history', e);
        }
      };

      const syncRemoteHistory = (force = false, useKeepAlive = false) => {
        if (!user || !videoRef.current) return;
        const rawTime = videoRef.current.currentTime;
        if (!Number.isFinite(rawTime) || rawTime < 10) return;

        const roundedTime = Math.floor(rawTime);
        const minDelta = force ? 5 : 15;

        if (!force && videoRef.current.paused) return;
        if (
          lastSyncedEpRef.current === currentEpIndex &&
          Math.abs(roundedTime - lastSyncedTimeRef.current) < minDelta
        ) {
          return;
        }

        lastSyncedEpRef.current = currentEpIndex;
        lastSyncedTimeRef.current = roundedTime;

        const rawDuration = videoRef.current.duration;
        const safeDuration = Number.isFinite(rawDuration) && rawDuration > 0 ? Math.floor(rawDuration) : 0;

        const payload = {
          slug: movie.slug,
          name: movie.name,
          thumb_url: movie.thumb_url,
          episodeIndex: currentEpIndex,
          episodeName: episodes[currentEpIndex]?.name || '',
          time: roundedTime,
          duration: safeDuration
        };

        if (useKeepAlive && typeof fetch === 'function') {
          fetch('/api/auth/history', {
            method: 'POST',
            credentials: 'include',
            keepalive: true,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          }).catch(() => {});
          return;
        }

        if (syncWatchHistory) {
          syncWatchHistory(payload, { silent: true }).catch(() => {});
        }
      };

      // Local-first mỗi 10s (0 tải server), đồng bộ API mỗi 60s khi video đang tiến triển — REQ-OPT-005
      const localInterval = setInterval(() => {
        if (videoRef.current && !videoRef.current.paused) {
          saveLocalHistory();
        }
      }, 10000);

      const remoteInterval = setInterval(() => {
        saveLocalHistory();
        syncRemoteHistory(false, false);
      }, 60000);

      const videoEl = videoRef.current;
      const handlePause = () => {
        saveLocalHistory();
        syncRemoteHistory(true, false);
      };
      const handleVisibilityChange = () => {
        if (document.visibilityState === 'hidden') {
          saveLocalHistory();
          syncRemoteHistory(true, true);
        }
      };
      const handlePageHide = () => {
        saveLocalHistory();
        syncRemoteHistory(true, true);
      };

      videoEl.addEventListener('pause', handlePause);
      document.addEventListener('visibilitychange', handleVisibilityChange);
      window.addEventListener('pagehide', handlePageHide);

      return () => {
        clearInterval(localInterval);
        clearInterval(remoteInterval);
        videoEl.removeEventListener('pause', handlePause);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('pagehide', handlePageHide);
        saveLocalHistory();
        syncRemoteHistory(true, false);
      };
    }, [movie, currentEpIndex, episodes, user, syncWatchHistory]);

  // Update episodes when server changes
  useEffect(() => {
    if (servers.length > 0 && currentServerIndex >= 0 && currentServerIndex < servers.length) {
      setEpisodes(servers[currentServerIndex].server_data);
    }
  }, [servers, currentServerIndex]);

  // Tự nhả Solo Watch khi hết phim cuối hoặc treo tab ẩn + tạm dừng quá 15 phút, tự nối lại khi phát tiếp (REQ-SOLO-001)
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !slug) return;

    const releaseSoloWatch = () => {
      if (!soloActiveRef.current) return;
      soloActiveRef.current = false;
      if (socket.connected) {
        socket.emit('leave-solo-watch');
      }
    };

    const resumeSoloWatchIfNeeded = () => {
      if (soloIdleTimerRef.current) {
        clearTimeout(soloIdleTimerRef.current);
        soloIdleTimerRef.current = null;
      }
      if (!soloActiveRef.current) {
        soloActiveRef.current = true;
        if (socket.connected) {
          socket.emit('join-solo-watch', slug);
        } else {
          socket.connect();
        }
      }
    };

    const evaluateIdleSoloState = () => {
      if (soloIdleTimerRef.current) {
        clearTimeout(soloIdleTimerRef.current);
        soloIdleTimerRef.current = null;
      }
      if (document.hidden && video.paused && soloActiveRef.current) {
        soloIdleTimerRef.current = setTimeout(() => {
          if (document.hidden && video.paused) {
            releaseSoloWatch();
          }
        }, SOLO_IDLE_RELEASE_MS);
      } else if (!document.hidden && !video.paused) {
        resumeSoloWatchIfNeeded();
      }
    };

    const handleEnded = () => {
      if (currentEpIndex < episodes.length - 1) {
        setShowNextEpPrompt(true);
        setCountdown(5);
      } else {
        releaseSoloWatch();
      }
    };

    video.addEventListener('ended', handleEnded);
    video.addEventListener('play', resumeSoloWatchIfNeeded);
    video.addEventListener('pause', evaluateIdleSoloState);
    document.addEventListener('visibilitychange', evaluateIdleSoloState);

    return () => {
      if (soloIdleTimerRef.current) {
        clearTimeout(soloIdleTimerRef.current);
        soloIdleTimerRef.current = null;
      }
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('play', resumeSoloWatchIfNeeded);
      video.removeEventListener('pause', evaluateIdleSoloState);
      document.removeEventListener('visibilitychange', evaluateIdleSoloState);
    };
  }, [currentEpIndex, episodes, slug]);

  // Countdown logic for auto-play
  useEffect(() => {
    let timer;
    if (showNextEpPrompt && countdown > 0) {
      timer = setInterval(() => {
        setCountdown(prev => prev - 1);
      }, 1000);
    } else if (showNextEpPrompt && countdown === 0) {
      setShowNextEpPrompt(false);
      handleChangeEpisode(currentEpIndex + 1);
    }
    return () => clearInterval(timer);
  }, [showNextEpPrompt, countdown, currentEpIndex]);

  const handleChangeEpisode = (idx) => {
    setCurrentEpIndex(idx);
    setVideoUrl(episodes[idx].link_m3u8);
    savedTimeRef.current = 0; // Reset saved time khi qua tập mới
    setShowNextEpPrompt(false);
  };

  const handleChangeServer = (idx) => {
    if (idx === currentServerIndex || !servers[idx]?.server_data?.length) return;
    const targetEpisodes = servers[idx].server_data;
    const currentPos = videoRef.current?.currentTime || 0;
    const wasPlaying = videoRef.current ? !videoRef.current.paused : true;
    const currentEpisodeObj = episodes[currentEpIndex] || null;

    const { index: matchedEpIdx, matched } = findMatchingEpisodeIndex(
      targetEpisodes,
      currentEpisodeObj,
      currentEpIndex
    );

    savedTimeRef.current = matched ? currentPos : 0;
    resumePlayingRef.current = wasPlaying;
    setCurrentServerIndex(idx);
    setEpisodes(targetEpisodes);
    setCurrentEpIndex(matchedEpIdx);
    setVideoUrl(targetEpisodes[matchedEpIdx]?.link_m3u8 || targetEpisodes[0].link_m3u8);
    setShowNextEpPrompt(false);

    if (matched) {
      toast.success(`Đã chuyển sang ${servers[idx].server_name}`);
    } else {
      toast(`Nguồn ${servers[idx].server_name} chưa cập nhật tập này, đã chuyển về tập đầu.`, {
        icon: 'ℹ️',
      });
    }
  };

  const handlePreferredAudioChange = (mode) => {
    setPreferredAudio(mode);
    try {
      localStorage.setItem(PREFERRED_AUDIO_STORAGE_KEY, mode);
    } catch {}
    if (mode !== 'default' && servers.length > 1) {
      const targetIdx = findPreferredServerIndex(servers, mode);
      if (targetIdx !== currentServerIndex) {
        handleChangeServer(targetIdx);
        return;
      }
    }
    const labelMap = {
      default: 'Mặc định (Gốc)',
      'thuyet-minh': 'Ưu tiên Thuyết Minh',
      'long-tieng': 'Ưu tiên Lồng Tiếng',
    };
    toast.success(`Đã lưu chế độ: ${labelMap[mode] || mode}`);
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

  const resolvedImdbId =
    (movie?.imdb?.id && /^tt\d+$/i.test(movie.imdb.id) ? movie.imdb.id : '') ||
    (omdbData?.imdbID && /^tt\d+$/i.test(omdbData.imdbID) ? omdbData.imdbID : '');
  const isSeriesMovie =
    movie?.type === 'series' || movie?.tmdb?.type === 'tv' || episodes.length > 1;
  const resolvedSeason = Number(movie?.tmdb?.season) || 1;
  const resolvedEpisodeNum = extractEpisodeNumber(episodes[currentEpIndex], currentEpIndex);
  const currentAudioType = classifyServerAudioType(servers[currentServerIndex]?.server_name);
  const isNativeDubActive =
    currentAudioType === 'thuyet-minh' || currentAudioType === 'long-tieng';

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      {/* Top bar — Netflix watch style (hiển thị gọn cả tên phim trên Mobile) */}
      <div className="bg-black/90 backdrop-blur-sm px-3.5 sm:px-4 md:px-6 py-2.5 sm:py-3 pt-safe-nav flex items-center justify-between gap-3 border-b border-gray-900/50 z-50">
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          <button
            onClick={() => navigate(-1)}
            aria-label="Quay lại"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-gray-300 hover:text-white transition text-xl shrink-0 cursor-pointer"
          >
            ←
          </button>
          <div className="min-w-0">
            <p className="text-white text-xs sm:text-sm font-semibold truncate max-w-[190px] sm:max-w-md">
              {movie?.name}
            </p>
            {episodes.length > 1 && (
              <p className="text-gray-400 text-[11px] sm:text-xs truncate">
                {episodes[currentEpIndex]?.name}
              </p>
            )}
          </div>
        </div>
        <Link to="/" className="shrink-0">
          <img src="/logo.png" alt="SOOK Logo" className="h-7 sm:h-8 md:h-10 object-contain hover:opacity-80 transition" />
        </Link>
      </div>

      {/* Video Player — full width with Custom Netflix Controls & Mobile Touch Gestures (REQ-PLAYER-006) */}
      <div
        ref={playerContainerRef}
        className={
          isPseudoFs
            ? 'fixed inset-0 z-[9999] w-screen h-[100dvh] bg-black flex items-center justify-center overflow-hidden'
            : 'relative w-full aspect-video bg-black flex items-center justify-center overflow-hidden'
        }
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          webkit-playsinline="true"
          className="w-full h-full object-contain"
        />

        <NetflixPlayerOverlay
          videoRef={videoRef}
          containerRef={playerContainerRef}
          title={movie?.name || ''}
          subtitle={episodes.length > 1 ? episodes[currentEpIndex]?.name || '' : ''}
          poster={movie?.thumb_url ? getMovieImageUrl(movie.thumb_url) : ''}
          allowSpeedControl={true}
          hasNextEpisode={currentEpIndex < episodes.length - 1}
          onNextEpisode={() => handleChangeEpisode(currentEpIndex + 1)}
          disabled={showNextEpPrompt}
          onPseudoFullscreenChange={setIsPseudoFs}
        />

        {/* Next Episode Prompt — co giãn vừa khít khung 16:9 trên Mobile (REQ-MOB-002) */}
        {showNextEpPrompt && (
          <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center z-40 px-4 py-3 text-center">
            <h3 className="text-base sm:text-2xl md:text-4xl font-bold text-white mb-1.5 sm:mb-4">
              Đang chuyển sang tập tiếp theo...
            </h3>
            <p className="text-gray-300 text-xs sm:text-lg mb-3.5 sm:mb-8">
              Tập {episodes[currentEpIndex + 1]?.name} sẽ bắt đầu sau {countdown} giây
            </p>
            <div className="flex items-center gap-3 sm:gap-4">
              <button
                onClick={() => handleChangeEpisode(currentEpIndex + 1)}
                className="bg-white text-[#141414] px-5 sm:px-8 py-2 sm:py-2.5 rounded-full font-bold text-sm sm:text-lg hover:bg-white/80 transition flex items-center gap-1.5 sm:gap-2 cursor-pointer"
              >
                <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                Phát ngay
              </button>
              <button
                onClick={() => setShowNextEpPrompt(false)}
                className="bg-[#6d6d6eb3] hover:bg-[#6d6d6e] text-white px-5 sm:px-8 py-2 sm:py-2.5 rounded-full font-bold text-sm sm:text-lg transition cursor-pointer"
              >
                Hủy
              </button>
            </div>
          </div>
        )}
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
            className="bg-[#6d6d6eb3] hover:bg-[#6d6d6e] text-white px-4 py-2 rounded-full text-sm font-semibold transition flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15h2v-2h-2v2zm0-4h2V7h-2v6z" /></svg>
            Xem chung
          </button>
        </div>

        {/* Description (đã làm sạch chống XSS - REQ-SEC-003) */}
        {movie?.content && (
          <div className="text-gray-400 text-sm leading-relaxed mb-8 line-clamp-3 max-w-4xl" dangerouslySetInnerHTML={{ __html: sanitizeMovieHtml(movie.content) }}></div>
        )}

        {/* OMDB Info: IMDB Rating & Cast */}
        {omdbData && (
          <div className="mb-8 flex flex-col md:flex-row gap-6 bg-[#1a1a1a]/80 p-5 rounded-lg border border-gray-800 backdrop-blur-sm max-w-4xl shadow-xl">
            {omdbData.Poster && omdbData.Poster !== 'N/A' && (
              <img src={omdbData.Poster} alt="Poster" className="w-28 md:w-32 rounded shadow-lg object-cover hidden sm:block border border-gray-700" />
            )}
            <div className="flex-1 space-y-2">
              <div className="flex items-center gap-3 mb-3">
                <div className="flex items-center gap-1 bg-[#f5c518] text-black px-2.5 py-0.5 rounded font-bold text-sm shadow">
                  ⭐ IMDB: {omdbData.imdbRating}
                </div>
                {omdbData.imdbVotes && omdbData.imdbVotes !== 'N/A' && (
                  <span className="text-gray-400 text-xs">({omdbData.imdbVotes} đánh giá)</span>
                )}
              </div>

              {omdbData.Actors && omdbData.Actors !== 'N/A' && (
                <p className="text-sm"><span className="text-gray-500 font-semibold w-20 inline-block">Diễn viên:</span> <span className="text-gray-200">{omdbData.Actors}</span></p>
              )}
              {omdbData.Director && omdbData.Director !== 'N/A' && (
                <p className="text-sm"><span className="text-gray-500 font-semibold w-20 inline-block">Đạo diễn:</span> <span className="text-gray-200">{omdbData.Director}</span></p>
              )}
              {omdbData.Genre && omdbData.Genre !== 'N/A' && (
                <p className="text-sm"><span className="text-gray-500 font-semibold w-20 inline-block">Thể loại:</span> <span className="text-gray-200">{omdbData.Genre}</span></p>
              )}
              {omdbData.Awards && omdbData.Awards !== 'N/A' && (
                <p className="text-sm"><span className="text-gray-500 font-semibold w-20 inline-block">Giải thưởng:</span> <span className="text-yellow-500">{omdbData.Awards} 🏆</span></p>
              )}
            </div>
          </div>
        )}

        {/* AI Thuyết Minh Tự Động (Beta) (REQ-DUB-007..010) */}
        <AIVoiceoverPanel
          videoRef={videoRef}
          imdbId={resolvedImdbId}
          movieQuality={movie?.quality || 'FHD'}
          isSeries={isSeriesMovie}
          seasonNumber={resolvedSeason}
          episodeNumber={resolvedEpisodeNum}
          isNativeDubActive={isNativeDubActive}
        />

        {/* Nguồn Phát & Ưu Tiên Âm Thanh — Chuẩn Netflix Obsidian (REQ-DUB-004, REQ-DUB-006, REQ-UI-NFX-003) */}
        {servers.length >= 1 && (
          <div className="rounded-xl bg-[#181818] border border-white/[0.08] p-4 md:p-5 mb-6 shadow-xl">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 mb-4">
              <div>
                <h3 className="text-white font-bold text-sm md:text-[15px] flex items-center gap-2.5">
                  <span className="w-1 h-4 bg-[#E50914] rounded-full shrink-0" />
                  <span>Nguồn Phát Âm Thanh</span>
                </h3>
                {servers.length > 1 && (
                  <p className="text-xs text-neutral-400 mt-1 pl-3.5">
                    Chuyển đổi mượt mà — tự động giữ nguyên tập phim & mốc thời gian đang xem.
                  </p>
                )}
              </div>

              <div className="inline-flex flex-wrap items-center gap-1 bg-[#111111] border border-white/[0.08] rounded-lg p-1 self-start lg:self-auto">
                <span className="text-[11px] text-neutral-400 font-medium px-2.5">
                  Tự động ưu tiên:
                </span>
                {[
                  {
                    value: 'default',
                    label: 'Mặc định',
                    icon: null,
                  },
                  {
                    value: 'thuyet-minh',
                    label: 'Thuyết Minh',
                    icon: (
                      <svg
                        className="w-3.5 h-3.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                      </svg>
                    ),
                  },
                  {
                    value: 'long-tieng',
                    label: 'Lồng Tiếng',
                    icon: (
                      <svg
                        className="w-3.5 h-3.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" />
                      </svg>
                    ),
                  },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handlePreferredAudioChange(opt.value)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                      preferredAudio === opt.value
                        ? 'bg-white text-[#141414] font-bold shadow-sm'
                        : 'text-neutral-400 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    {opt.icon}
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {servers.map((server, idx) => {
                const isSelected = currentServerIndex === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleChangeServer(idx)}
                    className={`py-2 px-4 rounded-md text-xs md:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
                      isSelected
                        ? 'bg-white text-[#141414] shadow-md border border-white'
                        : 'bg-[#111111] text-neutral-300 border border-white/[0.09] hover:bg-[#222222] hover:border-white/20 hover:text-white'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isSelected ? 'bg-[#E50914]' : 'bg-neutral-600'
                      }`}
                    />
                    <span>{server.server_name}</span>
                  </button>
                );
              })}
            </div>
          </div>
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
                  className={`py-2 px-1 rounded text-sm font-semibold transition-all ${currentEpIndex === idx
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
