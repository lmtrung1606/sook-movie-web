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

  const logout = async () => {
    try {
      await apiClient.post('/api/auth/logout');
    } catch (err) {
      console.error('Logout error', err);
    }
    localStorage.removeItem('user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, updateProfile, toggleFavorite, addFavorite, removeFavorite }}>
      {children}
    </AuthContext.Provider>
  );
};
