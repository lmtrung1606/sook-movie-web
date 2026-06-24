import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  ArcElement
} from 'chart.js';
import { Line, Doughnut } from 'react-chartjs-2';
import { toast } from 'react-hot-toast';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, Filler, ArcElement);

const TABS = [
  { key: 'dashboard', label: '📊 Tổng quan' },
  { key: 'users', label: '👥 Người dùng' },
  { key: 'rooms', label: '🎬 Phòng chiếu' },
];

// Helper: tạo axios instance có gắn admin token từ sessionStorage
const adminApi = () => {
  const token = sessionStorage.getItem('adminToken');
  return axios.create({
    baseURL: `${import.meta.env.VITE_API_URL}/api/admin`,
    headers: { 'x-admin-token': token }
  });
};

const Admin = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [userPage, setUserPage] = useState(1);
  const [userTotal, setUserTotal] = useState(0);
  const [userTotalPages, setUserTotalPages] = useState(1);
  const [usersLoading, setUsersLoading] = useState(false);

  const [allRooms, setAllRooms] = useState([]);
  const [roomsLoading, setRoomsLoading] = useState(false);

  // Kiểm tra admin đã login chưa
  useEffect(() => {
    const token = sessionStorage.getItem('adminToken');
    if (!token) {
      navigate('/admin/login', { replace: true });
    }
  }, [navigate]);

  const handleAuthError = (err) => {
    if (err.response?.status === 401 || err.response?.status === 403) {
      sessionStorage.removeItem('adminToken');
      sessionStorage.removeItem('adminUsername');
      toast.error('Phiên admin hết hạn, vui lòng đăng nhập lại');
      navigate('/admin/login', { replace: true });
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('adminToken');
    sessionStorage.removeItem('adminUsername');
    toast.success('Đã đăng xuất Admin');
    navigate('/admin/login', { replace: true });
  };

  const fetchStats = async () => {
    try {
      const res = await adminApi().get('/stats');
      setStats(res.data);
    } catch (err) {
      handleAuthError(err);
    }
    setLoading(false);
  };

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const res = await adminApi().get(`/users?page=${userPage}&limit=10&search=${userSearch}`);
      setUsers(res.data.users);
      setUserTotal(res.data.total);
      setUserTotalPages(res.data.totalPages);
    } catch (err) {
      handleAuthError(err);
    }
    setUsersLoading(false);
  }, [userPage, userSearch]);

  const fetchRooms = async () => {
    setRoomsLoading(true);
    try {
      const res = await adminApi().get('/rooms');
      setAllRooms(res.data);
    } catch (err) {
      handleAuthError(err);
    }
    setRoomsLoading(false);
  };

  const handleDeleteUser = async (userId, username) => {
    if (!confirm(`Bạn có chắc muốn xóa user "${username}"? Hành động này không thể hoàn tác.`)) return;
    try {
      const res = await adminApi().delete(`/users/${userId}`);
      toast.success(res.data.message);
      fetchUsers();
      fetchStats();
    } catch (err) {
      handleAuthError(err);
      toast.error('Lỗi xóa user');
    }
  };

  const handleForceCloseRoom = async (roomId) => {
    if (!confirm(`Đóng phòng "${roomId}"? Tất cả người trong phòng sẽ bị ngắt kết nối.`)) return;
    try {
      const res = await adminApi().delete(`/rooms/${roomId}`);
      toast.success(res.data.message);
      fetchRooms();
      fetchStats();
    } catch (err) {
      handleAuthError(err);
      toast.error('Lỗi đóng phòng');
    }
  };

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (activeTab === 'users') fetchUsers();
  }, [activeTab, fetchUsers]);

  useEffect(() => {
    if (activeTab === 'rooms') fetchRooms();
  }, [activeTab]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0d0d0d] text-white p-6 md:p-10">
        <div className="max-w-7xl mx-auto">
          <div className="h-10 skeleton-shimmer rounded w-64 mb-10"></div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-10">
            {[1,2,3,4].map(i => <div key={i} className="h-32 skeleton-shimmer rounded-xl"></div>)}
          </div>
          <div className="h-80 skeleton-shimmer rounded-xl"></div>
        </div>
      </div>
    );
  }

  if (!stats) return <div className="min-h-screen bg-[#0d0d0d] text-white flex items-center justify-center text-lg">Lỗi kết nối server</div>;

  // Charts
  const registrationChartData = {
    labels: stats.registrationChart.labels.map(d => {
      const date = new Date(d);
      return `${date.getDate()}/${date.getMonth() + 1}`;
    }),
    datasets: [{
      label: 'Lượt đăng ký',
      data: stats.registrationChart.data,
      borderColor: '#E50914',
      backgroundColor: 'rgba(229, 9, 20, 0.1)',
      fill: true,
      tension: 0.4,
      pointBackgroundColor: '#E50914',
      pointBorderColor: '#fff',
      pointBorderWidth: 2,
      pointRadius: 5,
      pointHoverRadius: 7
    }]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { backgroundColor: '#1a1a1a', borderColor: '#333', borderWidth: 1, padding: 12, cornerRadius: 8 } },
    scales: {
      x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#666' } },
      y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#666', stepSize: 1 } }
    }
  };

  const publicRoomCount = stats.publicRooms?.length || 0;
  const privateRoomCount = stats.totalActiveRooms - publicRoomCount;
  const doughnutData = {
    labels: ['Công khai', 'Riêng tư', 'Trống'],
    datasets: [{ data: [publicRoomCount, Math.max(0, privateRoomCount), stats.totalActiveRooms === 0 ? 1 : 0], backgroundColor: ['#E50914', '#f59e0b', '#333'], borderColor: '#0d0d0d', borderWidth: 3 }]
  };
  const doughnutOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: '#999', font: { size: 11 }, padding: 12 } } }, cutout: '70%' };

  const adminName = sessionStorage.getItem('adminUsername') || 'Admin';

  return (
    <div className="min-h-screen bg-[#0d0d0d] text-white">
      {/* Header */}
      <nav className="bg-[#0d0d0d] border-b border-gray-800/50 px-6 md:px-10 py-4 flex items-center justify-between sticky top-0 z-50 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <Link to="/"><img src="/logo.png" alt="SOOK Logo" className="h-8 md:h-10 object-contain hover:opacity-80 transition" /></Link>
          <span className="text-[10px] text-gray-500 bg-gray-800 px-2 py-0.5 rounded font-mono uppercase tracking-wider">Admin Panel</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-gray-600 text-xs hidden sm:inline">👤 {adminName}</span>
          <button onClick={() => { fetchStats(); if(activeTab === 'users') fetchUsers(); if(activeTab === 'rooms') fetchRooms(); }} className="text-gray-500 hover:text-white text-sm transition">🔄</button>
          <button onClick={handleLogout} className="text-red-500 hover:text-red-400 text-xs font-medium bg-red-500/10 hover:bg-red-500/20 px-3 py-1.5 rounded transition">
            Đăng xuất
          </button>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-6 md:px-10 py-8">
        {/* Tabs */}
        <div className="flex gap-1 mb-8 bg-[#1a1a1a] rounded-lg p-1 w-fit">
          {TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-5 py-2.5 rounded-md text-sm font-medium transition-all ${
                activeTab === tab.key
                  ? 'bg-[#E50914] text-white shadow-lg shadow-red-900/30'
                  : 'text-gray-500 hover:text-white hover:bg-[#333]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ===================== TAB: DASHBOARD ===================== */}
        {activeTab === 'dashboard' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-10">
              <StatCard icon="👥" label="Tổng người dùng" value={stats.totalUsers} sub="Tài khoản đã đăng ký" color="red" />
              <StatCard icon="🎬" label="Phòng hoạt động" value={stats.totalActiveRooms} sub="Đang chiếu chung" color="green" />
              <StatCard icon="🟢" label="Người trong phòng" value={stats.totalOnlineUsers} sub="Đang xem chung" color="blue" />
              <StatCard icon="🌐" label="Phòng công khai" value={publicRoomCount} sub="Trên Sảnh chờ" color="yellow" />
              <StatCard icon="👤" label="Đang xem Solo" value={stats.soloWatchers || 0} sub="Xem cá nhân" color="blue" />
              <StatCard icon="🎞️" label="Phim chiếu Solo" value={stats.soloMovies || 0} sub="Phim đang được xem" color="red" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
              <div className="lg:col-span-2 bg-[#1a1a1a] border border-gray-800/50 rounded-xl p-6">
                <h3 className="text-white font-semibold mb-1">Lượt đăng ký mới</h3>
                <p className="text-gray-600 text-xs mb-6">7 ngày gần nhất</p>
                <div className="h-[280px]"><Line data={registrationChartData} options={chartOptions} /></div>
              </div>
              <div className="bg-[#1a1a1a] border border-gray-800/50 rounded-xl p-6">
                <h3 className="text-white font-semibold mb-1">Phân loại phòng</h3>
                <p className="text-gray-600 text-xs mb-6">Đang hoạt động</p>
                <div className="h-[240px] flex items-center justify-center"><Doughnut data={doughnutData} options={doughnutOptions} /></div>
              </div>
            </div>

            <div className="bg-[#1a1a1a] border border-gray-800/50 rounded-xl p-6">
              <h3 className="text-white font-semibold mb-4">{stats.recentUsers.length} người dùng mới nhất</h3>
              <div className="space-y-2">
                {stats.recentUsers.map((u, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-[#222] hover:bg-[#2a2a2a] transition">
                    <img src={u.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.username}`} alt="" className="w-9 h-9 rounded-full bg-gray-700" />
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-sm font-medium truncate">{u.displayName || u.username}</p>
                      <p className="text-gray-600 text-xs">@{u.username}</p>
                    </div>
                    <span className="text-gray-600 text-xs">{new Date(u.createdAt).toLocaleDateString('vi-VN')}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ===================== TAB: USERS ===================== */}
        {activeTab === 'users' && (
          <>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-bold">Quản lý người dùng</h2>
                <p className="text-gray-600 text-sm mt-1">Tổng cộng {userTotal} tài khoản</p>
              </div>
              <div className="relative w-full sm:w-72">
                <input
                  type="text"
                  placeholder="Tìm kiếm user..."
                  value={userSearch}
                  onChange={(e) => { setUserSearch(e.target.value); setUserPage(1); }}
                  className="w-full bg-[#1a1a1a] border border-gray-800 text-white pl-10 pr-4 py-2.5 rounded-lg text-sm outline-none focus:border-[#E50914] transition"
                />
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600">🔍</span>
              </div>
            </div>

            <div className="bg-[#1a1a1a] border border-gray-800/50 rounded-xl overflow-hidden">
              {usersLoading ? (
                <div className="p-6 space-y-3">
                  {Array.from({length: 5}).map((_, i) => <div key={i} className="h-14 skeleton-shimmer rounded-lg"></div>)}
                </div>
              ) : users.length === 0 ? (
                <div className="text-center py-16 text-gray-600">Không tìm thấy user nào</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px]">
                    <thead>
                      <tr className="border-b border-gray-800">
                        <th className="text-left text-gray-500 text-xs font-medium uppercase tracking-wider px-6 py-3">User</th>
                        <th className="text-left text-gray-500 text-xs font-medium uppercase tracking-wider px-6 py-3 hidden md:table-cell">Username</th>
                        <th className="text-left text-gray-500 text-xs font-medium uppercase tracking-wider px-6 py-3 hidden lg:table-cell">Ngày tạo</th>
                        <th className="text-right text-gray-500 text-xs font-medium uppercase tracking-wider px-6 py-3">Hành động</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u._id} className="border-b border-gray-800/50 hover:bg-[#222] transition">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <img src={u.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.username}`} alt="" className="w-9 h-9 rounded-full bg-gray-700" />
                              <div>
                                <p className="text-white text-sm font-medium">{u.displayName || u.username}</p>
                                <p className="text-gray-600 text-xs md:hidden">@{u.username}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-gray-400 text-sm hidden md:table-cell">@{u.username}</td>
                          <td className="px-6 py-4 text-gray-500 text-sm hidden lg:table-cell">
                            {new Date(u.createdAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button
                              onClick={() => handleDeleteUser(u._id, u.username)}
                              className="text-red-500 hover:text-red-400 text-xs font-medium bg-red-500/10 hover:bg-red-500/20 px-3 py-1.5 rounded transition"
                            >
                              Xóa
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {userTotalPages > 1 && (
                <div className="flex items-center justify-between px-6 py-4 border-t border-gray-800">
                  <span className="text-gray-600 text-sm">Trang {userPage} / {userTotalPages}</span>
                  <div className="flex gap-2">
                    <button disabled={userPage <= 1} onClick={() => setUserPage(p => p - 1)} className="text-gray-400 hover:text-white disabled:opacity-30 text-sm px-3 py-1 rounded bg-[#333] transition">← Trước</button>
                    <button disabled={userPage >= userTotalPages} onClick={() => setUserPage(p => p + 1)} className="text-gray-400 hover:text-white disabled:opacity-30 text-sm px-3 py-1 rounded bg-[#333] transition">Sau →</button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* ===================== TAB: ROOMS ===================== */}
        {activeTab === 'rooms' && (
          <>
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-2xl font-bold">Quản lý phòng chiếu</h2>
                <p className="text-gray-600 text-sm mt-1">{allRooms.length} phòng đang hoạt động</p>
              </div>
              <button onClick={fetchRooms} className="text-gray-500 hover:text-white text-sm bg-[#333] hover:bg-[#444] px-4 py-2 rounded-lg transition">🔄 Làm mới</button>
            </div>

            {roomsLoading ? (
              <div className="space-y-3">
                {Array.from({length: 3}).map((_, i) => <div key={i} className="h-24 skeleton-shimmer rounded-xl"></div>)}
              </div>
            ) : allRooms.length === 0 ? (
              <div className="text-center py-20 bg-[#1a1a1a] rounded-xl border border-gray-800/50">
                <span className="text-4xl block mb-3">🏚️</span>
                <p className="text-gray-500 text-lg">Không có phòng nào đang mở</p>
              </div>
            ) : (
              <div className="space-y-3">
                {allRooms.map((room) => (
                  <div key={room.roomId} className="bg-[#1a1a1a] border border-gray-800/50 rounded-xl p-5 hover:border-gray-700 transition">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                      <div className="w-20 h-12 rounded-lg bg-[#333] overflow-hidden flex-shrink-0">
                        {room.moviePoster && (
                          <img src={`https://img.ophim.live/uploads/movies/${room.moviePoster}`} alt="" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none'; }} />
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
        )}
      </div>
    </div>
  );
};

const StatCard = ({ icon, label, value, sub, color }) => {
  const bgMap = { red: 'bg-[#E50914]/10', green: 'bg-green-500/10', blue: 'bg-blue-500/10', yellow: 'bg-yellow-500/10' };
  return (
    <div className="bg-[#1a1a1a] border border-gray-800/50 rounded-xl p-6 hover:border-gray-700 transition">
      <div className="flex items-center justify-between mb-4">
        <span className="text-gray-500 text-sm font-medium">{label}</span>
        <span className={`w-10 h-10 rounded-lg ${bgMap[color]} flex items-center justify-center text-lg`}>{icon}</span>
      </div>
      <p className="text-4xl font-black text-white">{value}</p>
      <p className="text-xs text-gray-600 mt-2">{sub}</p>
    </div>
  );
};

export default Admin;
