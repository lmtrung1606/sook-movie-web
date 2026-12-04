import React, { useRef, useEffect, useState, useCallback } from 'react';
import ReactPlayer from 'react-player';
import socket from '../services/socket';
import Hls from 'hls.js';

// Gắn Hls vào window để react-player dùng luôn bản local, không tải từ CDN (tránh bị nhà mạng VN chặn jsdelivr)
window.Hls = Hls;

const VideoPlayer = ({ url, pendingSeekTimeRef, externalVideoRef }) => {
  const playerRef = useRef(null);
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [bufferingMsg, setBufferingMsg] = useState('');
  const isProgrammatic = useRef(false);
  const isRestoringSeekRef = useRef(false);
  const playingRef = useRef(false);
  const keySeekDebounceRef = useRef(null);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  const setVideoElementRef = useCallback(
    (node) => {
      videoRef.current = node;
      if (externalVideoRef && typeof externalVideoRef === 'object') {
        externalVideoRef.current = node;
      }
    },
    [externalVideoRef]
  );

  const cleanUrl = url ? url.trim() : '';
  const isHls = cleanUrl.includes('.m3u8');


  // Socket logic
  useEffect(() => {
    const onPlay = (time) => {
      isProgrammatic.current = true;
      setPlaying(true);
      
      const myTime = isHls ? videoRef.current?.currentTime : playerRef.current?.getCurrentTime();
      if (myTime !== undefined && Math.abs(myTime - time) > 1) { 
        if (isHls && videoRef.current) {
          videoRef.current.currentTime = time;
        } else if (playerRef.current) {
          playerRef.current.seekTo(time, 'seconds');
        }
      }
    };

    const onPause = () => {
      isProgrammatic.current = true;
      setPlaying(false);
    };

    const onSeek = (time) => {
      isProgrammatic.current = true;
      if (isHls && videoRef.current) {
        videoRef.current.currentTime = time;
      } else if (playerRef.current) {
        playerRef.current.seekTo(time, 'seconds');
      }
    };

    const onBuffering = (userId) => {
      if (userId !== socket.id) {
        setBufferingMsg('Bạn kia đang load video, chờ chút nhé...');
        setPlaying(false);
      }
    };

    const onBufferingEnd = (userId) => {
      if (userId !== socket.id) {
        setBufferingMsg('');
        setPlaying(true);
      }
    };

    socket.on('play', onPlay);
    socket.on('pause', onPause);
    socket.on('seek', onSeek);
    socket.on('partner-buffering', onBuffering);
    socket.on('partner-buffering-complete', onBufferingEnd);

    return () => {
      socket.off('play', onPlay);
      socket.off('pause', onPause);
      socket.off('seek', onSeek);
      socket.off('partner-buffering', onBuffering);
      socket.off('partner-buffering-complete', onBufferingEnd);
    };
  }, [isHls]);

  // Sync state to native video
  useEffect(() => {
    if (isHls && videoRef.current) {
      if (playing) {
        videoRef.current.play().catch(e => console.error("Play error:", e));
      } else {
        videoRef.current.pause();
      }
    }
  }, [playing, isHls]);

  // Init HLS
  useEffect(() => {
    let hls;
    const applyPendingSeek = () => {
      if (pendingSeekTimeRef?.current > 0 && videoRef.current) {
        const targetTime = pendingSeekTimeRef.current;
        pendingSeekTimeRef.current = 0;
        isRestoringSeekRef.current = true;
        videoRef.current.currentTime = targetTime;
      }
      if (playingRef.current && videoRef.current) {
        isProgrammatic.current = true;
        videoRef.current.play().catch((e) => console.error("Play error:", e));
      }
    };

    if (isHls && cleanUrl && videoRef.current) {
      if (Hls.isSupported()) {
        hls = new Hls();
        hls.loadSource(cleanUrl);
        hls.attachMedia(videoRef.current);
        hls.on(Hls.Events.MANIFEST_PARSED, applyPendingSeek);
        hls.on(Hls.Events.ERROR, (event, data) => {
          if (data.fatal) {
            console.error("Lỗi HLS:", data);
            setBufferingMsg('Lỗi mạng: Không thể tải phim từ máy chủ (Có thể do nhà mạng chặn).');
          }
        });
      } else if (videoRef.current.canPlayType('application/vnd.apple.mpegurl')) {
        videoRef.current.src = cleanUrl;
        videoRef.current.addEventListener('loadedmetadata', applyPendingSeek, { once: true });
      }
    }
    return () => {
      if (hls) hls.destroy();
    };
  }, [cleanUrl, isHls, pendingSeekTimeRef]);

  // Keyboard seek shortcuts (<, >, ArrowLeft, ArrowRight, comma, period)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const active = document.activeElement;
      if (
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          active.isContentEditable)
      ) {
        return;
      }

      const isRewind = e.key === '<' || e.key === ',' || e.code === 'ArrowLeft';
      const isForward = e.key === '>' || e.key === '.' || e.code === 'ArrowRight';

      if (isRewind || isForward) {
        e.preventDefault();

        const currentTime = isHls
          ? videoRef.current?.currentTime
          : playerRef.current?.getCurrentTime();

        if (currentTime === undefined || currentTime === null || isNaN(currentTime)) return;

        let newTime = currentTime;
        if (isRewind) {
          newTime = Math.max(0, currentTime - 10);
        } else if (isForward) {
          const duration = isHls
            ? videoRef.current?.duration
            : playerRef.current?.getDuration();
          newTime = duration && !isNaN(duration) ? Math.min(duration, currentTime + 10) : currentTime + 10;
        }

        if (isHls && videoRef.current) {
          videoRef.current.currentTime = newTime;
        } else if (playerRef.current) {
          playerRef.current.seekTo(newTime, 'seconds');
        }

        // Debounce 250ms khi giữ phím mũi tên để không spam hàng chục sự kiện seek/giây (REQ-OPT-002)
        if (keySeekDebounceRef.current) {
          clearTimeout(keySeekDebounceRef.current);
        }
        keySeekDebounceRef.current = setTimeout(() => {
          socket.emit('seek', newTime);
          keySeekDebounceRef.current = null;
        }, 250);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (keySeekDebounceRef.current) {
        clearTimeout(keySeekDebounceRef.current);
      }
    };
  }, [isHls]);

  const handlePlay = () => {
    if (isProgrammatic.current) {
      isProgrammatic.current = false;
      return;
    }
    setPlaying(true);
    const time = isHls ? videoRef.current?.currentTime : playerRef.current?.getCurrentTime();
    socket.emit('play', time || 0);
  };

  const handlePause = () => {
    if (isProgrammatic.current) {
      isProgrammatic.current = false;
      return;
    }
    setPlaying(false);
    socket.emit('pause');
  };

  const handleSeek = (e) => {
    if (isRestoringSeekRef.current) {
      isRestoringSeekRef.current = false;
      return;
    }
    if (isProgrammatic.current) return;
    const time = isHls ? e.target.currentTime : e;
    socket.emit('seek', time);
  };

  // Debounce buffering emit: chỉ gửi socket sau 500ms không có thêm event nào
  // Tránh gửi hàng loạt 'buffering' liên tiếp khi video đang load
  const bufferDebounceRef = useRef(null);

  const handleBuffer = useCallback(() => {
    if (bufferDebounceRef.current) return; // Đã đang chờ, bỏ qua
    bufferDebounceRef.current = setTimeout(() => {
      socket.emit('buffering');
      bufferDebounceRef.current = null;
    }, 500);
  }, []);

  const handleBufferEnd = useCallback(() => {
    // Hủy debounce nếu video đã resume trước khi 500ms
    if (bufferDebounceRef.current) {
      clearTimeout(bufferDebounceRef.current);
      bufferDebounceRef.current = null;
    }
    socket.emit('buffering-complete');
  }, []);

  return (
    <div className="relative w-full aspect-video bg-black rounded-xl overflow-hidden shadow-2xl border border-gray-800">
      {bufferingMsg && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-black/80 text-white px-6 py-3 rounded-full flex items-center gap-3 z-50">
          <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>
          {bufferingMsg}
        </div>
      )}


      {isHls ? (
        <video
          ref={setVideoElementRef}
          controls
          className="w-full h-full"
          onPlay={handlePlay}
          onPause={handlePause}
          onSeeked={handleSeek}
          onWaiting={handleBuffer}
          onPlaying={handleBufferEnd}
        />
      ) : (
        <ReactPlayer
          ref={playerRef}
          url={cleanUrl}
          playing={playing}
          controls={true}
          width="100%"
          height="100%"
          onReady={() => {
            if (pendingSeekTimeRef?.current > 0 && playerRef.current) {
              const targetTime = pendingSeekTimeRef.current;
              pendingSeekTimeRef.current = 0;
              isRestoringSeekRef.current = true;
              playerRef.current.seekTo(targetTime, 'seconds');
            }
          }}
          onPlay={handlePlay}
          onPause={handlePause}
          onSeek={handleSeek}
          onBuffer={handleBuffer}
          onBufferEnd={handleBufferEnd}
          onError={(err) => {
            console.error("Lỗi ReactPlayer:", err);
            setBufferingMsg('Lỗi phát YouTube/MP4. Vui lòng thử link khác.');
          }}
        />
      )}
    </div>
  );
};

export default VideoPlayer;
