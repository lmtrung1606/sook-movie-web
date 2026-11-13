/**
 * Tiện ích xử lý ngôn ngữ âm thanh (Vietsub / Thuyết Minh / Lồng Tiếng)
 * Refs: REQ-DUB-003, REQ-DUB-004, REQ-DUB-006
 */

export const PREFERRED_AUDIO_STORAGE_KEY = 'sook_preferred_audio';

/**
 * Chuẩn hóa chuỗi tiếng Việt về dạng không dấu, chữ thường để so khớp an toàn
 */
export const normalizeViText = (str = '') => {
  if (!str || typeof str !== 'string') return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
};

/**
 * Trả về nhãn và class màu sắc nổi bật cho Badge ngôn ngữ trên thẻ phim (REQ-DUB-003)
 */
export const getAudioBadgeInfo = (lang, quality) => {
  const label = lang || quality || 'P.Đề';
  const norm = normalizeViText(lang);

  const hasThuyetMinh = norm.includes('thuyet minh');
  const hasLongTieng = norm.includes('long tieng');

  if (hasThuyetMinh && hasLongTieng) {
    return {
      label,
      isDubbed: true,
      className: 'bg-emerald-950/90 border-emerald-400/70 text-emerald-200',
    };
  }

  if (hasThuyetMinh) {
    return {
      label,
      isDubbed: true,
      className: 'bg-emerald-950/90 border-emerald-500/70 text-emerald-300',
    };
  }

  if (hasLongTieng) {
    return {
      label,
      isDubbed: true,
      className: 'bg-amber-950/90 border-amber-500/70 text-amber-300',
    };
  }

  return {
    label,
    isDubbed: false,
    className: 'bg-gray-900/85 border-gray-700 text-gray-200',
  };
};

/**
 * Phân loại loại âm thanh của một server phát dựa vào server_name
 */
export const classifyServerAudioType = (serverName = '') => {
  const norm = normalizeViText(serverName);
  if (norm.includes('thuyet minh')) return 'thuyet-minh';
  if (norm.includes('long tieng')) return 'long-tieng';
  return 'vietsub';
};

/**
 * Tìm server index phù hợp với chế độ ưu tiên âm thanh của người dùng (REQ-DUB-006)
 */
export const findPreferredServerIndex = (servers = [], preferredAudio = 'default') => {
  if (!Array.isArray(servers) || servers.length === 0) return 0;
  if (!preferredAudio || preferredAudio === 'default') return 0;

  const exactIdx = servers.findIndex(
    (s) => s?.server_data?.length > 0 && classifyServerAudioType(s.server_name) === preferredAudio
  );
  if (exactIdx !== -1) return exactIdx;

  // Nếu chọn Thuyết Minh mà chỉ có Lồng Tiếng (hoặc ngược lại), ưu tiên bản có tiếng Việt hơn Vietsub
  if (preferredAudio === 'thuyet-minh' || preferredAudio === 'long-tieng') {
    const fallbackDubIdx = servers.findIndex((s) => {
      const type = classifyServerAudioType(s?.server_name);
      return s?.server_data?.length > 0 && (type === 'thuyet-minh' || type === 'long-tieng');
    });
    if (fallbackDubIdx !== -1) return fallbackDubIdx;
  }

  return 0;
};

/**
 * Tìm tập phim tương ứng trên server mới khi chuyển đổi nguồn phát (REQ-DUB-004, REQ-DUB-005)
 * @returns {{ index: number, matched: boolean }}
 */
export const findMatchingEpisodeIndex = (targetEpisodes = [], currentEpisode = null, currentEpIndex = 0) => {
  if (!Array.isArray(targetEpisodes) || targetEpisodes.length === 0) {
    return { index: 0, matched: false };
  }

  if (currentEpisode) {
    if (currentEpisode.slug) {
      const bySlug = targetEpisodes.findIndex((ep) => ep.slug === currentEpisode.slug);
      if (bySlug !== -1) return { index: bySlug, matched: true };
    }

    if (currentEpisode.name) {
      const targetNorm = normalizeViText(currentEpisode.name);
      const byName = targetEpisodes.findIndex((ep) => normalizeViText(ep.name) === targetNorm);
      if (byName !== -1) return { index: byName, matched: true };
    }
  }

  if (currentEpIndex >= 0 && currentEpIndex < targetEpisodes.length) {
    return { index: currentEpIndex, matched: true };
  }

  return { index: 0, matched: false };
};
