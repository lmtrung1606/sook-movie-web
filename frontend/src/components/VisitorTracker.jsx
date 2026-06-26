import { useEffect, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import apiClient from '../utils/apiClient';

const VisitorTracker = () => {
  const { user } = useContext(AuthContext);

  useEffect(() => {
    // Chống spam: Dùng sessionStorage để chỉ track 1 lần mỗi phiên
    const tracked = sessionStorage.getItem('visited');
    if (tracked) return;

    const trackVisit = async () => {
      try {
        await apiClient.post('/api/tracking/visit', {
          username: user?.username || 'Guest'
        });
        sessionStorage.setItem('visited', 'true');
      } catch (err) {
        console.error('Lỗi khi tracking visit:', err);
      }
    };

    trackVisit();
  }, [user]);

  return null; // Component này chạy ngầm, không render UI
};

export default VisitorTracker;
