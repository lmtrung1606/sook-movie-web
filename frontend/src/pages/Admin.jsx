import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import apiClient from '../utils/apiClient';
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
  {
    key: 'dashboard',
    label: 'Tổng quan',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
      </svg>
    )
  },
  {
    key: 'users',
    label: 'Người dùng',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
      </svg>
    )
  },
  {
    key: 'rooms',
    label: 'Phòng chiếu',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z" />
      </svg>
    )
  },
];

// Admin requests will automatically send HttpOnly admin_token cookie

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

  useEffect(() => {
    const adminUser = sessionStorage.getItem('adminUsername');
    if (!adminUser) {
      navigate('/admin/login', { replace: true });
    }
  }, [navigate]);

  const handleAuthError = (err) => {
    if (err.response?.status === 401 || err.response?.status === 403) {
      sessionStorage.removeItem('adminUsername');
      toast.error('Phiên admin hết hạn, vui lòng đăng nhập lại');
      navigate('/admin/login', { replace: true });
    }
  };

  const handleLogout = async () => {
    try {
      await apiClient.post('/api/admin/logout');
    } catch (err) {
      console.error('Logout error', err);
    }
    sessionStorage.removeItem('adminUsername');
    toast.success('Đã đăng xuất Admin');
    navigate('/admin/login', { replace: true });
  };

  const fetchStats = async () => {
    try {
      const res = await apiClient.get('/api/admin/stats');
      setStats(res.data);
    } catch (err) {
      handleAuthError(err);
    }
    setLoading(false);
  };

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const res = await apiClient.get(`/api/admin/users?page=${userPage}&limit=10&search=${userSearch}`);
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
      const res = await apiClient.get('/api/admin/rooms');
      setAllRooms(res.data);
    } catch (err) {
      handleAuthError(err);
    }
    setRoomsLoading(false);
  };

  const handleDeleteUser = async (userId, username) => {
    if (!confirm(`Bạn có chắc muốn xóa user "${username}"? Hành động này không thể hoàn tác.`)) return;
    try {
      const res = await apiClient.delete(`/api/admin/users/${userId}`);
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
      const res = await apiClient.delete(`/api/admin/rooms/${roomId}`);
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
            {[1, 2, 3, 4].map(i => <div key={i} className="h-32 skeleton-shimmer rounded-xl"></div>)}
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
          <span className="text-[10px] text-gray-500 bg-gray-800 px-2 py-0.5 rounded font-mono uppercase tracking-wider">Admin Portal</span>
        </div>
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="hidden sm:flex items-center gap-2 bg-[#1a1a1a] border border-gray-800 px-3 py-1.5 rounded-full shadow-inner">
            <svg className="w-4 h-4 text-gray-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
            </svg>
            <span className="text-gray-300 text-xs font-medium tracking-wide">{adminName}</span>
          </div>

          <button
            onClick={() => { fetchStats(); if (activeTab === 'users') fetchUsers(); if (activeTab === 'rooms') fetchRooms(); }}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-[#1a1a1a] border border-gray-800 text-gray-400 hover:text-white hover:bg-gray-800 transition"
            title="Làm mới dữ liệu"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>

          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-white bg-[#c11119] hover:bg-[#9a0e14] text-xs font-bold px-4 py-1.5 rounded-full transition-colors shadow-lg shadow-[#c11119]/20 tracking-wider"
          >
            <span>ĐĂNG XUẤT</span>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-6 md:px-10 py-8">
        {/* Tabs */}
        <div className="flex gap-1 mb-8 bg-[#1a1a1a] rounded-lg p-1 w-fit border border-gray-800/50 shadow-inner">
          {TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-md text-sm font-medium transition-all ${activeTab === tab.key
                  ? 'bg-[#c11119] text-white shadow-lg shadow-[#c11119]/30'
                  : 'text-gray-500 hover:text-white hover:bg-[#333]'
                }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* ===================== TAB: DASHBOARD ===================== */}
        {activeTab === 'dashboard' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6 mb-10">
              <StatCard
                icon={<svg className="w-5 h-5 text-current" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>}
                label="Người dùng" value={stats.totalUsers} sub="Tài khoản đã đăng ký" color="red" />
              <StatCard
                icon={<svg className="w-5 h-5 text-current" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z" /></svg>}
                label="Phòng hoạt động" value={stats.totalActiveRooms} sub="Đang chiếu chung" color="green" />
              <StatCard
                icon={<svg className="w-5 h-5 text-current" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>}
                label="Xem chung" value={stats.totalOnlineUsers} sub="Người trong phòng" color="blue" />
              <StatCard
                icon={<svg className="w-5 h-5 text-current" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" /></svg>}
                label="Sảnh chờ" value={publicRoomCount} sub="Phòng công khai" color="yellow" />
              <StatCard
                icon={<svg className="w-5 h-5 text-current" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>}
                label="Xem cá nhân" value={stats.soloWatchers || 0} sub="Người đang xem Solo" color="purple" />
              <StatCard
                icon={<svg className="w-5 h-5 text-current" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>}
                label="Phim Solo" value={stats.soloMovies || 0} sub="Số phim đang phát" color="red" />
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

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-1 bg-[#1a1a1a] border border-gray-800/50 rounded-xl p-6">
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

              <div className="lg:col-span-2 bg-[#1a1a1a] border border-gray-800/50 rounded-xl p-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4">
                  <h3 className="text-white font-semibold flex items-center gap-2">
                    <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                    Lịch sử truy cập Web (7 ngày)
                  </h3>
                  <div className="flex gap-3 text-xs bg-[#0d0d0d] px-3 py-1.5 rounded-lg border border-gray-800">
                    <span className="text-gray-400">Hôm nay: <span className="text-white font-bold">{stats.visitStats?.todayTotal || 0}</span></span>
                    <span className="text-blue-400">User: <span className="font-bold">{stats.visitStats?.todayMembers || 0}</span></span>
                    <span className="text-gray-500">Khách: <span className="font-bold">{stats.visitStats?.todayGuests || 0}</span></span>
                  </div>
                </div>
                
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="text-gray-500 border-b border-gray-800">
                        <th className="pb-2 font-medium w-24">Thời gian</th>
                        <th className="pb-2 font-medium w-28">Người dùng</th>
                        <th className="pb-2 font-medium">IP / Trình duyệt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-800/50">
                      {stats.recentVisits?.slice(0, 8).map((v, i) => (
                        <tr key={i} className="hover:bg-[#222] transition">
                          <td className="py-2.5 text-gray-400 text-xs">
                            {new Date(v.visitedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                            <span className="block text-[10px] opacity-50">{new Date(v.visitedAt).toLocaleDateString('vi-VN')}</span>
                          </td>
                          <td className="py-2.5">
                            {v.username === 'Guest' ? (
                              <span className="text-gray-500 text-xs bg-gray-800/50 px-2 py-0.5 rounded border border-gray-700">Khách</span>
                            ) : (
                              <span className="text-blue-400 text-xs font-medium bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">{v.username}</span>
                            )}
                          </td>
                          <td className="py-2.5">
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className="text-gray-300 font-mono text-[11px] block bg-[#0d0d0d] w-fit px-1.5 rounded border border-gray-800">{v.ip}</span>
                              {v.location && v.location !== 'Unknown' && v.location !== 'Unknown Location' && (
                                <span className="text-[#c11119] text-[10px] bg-[#c11119]/10 px-1.5 rounded border border-[#c11119]/20 flex items-center gap-0.5">
                                  <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                  {v.location}
                                </span>
                              )}
                            </div>
                            <span className="text-gray-600 text-[10px] truncate max-w-[150px] sm:max-w-[250px] block mt-0.5" title={v.userAgent}>{v.userAgent}</span>
                          </td>
                        </tr>
                      ))}
                      {!stats.recentVisits?.length && (
                        <tr><td colSpan="3" className="text-center py-8 text-gray-600 text-sm">Chưa có dữ liệu truy cập</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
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
              <div className="relative w-full sm:w-72 group">
                <input
                  type="text"
                  placeholder="Tìm kiếm user..."
                  value={userSearch}
                  onChange={(e) => { setUserSearch(e.target.value); setUserPage(1); }}
                  className="w-full bg-[#1a1a1a] border border-gray-800 text-white pl-10 pr-4 py-2.5 rounded-lg text-sm outline-none focus:border-[#c11119] focus:ring-1 focus:ring-[#c11119] transition"
                />
                <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-[#c11119] transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>

            <div className="bg-[#1a1a1a] border border-gray-800/50 rounded-xl overflow-hidden">
              {usersLoading ? (
                <div className="p-6 space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-14 skeleton-shimmer rounded-lg"></div>)}
                </div>
              ) : users.length === 0 ? (
                <div className="text-center py-16 text-gray-600">Không tìm thấy user nào</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-800">
                        <th className="text-left text-gray-500 text-xs font-medium uppercase tracking-wider px-4 md:px-6 py-3">User</th>
                        <th className="text-left text-gray-500 text-xs font-medium uppercase tracking-wider px-4 md:px-6 py-3 hidden md:table-cell">Username</th>
                        <th className="text-left text-gray-500 text-xs font-medium uppercase tracking-wider px-4 md:px-6 py-3 hidden lg:table-cell">Ngày tạo</th>
                        <th className="text-right text-gray-500 text-xs font-medium uppercase tracking-wider px-4 md:px-6 py-3">Hành động</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u._id} className="border-b border-gray-800/50 hover:bg-[#222] transition">
                          <td className="px-4 md:px-6 py-4">
                            <div className="flex items-center gap-3">
                              <img src={u.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.username}`} alt="" className="w-9 h-9 rounded-full bg-gray-700 flex-shrink-0" />
                              <div className="min-w-0">
                                <p className="text-white text-sm font-medium truncate max-w-[120px] sm:max-w-[200px] md:max-w-none">{u.displayName || u.username}</p>
                                <p className="text-gray-600 text-xs md:hidden truncate max-w-[120px] sm:max-w-[200px]">@{u.username}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 md:px-6 py-4 text-gray-400 text-sm hidden md:table-cell">@{u.username}</td>
                          <td className="px-4 md:px-6 py-4 text-gray-500 text-sm hidden lg:table-cell">
                            {new Date(u.createdAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="px-4 md:px-6 py-4 text-right">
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
  const themeMap = {
    red: { bg: 'from-[#E50914]/10 to-[#E50914]/0', text: 'text-[#E50914]', iconBg: 'bg-[#E50914]/20', border: 'border-[#E50914]/30', shadow: 'shadow-[#E50914]/10' },
    green: { bg: 'from-green-500/10 to-green-500/0', text: 'text-green-500', iconBg: 'bg-green-500/20', border: 'border-green-500/30', shadow: 'shadow-green-500/10' },
    blue: { bg: 'from-blue-500/10 to-blue-500/0', text: 'text-blue-500', iconBg: 'bg-blue-500/20', border: 'border-blue-500/30', shadow: 'shadow-blue-500/10' },
    yellow: { bg: 'from-yellow-500/10 to-yellow-500/0', text: 'text-yellow-500', iconBg: 'bg-yellow-500/20', border: 'border-yellow-500/30', shadow: 'shadow-yellow-500/10' },
    purple: { bg: 'from-purple-500/10 to-purple-500/0', text: 'text-purple-500', iconBg: 'bg-purple-500/20', border: 'border-purple-500/30', shadow: 'shadow-purple-500/10' },
  };
  const theme = themeMap[color] || themeMap.red;

  return (
    <div className={`relative overflow-hidden bg-gradient-to-br bg-[#141414] ${theme.bg} border ${theme.border} rounded-2xl p-5 hover:scale-[1.02] transition-transform duration-300 shadow-xl ${theme.shadow} group`}>
      <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full ${theme.iconBg} blur-2xl group-hover:scale-150 transition-transform duration-700 pointer-events-none`}></div>
      <div className="flex items-start justify-between mb-4">
        <span className="text-gray-400 text-xs font-semibold uppercase tracking-widest z-10 relative">{label}</span>
        <span className={`w-8 h-8 rounded-lg bg-[#0d0d0d] border ${theme.border} flex items-center justify-center text-sm z-10 relative shadow-inner ${theme.text}`}>
          {icon}
        </span>
      </div>
      <div className="mt-2 relative z-10">
        <p className={`text-3xl md:text-4xl font-black ${theme.text} drop-shadow-md tracking-tighter`}>{value}</p>
        <p className="text-[10px] text-gray-500 mt-1 uppercase tracking-wider">{sub}</p>
      </div>
    </div>
  );
};

export default Admin;
