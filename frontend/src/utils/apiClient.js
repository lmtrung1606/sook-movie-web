import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '';

const apiClient = axios.create({
  baseURL,
  withCredentials: true
});

// Authentication relies solely on HttpOnly cookies (sent automatically with withCredentials: true)
// Interceptor: Gắn token vào header Authorization nếu có
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor: bắt response 503 maintenance từ BẤT KỲ API nào
// → dispatch event để App.jsx chuyển sang trang bảo trì NGAY LẬP TỨC
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response?.status === 503 &&
      error.response?.data?.maintenance === true
    ) {
      window.dispatchEvent(
        new CustomEvent('maintenance-detected', {
          detail: {
            enabled: true,
            message: error.response.data.message || '',
          },
        })
      );
    }
    return Promise.reject(error);
  }
);

export default apiClient;
