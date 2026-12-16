import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../utils/apiClient';
import { toast } from 'react-hot-toast';

// Import sub-components
import AdminHeader from '../components/admin/AdminHeader';
import AdminTabs from '../components/admin/AdminTabs';
import DashboardTab from '../components/admin/DashboardTab';
import UsersTab from '../components/admin/UsersTab';
import RoomsTab from '../components/admin/RoomsTab';
import BlacklistTab from '../components/admin/BlacklistTab';
import SeasonalThemeTab from '../components/admin/SeasonalThemeTab';

const Admin = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // Shared Dashboard Stats State (Because it needs interval fetching)
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authVerified, setAuthVerified] = useState(false);

  // Maintenance mode state
  const [maintenanceStatus, setMaintenanceStatus] = useState({ enabled: false, message: '' });

  // Trigger to manually refresh data in child tabs
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Verify admin session with server (not just sessionStorage)
  useEffect(() => {
    const verifyAdmin = async () => {
      try {
        const res = await apiClient.get('/api/admin/verify');
        sessionStorage.setItem('adminUsername', res.data.username);
        setAuthVerified(true);
      } catch (err) {
        sessionStorage.removeItem('adminUsername');
        navigate('/admin/login', { replace: true });
      }
    };
    verifyAdmin();
  }, [navigate]);

  const handleAuthError = useCallback((err) => {
    if (err.response?.status === 401 || err.response?.status === 403) {
      sessionStorage.removeItem('adminUsername');
      toast.error('Phiên admin hết hạn, vui lòng đăng nhập lại');
      navigate('/admin/login', { replace: true });
    }
  }, [navigate]);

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

  const fetchStats = useCallback(async () => {
    try {
      const res = await apiClient.get('/api/admin/stats');
      setStats(res.data);
    } catch (err) {
      handleAuthError(err);
    }
    setLoading(false);
  }, [handleAuthError]);

  const fetchMaintenanceStatus = useCallback(async () => {
    try {
      const res = await apiClient.get('/api/admin/maintenance');
      setMaintenanceStatus(res.data);
    } catch (err) {
      // Nếu lỗi thì giữ nguyên state
    }
  }, []);

  useEffect(() => {
    if (!authVerified) return;
    fetchStats();
    fetchMaintenanceStatus();

    // Tạm dừng polling khi tab Admin bị ẩn để không chạy query aggregate thừa trên MongoDB (REQ-OPT-008)
    const interval = setInterval(() => {
      if (!document.hidden) {
        fetchStats();
      }
    }, 15000);

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchStats();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [authVerified, fetchStats, fetchMaintenanceStatus]);

  const toggleMaintenance = async (enable, message = '') => {
    try {
      if (enable) {
        const res = await apiClient.post('/api/admin/maintenance', { message });
        setMaintenanceStatus(res.data);
        toast.success('Đã BẬT chế độ bảo trì');
      } else {
        const res = await apiClient.delete('/api/admin/maintenance');
        setMaintenanceStatus(res.data);
        toast.success('Đã TẮT chế độ bảo trì — Website đã hoạt động lại');
      }
    } catch (err) {
      handleAuthError(err);
      toast.error('Lỗi khi thay đổi chế độ bảo trì');
    }
  };

  const handleRefresh = () => {
    fetchStats();
    fetchMaintenanceStatus();
    setRefreshTrigger(prev => prev + 1);
  };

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

  const adminName = sessionStorage.getItem('adminUsername') || 'Admin';

  return (
    <div className="min-h-screen bg-[#0d0d0d] text-white">
      <AdminHeader 
        adminName={adminName} 
        onRefresh={handleRefresh} 
        onLogout={handleLogout}
        maintenanceStatus={maintenanceStatus}
        onToggleMaintenance={toggleMaintenance}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-5 sm:py-8">
        <AdminTabs activeTab={activeTab} setActiveTab={setActiveTab} />

        {activeTab === 'dashboard' && <DashboardTab stats={stats} />}
        
        {activeTab === 'users' && (
          <UsersTab 
            handleAuthError={handleAuthError} 
            refreshStats={fetchStats}
            refreshTrigger={refreshTrigger}
          />
        )}
        
        {activeTab === 'rooms' && (
          <RoomsTab 
            handleAuthError={handleAuthError}
            refreshStats={fetchStats}
            refreshTrigger={refreshTrigger}
          />
        )}
        
        {activeTab === 'blacklist' && (
          <BlacklistTab 
            handleAuthError={handleAuthError}
            refreshTrigger={refreshTrigger}
          />
        )}

        {activeTab === 'seasonal' && (
          <SeasonalThemeTab handleAuthError={handleAuthError} />
        )}
      </div>
    </div>
  );
};

export default Admin;
