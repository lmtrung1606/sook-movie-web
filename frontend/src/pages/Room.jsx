import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import socket from '../services/socket';
import VideoPlayer from '../components/VideoPlayer';
import ChatBox from '../components/ChatBox';

const Room = () => {
  const { roomId } = useParams();
  const [searchParams] = useSearchParams();
  const slug = searchParams.get('slug');
  const customUrl = searchParams.get('custom_url');

  const [videoUrl, setVideoUrl] = useState('');
  const [episodes, setEpisodes] = useState([]);
  const [currentEpIndex, setCurrentEpIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    socket.connect();
    
    socket.emit('join-room', roomId, (response) => {
      if (!response.success) {
        setError(response.message);
      }
    });

    socket.on('user-joined', (id) => {
      console.log('🟢 Đối tác đã vào phòng!');
    });

    socket.on('user-left', (id) => {
      console.log('🔴 Đối tác đã thoát phòng!');
    });

    socket.on('change-episode', (epIndex) => {
      setCurrentEpIndex(epIndex);
    });

    if (customUrl) {
      setVideoUrl(customUrl);
      setLoading(false);
    } else if (slug) {
      const fetchMovieDetail = async () => {
        try {
          const res = await axios.get(`https://ophim1.com/v1/api/phim/${slug}`);
          const eps = res.data.data.item.episodes[0].server_data;
          
          if (!eps || eps.length === 0 || !eps[0].link_m3u8) {
            setError('Phim này chưa có bản vietsub hoặc đang cập nhật, vui lòng chọn phim khác!');
          } else {
            setEpisodes(eps);
            setCurrentEpIndex(0);
          }
          setLoading(false);
        } catch (err) {
          setError('Không thể tải dữ liệu phim từ OPhim.');
          setLoading(false);
        }
      };
      fetchMovieDetail();
    }

    return () => {
      socket.disconnect(); 
    };
  }, [roomId, slug, customUrl]);

  // Update videoUrl when episodes or currentEpIndex changes
  useEffect(() => {
    if (episodes.length > 0 && currentEpIndex >= 0 && currentEpIndex < episodes.length) {
      setVideoUrl(episodes[currentEpIndex].link_m3u8);
    }
  }, [episodes, currentEpIndex]);

  const handleChangeEpisode = (idx) => {
    setCurrentEpIndex(idx);
    socket.emit('change-episode', idx);
  };

  if (error) return <div className="text-red-500 font-bold text-center mt-20 text-2xl">{error}</div>;
  if (loading) return <div className="text-white text-center mt-20 text-2xl flex items-center justify-center"><span className="animate-spin h-8 w-8 border-4 border-red-500 border-t-transparent rounded-full mr-3"></span> Đang tải phòng...</div>;

  return (
    <div className="min-h-screen bg-[#141414] p-4 md:p-6 flex flex-col xl:flex-row gap-6">
      <div className="flex-1 flex flex-col gap-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end border-b border-gray-800 pb-3">
          <div>
            <h2 className="text-3xl font-black text-white tracking-wider">
              Phòng chiếu: <span className="text-[#E50914]">{roomId}</span>
            </h2>
            <p className="text-gray-400 text-sm mt-1">Gửi link này cho bạn bè để cùng xem nhé! 🍿</p>
          </div>
          <button 
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              alert('Đã copy link phòng!');
            }}
            className="mt-3 md:mt-0 bg-gray-800 hover:bg-gray-700 text-white px-4 py-2 rounded font-semibold transition"
          >
            📋 Copy Link
          </button>
        </div>
        
        <VideoPlayer url={videoUrl} roomId={roomId} />

        {/* Bảng Chọn Tập Phim */}
        {episodes.length > 1 && (
          <div className="bg-black/50 rounded-xl border border-gray-800 p-5 shadow-2xl">
            <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <span className="w-1 h-6 bg-[#E50914] rounded-full"></span> Chọn Tập Phim
            </h3>
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2 max-h-[200px] overflow-y-auto scrollbar-thin pr-2">
              {episodes.map((ep, idx) => (
                <button
                  key={idx}
                  onClick={() => handleChangeEpisode(idx)}
                  className={`py-2 px-1 rounded font-bold text-sm transition-all duration-300 ${
                    currentEpIndex === idx 
                    ? 'bg-[#E50914] text-white shadow-lg shadow-red-900/50 scale-105' 
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-600 hover:text-white'
                  }`}
                >
                  {ep.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="w-full xl:w-[400px] bg-black/60 rounded-xl border border-gray-800 p-4 h-[600px] xl:h-[calc(100vh-48px)] flex flex-col shadow-2xl backdrop-blur-sm">
        <div className="flex justify-between items-center mb-4 border-b border-gray-800 pb-3">
          <h3 className="text-xl font-bold text-white tracking-wide">Trò chuyện</h3>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">Trạng thái</span>
            <span className="flex h-3 w-3 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
            </span>
          </div>
        </div>
        <ChatBox roomId={roomId} />
      </div>
    </div>
  );
};

export default Room;
