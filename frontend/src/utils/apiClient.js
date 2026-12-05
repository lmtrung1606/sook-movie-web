import axios from 'axios';

// Luôn sử dụng đường dẫn tương đối '' để mọi request /api/* đi qua cùng miền gốc (First-Party Cookie qua Vite Proxy / Vercel Rewrite — REQ-AUTH-010)
const baseURL = '';

const apiClient = axios.create({
  baseURL,
  withCredentials: true
});

// Authentication relies solely on HttpOnly cookies (sent automatically with withCredentials: true)
// Không đọc hay đính kèm JWT từ localStorage để chống đánh cắp token qua XSS (OWASP A07)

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
