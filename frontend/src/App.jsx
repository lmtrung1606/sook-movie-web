import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { useState, useEffect, useCallback } from 'react';
import Home from './pages/Home';
import Room from './pages/Room';
import MovieDetail from './pages/MovieDetail';
import Profile from './pages/Profile';
import Lobby from './pages/Lobby';
import Login from './pages/Login';
import Register from './pages/Register';
import NotFound from './pages/NotFound';
import Admin from './pages/Admin';
import AdminLogin from './pages/AdminLogin';
import Watch from './pages/Watch';
import Maintenance from './pages/Maintenance';
import { AuthProvider } from './context/AuthContext';
import { Toaster } from 'react-hot-toast';
import { HelmetProvider } from 'react-helmet-async';
import apiClient from './utils/apiClient';

// Inner component cần useLocation (phải ở trong BrowserRouter)
function AppRoutes({ maintenance, maintenanceLoading, onRetry }) {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  // Admin routes luôn render bình thường, không cần chờ maintenance check
  if (isAdminRoute) {
    return (
      <Routes>
        <Route path="/admin" element={<Admin />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    );
  }

  // Chưa biết maintenance status → chờ (tránh flash trang thật rồi mới chuyển)
  if (maintenanceLoading) {
    return null;
  }

  // Nếu maintenance bật → hiển thị trang bảo trì
  if (maintenance.enabled) {
    return <Maintenance message={maintenance.message} onRetry={onRetry} />;
  }

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/lobby" element={<Lobby />} />
      <Route path="/movie/:slug" element={<MovieDetail />} />
      <Route path="/room/:roomId" element={<Room />} />
      <Route path="/watch/:slug" element={<Watch />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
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
    checkMaintenance();
    // Poll mỗi 30 giây để tự phát hiện khi admin tắt bảo trì
    const interval = setInterval(checkMaintenance, 30000);
    return () => clearInterval(interval);
  }, [checkMaintenance]);

  return (
    <HelmetProvider>
      <AuthProvider>
        <BrowserRouter>
          <Toaster position="top-right" />
          <AppRoutes
            maintenance={maintenance}
            maintenanceLoading={maintenanceLoading}
            onRetry={checkMaintenance}
          />
        </BrowserRouter>
      </AuthProvider>
    </HelmetProvider>
  );
}

export default App;

