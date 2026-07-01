import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '';

const apiClient = axios.create({
  baseURL,
  withCredentials: true
});

apiClient.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  const adminToken = localStorage.getItem('admin_token');
  
  if (token) {
    config.headers['x-auth-token'] = token;
  }
  if (adminToken) {
    config.headers['x-admin-token'] = adminToken;
  }
  
  return config;
});

export default apiClient;
