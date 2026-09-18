import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../utils/apiClient';
import { toast } from 'react-hot-toast';
import { getMovieImageUrl } from '../../utils/imageHelper';

const RoomsTab = ({ handleAuthError, refreshStats, refreshTrigger }) => {
  const [allRooms, setAllRooms] = useState([]);
  const [roomsLoading, setRoomsLoading] = useState(false);

  const fetchRooms = useCallback(async () => {
    setRoomsLoading(true);
    try {
      const res = await apiClient.get('/api/admin/rooms');
      setAllRooms(res.data);
    } catch (err) {
      handleAuthError(err);
    }
    setRoomsLoading(false);
  }, [handleAuthError]);

  const handleForceCloseRoom = async (roomId) => {
    if (!window.confirm(`Đóng phòng "${roomId}"? Tất cả người trong phòng sẽ bị ngắt kết nối.`)) return;
    try {
      const res = await apiClient.delete(`/api/admin/rooms/${roomId}`);
      toast.success(res.data.message);
      fetchRooms();
      if (refreshStats) refreshStats();
    } catch (err) {
      handleAuthError(err);
      toast.error('Lỗi đóng phòng');
    }
  };

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms, refreshTrigger]);

  return (
    <>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold">Quản lý phòng chiếu</h2>
          <p className="text-gray-600 text-sm mt-1">{allRooms.length} phòng đang hoạt động</p>
        </div>
        <button
          onClick={fetchRooms}
          className="flex items-center gap-2 text-gray-400 hover:text-white text-sm bg-[#1a1a1a] hover:bg-[#333] border border-gray-800 px-4 py-2 rounded-lg transition-colors shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>Làm mới</span>
        </button>
      </div>

      {roomsLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-24 skeleton-shimmer rounded-xl"></div>)}
        </div>
      ) : allRooms.length === 0 ? (
        <div className="text-center py-24 bg-[#1a1a1a] rounded-xl border border-gray-800/50 flex flex-col items-center justify-center shadow-inner">
          <div className="w-16 h-16 rounded-full bg-[#222] flex items-center justify-center mb-5 border border-gray-800 shadow-lg">
            <svg className="w-7 h-7 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
            </svg>
          </div>
          <p className="text-gray-500 text-base font-medium">Không có phòng nào đang mở</p>
        </div>
      ) : (
        <div className="space-y-3">
          {allRooms.map((room) => (
            <div key={room.roomId} className="bg-[#1a1a1a] border border-gray-800/50 rounded-xl p-5 hover:border-gray-700 transition">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <div className="w-20 h-12 rounded-lg bg-[#333] overflow-hidden flex-shrink-0">
                  {room.moviePoster && (
                    <img src={getMovieImageUrl(room.moviePoster)} alt="" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none'; }} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="text-white font-semibold text-sm truncate">{room.movieName}</h4>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${room.isPrivate ? 'bg-yellow-500/20 text-yellow-400' : 'bg-green-500/20 text-green-400'}`}>
                      {room.isPrivate ? '🔒 Private' : '🌐 Public'}
                    </span>
                  </div>
                  <p className="text-gray-600 text-xs">
                    ID: <span className="text-gray-400 font-mono">{room.roomId}</span> • Host: <span className="text-gray-400">{room.hostName}</span> • {room.clientCount}/{room.maxClients} người
                  </p>
                  {room.clients.length > 0 && (
                    <p className="text-gray-600 text-xs mt-1">
                      👤 {room.clients.map(c => c.displayName || c.username || 'Ẩn danh').join(', ')}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => handleForceCloseRoom(room.roomId)}
                  className="text-red-500 hover:text-red-400 text-xs font-medium bg-red-500/10 hover:bg-red-500/20 px-4 py-2 rounded-lg transition flex-shrink-0"
                >
                  ⛔ Đóng phòng
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
};

export default RoomsTab;
