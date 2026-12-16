import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import Home from './pages/Home';
import { AuthProvider } from './context/AuthContext';
import { SeasonalThemeProvider } from './context/SeasonalThemeContext';
import SeasonalCanvasOverlay from './components/seasonal/SeasonalCanvasOverlay';
import { Toaster } from 'react-hot-toast';
import apiClient from './utils/apiClient';
import socket from './services/socket';
import VietnamBadge from './components/VietnamBadge';
import DisclaimerPopup from './components/DisclaimerPopup';

// Code Splitting: Lazy load các trang phụ & trang nặng (Video Player, Chart.js)
const Room = lazy(() => import('./pages/Room'));
const MovieDetail = lazy(() => import('./pages/MovieDetail'));
const Profile = lazy(() => import('./pages/Profile'));
const Lobby = lazy(() => import('./pages/Lobby'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Admin = lazy(() => import('./pages/Admin'));
const AdminLogin = lazy(() => import('./pages/AdminLogin'));
const Watch = lazy(() => import('./pages/Watch'));
const Maintenance = lazy(() => import('./pages/Maintenance'));
const Filter = lazy(() => import('./pages/Filter'));

function PageLoader() {
  return (
    <div className="min-h-screen bg-[#141414] flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-[#E50914] border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

// Inner component cần useLocation (phải ở trong BrowserRouter)
function AppRoutes({ maintenance, maintenanceLoading, onRetry }) {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  // Admin routes luôn render bình thường, không cần chờ maintenance check
  if (isAdminRoute) {
    return (
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    );
  }

  // Chưa biết maintenance status → chờ (tránh flash trang thật rồi mới chuyển)
  if (maintenanceLoading) {
    return null;
  }

  // Nếu maintenance bật → hiển thị trang bảo trì
  if (maintenance.enabled) {
    return (
      <Suspense fallback={<PageLoader />}>
        <Maintenance message={maintenance.message} onRetry={onRetry} />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/lobby" element={<Lobby />} />
        <Route path="/movie/:slug" element={<MovieDetail />} />
        <Route path="/room/:roomId" element={<Room />} />
        <Route path="/watch/:slug" element={<Watch />} />
        <Route path="/filter" element={<Filter />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

function App() {
  const [maintenance, setMaintenance] = useState({ enabled: false, message: '' });
  const [maintenanceLoading, setMaintenanceLoading] = useState(true);

  const checkMaintenance = useCallback(() => {
    return apiClient.get('/api/admin/maintenance')
      .then(res => setMaintenance(res.data))
      .catch(() => {}) // Nếu không fetch được, giữ nguyên state
      .finally(() => setMaintenanceLoading(false));
  }, []);

  useEffect(() => {
    // Kiểm tra lần đầu khi mở web
    if (!window.location.pathname.startsWith('/admin')) {
      checkMaintenance();
    } else {
      setMaintenanceLoading(false);
    }

    // Smart Polling (REQ-OPT-008):
    // - Khi đang bảo trì: <Maintenance onRetry={checkMaintenance} /> đã tự đếm ngược 30s,
    //   nên KHÔNG tạo thêm interval trùng lặp ở App.jsx để tránh nhân đôi lượng request.
    // - Khi hoạt động bình thường: kiểm tra mỗi 60s, bỏ qua nếu tab ẩn hoặc đã có kết nối Socket.IO realtime.
    let interval = null;
    if (!maintenance.enabled) {
      interval = setInterval(() => {
        if (document.hidden) return;
        if (window.location.pathname.startsWith('/admin')) return;
        if (socket.connected) return;
        checkMaintenance();
      }, 60000);
    }

    const handleVisibilityChange = () => {
      if (!document.hidden && !window.location.pathname.startsWith('/admin')) {
        if (!socket.connected || maintenance.enabled) {
          checkMaintenance();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      if (interval) clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [checkMaintenance, maintenance.enabled]);

  // Lắng nghe event từ apiClient interceptor — phản ứng NGAY khi bất kỳ API nào bị 503 maintenance
  useEffect(() => {
    const handleMaintenanceDetected = (e) => {
      setMaintenance({ enabled: true, message: e.detail?.message || '' });
      setMaintenanceLoading(false);
    };
    window.addEventListener('maintenance-detected', handleMaintenanceDetected);
    return () => window.removeEventListener('maintenance-detected', handleMaintenanceDetected);
  }, []);

  // Lắng nghe event từ Socket.IO — cho user đang trong Room/Watch biết NGAY khi admin bật/tắt bảo trì
  useEffect(() => {
    const handleSocketMaintenance = (data) => {
      if (data.enabled) {
        setMaintenance({ enabled: true, message: data.message || '' });
      } else {
        // Admin tắt bảo trì → cho phép truy cập lại
        setMaintenance({ enabled: false, message: '' });
      }
      setMaintenanceLoading(false);
    };
    socket.on('maintenance-mode', handleSocketMaintenance);
    return () => socket.off('maintenance-mode', handleSocketMaintenance);
  }, []);

  return (
    <AuthProvider>
      <SeasonalThemeProvider>
        <BrowserRouter>
          <Toaster position="top-right" />
          <SeasonalCanvasOverlay disabled={maintenance.enabled || maintenanceLoading} />
          <VietnamBadge />
          <DisclaimerPopup />
          <AppRoutes
            maintenance={maintenance}
            maintenanceLoading={maintenanceLoading}
            onRetry={checkMaintenance}
          />
        </BrowserRouter>
      </SeasonalThemeProvider>
    </AuthProvider>
  );
}

export default App;
