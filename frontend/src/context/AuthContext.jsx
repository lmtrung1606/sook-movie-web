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
          const status = err.response?.status;
          if (status === 401 || status === 404) {
            console.error('Invalid token or user deleted', err);
            localStorage.removeItem('user');
            localStorage.removeItem('token');
            setUser(null);
          }
        });
    }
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
      // Optional: fallback to local state if backend fails, but let Watch.jsx handle it
      throw err;
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, updateProfile, toggleFavorite, addFavorite, removeFavorite, syncWatchHistory }}>
      {children}
    </AuthContext.Provider>
  );
};
