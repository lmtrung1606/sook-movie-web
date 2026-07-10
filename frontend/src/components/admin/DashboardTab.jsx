import React from 'react';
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

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, Filler, ArcElement);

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

const DashboardTab = ({ stats }) => {
  if (!stats) return <div className="text-white flex items-center justify-center text-lg">Lỗi kết nối server</div>;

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

  return (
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
          <div className="h-[280px]">
            <Line data={registrationChartData} options={chartOptions} />
          </div>
        </div>
        <div className="bg-[#1a1a1a] border border-gray-800/50 rounded-xl p-6">
          <h3 className="text-white font-semibold mb-1">Phân loại phòng</h3>
          <p className="text-gray-600 text-xs mb-6">Đang hoạt động</p>
          <div className="h-[240px] flex items-center justify-center">
            <Doughnut data={doughnutData} options={doughnutOptions} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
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
      </div>
    </>
  );
};

export default DashboardTab;
