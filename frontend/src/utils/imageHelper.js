/**
 * Helper chuẩn hóa URL hình ảnh (poster, thumbnail) cho phim.
 * KKPhim trả về cả URL tuyệt đối (https://phimimg.com/...) và tương đối (uploads/movies/...).
 * Hàm này đảm bảo URL luôn hợp lệ và không bị vỡ ảnh.
 */
export const KKPHIM_IMAGE_CDN = 'https://phimimg.com';

export const getMovieImageUrl = (url, fallback = 'https://via.placeholder.com/300x450?text=No+Image') => {
  if (!url || typeof url !== 'string' || !url.trim()) {
    return fallback;
  }

  const cleanUrl = url.trim();

  // Đã là URL đầy đủ (http/https)
  if (cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://')) {
    return cleanUrl;
  }

  // Đường dẫn tương đối
  const normalizedPath = cleanUrl.startsWith('/') ? cleanUrl : `/${cleanUrl}`;
  return `${KKPHIM_IMAGE_CDN}${normalizedPath}`;
};
