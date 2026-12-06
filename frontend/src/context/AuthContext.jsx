import { createContext, useState, useEffect } from 'react';
import apiClient from '../utils/apiClient';
import socket from '../services/socket';
import { removeLocalWatchHistoryItem } from '../utils/watchHistoryHelper';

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

  // Đồng bộ 100% phiên thực tế với HttpOnly Cookie ngay khi tải trang (kể cả khi localStorage trống — REQ-AUTH-016)
  useEffect(() => {
    apiClient
      .get('/api/auth/me')
      .then((res) => {
        if (res.data && res.data.username) {
          setUser(res.data);
          localStorage.setItem('user', JSON.stringify(res.data));
        }
      })
      .catch((err) => {
        const status = err.response?.status;
        if (status === 401 || status === 404) {
          localStorage.removeItem('user');
          localStorage.removeItem('token');
          setUser(null);
        }
      });
  }, []);

  // Đồng bộ trạng thái Đăng nhập / Đổi hồ sơ / Đăng xuất tức thì giữa nhiều tab (REQ-AUTH-016)
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key !== 'user') return;
      if (!e.newValue) {
        setUser(null);
        if (socket.connected) {
          socket.disconnect();
        }
        return;
      }
      try {
        const parsed = JSON.parse(e.newValue);
        setUser(parsed || null);
      } catch {
        setUser(null);
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const login = (userData, token) => {
    localStorage.setItem('user', JSON.stringify(userData));
    if (token) localStorage.setItem('token', token);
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

  const addFavorite = async (movieData) => {
    try {
      const res = await apiClient.post('/api/users/favorites/add', movieData);
      const updatedUser = { ...user, favorites: res.data.favorites };
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      return res.data;
    } catch (err) {
      console.error('Error adding favorite', err);
      throw err;
    }
  };

  const removeFavorite = async (slug) => {
    try {
      const res = await apiClient.delete(`/api/users/favorites/${slug}`);
      const updatedUser = { ...user, favorites: res.data.favorites };
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      return res.data;
    } catch (err) {
      console.error('Error removing favorite', err);
      throw err;
    }
  };

  const logout = () => {
    apiClient.post('/api/auth/logout').finally(() => {
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      setUser(null);
      if (socket.connected) {
        socket.disconnect();
      }
    });
  };

  const syncWatchHistory = async (movieData, options = {}) => {
    try {
      const res = await apiClient.post('/api/auth/history', movieData);
      try {
        const storedRaw = localStorage.getItem('user');
        const baseUser = storedRaw ? JSON.parse(storedRaw) : user;
        if (baseUser) {
          const updatedUser = { ...baseUser, watchHistory: res.data.watchHistory };
          localStorage.setItem('user', JSON.stringify(updatedUser));
          if (!options.silent) {
            setUser(updatedUser);
          }
        }
      } catch { /* ignore storage error */ }
      return res.data;
    } catch (err) {
      console.error('Error syncing watch history', err);
      throw err;
    }
  };

  // Xóa triệt để lịch sử xem đồng bộ cả Context, localStorage và Backend (REQ-AUTH-014)
  const removeWatchHistoryItem = async (slug) => {
    if (!slug) return null;
    try {
      const storedRaw = localStorage.getItem('user');
      const baseUser = storedRaw ? JSON.parse(storedRaw) : user;
      const targetUsername = baseUser?.username || user?.username;
      if (targetUsername) {
        removeLocalWatchHistoryItem(targetUsername, slug);
      }
      if (baseUser) {
        const optimisticHistory = Array.isArray(baseUser.watchHistory)
          ? baseUser.watchHistory.filter((h) => h && h.slug !== slug)
          : [];
        const optimisticUser = { ...baseUser, watchHistory: optimisticHistory };
        localStorage.setItem('user', JSON.stringify(optimisticUser));
        setUser(optimisticUser);
      }

      const res = await apiClient.delete(`/api/auth/history/${encodeURIComponent(slug)}`);
      if (res.data?.watchHistory) {
        const latestRaw = localStorage.getItem('user');
        const latestBase = latestRaw ? JSON.parse(latestRaw) : user;
        if (latestBase) {
          const syncedUser = { ...latestBase, watchHistory: res.data.watchHistory };
          localStorage.setItem('user', JSON.stringify(syncedUser));
          setUser(syncedUser);
        }
      }
      return res.data;
    } catch (err) {
      console.error('Error removing watch history item', err);
      throw err;
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, updateProfile, toggleFavorite, addFavorite, removeFavorite, syncWatchHistory, removeWatchHistoryItem }}>
      {children}
    </AuthContext.Provider>
  );
};
