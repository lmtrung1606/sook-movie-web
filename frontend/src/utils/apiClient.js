import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:5000`;

const apiClient = axios.create({
  baseURL,
  withCredentials: true
});

export default apiClient;
