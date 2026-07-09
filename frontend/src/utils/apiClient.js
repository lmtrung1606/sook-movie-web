import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '';

const apiClient = axios.create({
  baseURL,
  withCredentials: true
});

// Authentication relies solely on HttpOnly cookies (sent automatically with withCredentials: true)
// No tokens are stored in localStorage to prevent XSS attacks

export default apiClient;
