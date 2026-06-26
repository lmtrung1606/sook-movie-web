import { useEffect, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import apiClient from '../utils/apiClient';

const VisitorTracker = () => {
  const { user } = useContext(AuthContext);

  useEffect(() => {
    // Lấy hoặc tạo Device ID duy nhất cho trình duyệt này
    let deviceId = localStorage.getItem('deviceId');
    if (!deviceId) {
      deviceId = Math.random().toString(36).substring(2) + Date.now().toString(36);
      localStorage.setItem('deviceId', deviceId);
    }

    // Chống spam: Dùng sessionStorage để chỉ track 1 lần mỗi phiên
    const tracked = sessionStorage.getItem('visited');
    if (tracked) return;

    const trackVisit = async () => {
      // Khóa ngay lập tức để tránh lỗi gọi 2 lần liên tiếp do React Strict Mode
      sessionStorage.setItem('visited', 'true');
      
      try {
        await apiClient.post('/api/tracking/visit', {
          username: user?.username || 'Guest',
          deviceId
        });
      } catch (err) {
        sessionStorage.removeItem('visited'); // Nếu lỗi thì gỡ khóa
        console.error('Lỗi khi tracking visit:', err);
      }
    };

    trackVisit();
  }, [user]);

  return null; // Component này chạy ngầm, không render UI
};

export default VisitorTracker;
