import { createContext, useState, useEffect } from 'react';
import apiClient from '../utils/apiClient';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (user) {
      // Verify user existence with backend (cookie will be sent automatically)
      apiClient.get('/api/auth/me')
        .then(res => {
          setUser(res.data);
          localStorage.setItem('user', JSON.stringify(res.data));
        }).catch(err => {
          console.error('Invalid token or user deleted', err);
          localStorage.removeItem('user');
          setUser(null);
        });
    }
  }, []);

  const login = (userData) => {
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
  };

  const updateProfile = (updatedUser) => {
    const newUser = { ...user, ...updatedUser };
    localStorage.setItem('user', JSON.stringify(newUser));
    setUser(newUser);
  };

  const toggleFavorite = async (movieData) => {
    try {
      const res = await apiClient.post('/api/users/favorites', movieData);
      const updatedUser = { ...user, favorites: res.data.favorites };
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      return res.data;
    } catch (err) {
      console.error('Error toggling favorite', err);
      throw err;
    }
  };

  const logout = async () => {
    try {
      await apiClient.post('/api/auth/logout');
    } catch (err) {
      console.error('Logout error', err);
    }
    localStorage.removeItem('user');
    setUser(null);
  };

  // Tracking logic: Gửi 1 lần mỗi khi thay đổi ngày hoặc trạng thái đăng nhập (đổi username)
  useEffect(() => {
    let deviceId = localStorage.getItem('deviceId');
    if (!deviceId) {
      deviceId = Math.random().toString(36).substring(2) + Date.now().toString(36);
      localStorage.setItem('deviceId', deviceId);
    }

    const today = new Date().toDateString();
    const currentUsername = user?.username || 'Guest';
    const trackedData = JSON.parse(sessionStorage.getItem('tracking') || '{}');

    // Chỉ gửi API nếu ngày thay đổi hoặc user đăng nhập/đăng xuất (đổi tên)
    if (trackedData.date !== today || trackedData.username !== currentUsername) {
      // Khóa ngay lập tức để chặn Strict Mode
      sessionStorage.setItem('tracking', JSON.stringify({ date: today, username: currentUsername }));
      
      apiClient.post('/api/tracking/visit', { username: currentUsername, deviceId })
        .catch(err => {
          sessionStorage.removeItem('tracking');
          console.error('Tracking visit error:', err);
        });
    }
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, login, logout, updateProfile, toggleFavorite }}>
      {children}
    </AuthContext.Provider>
  );
};
