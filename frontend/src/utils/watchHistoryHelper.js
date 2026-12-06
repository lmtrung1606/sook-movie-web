// Chuẩn hóa và gộp dữ liệu lịch sử xem giữa localStorage & MongoDB (REQ-AUTH-013..015)

export const toEpochMs = (val) => {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (!val) return 0;
  const parsed = new Date(val).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
};

export const normalizeWatchHistoryItem = (item) => {
  if (!item || typeof item !== 'object' || !item.slug) return null;
  const rawTime = Number(item.currentTime ?? item.time ?? 0);
  const safeTime = Number.isFinite(rawTime) && rawTime >= 0 ? rawTime : 0;
  const rawDuration = Number(item.duration ?? 0);
  const safeDuration = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : 0;
  const rawEpIndex = Number(item.episodeIndex ?? 0);
  const safeEpIndex = Number.isInteger(rawEpIndex) && rawEpIndex >= 0 ? rawEpIndex : 0;

  return {
    ...item,
    slug: item.slug,
    name: item.name || '',
    thumb_url: item.thumb_url || '',
    episodeIndex: safeEpIndex,
    episodeName: typeof item.episodeName === 'string' ? item.episodeName : '',
    currentTime: safeTime,
    time: Math.floor(safeTime),
    duration: safeDuration,
    updatedAt: item.updatedAt || Date.now(),
  };
};

export const mergeWatchHistory = (dbHistory = [], localHistory = [], limit = 20) => {
  const bySlug = new Map();

  const ingest = (entry) => {
    const normalized = normalizeWatchHistoryItem(entry);
    if (!normalized) return;
    const prev = bySlug.get(normalized.slug);
    if (!prev) {
      bySlug.set(normalized.slug, normalized);
      return;
    }
    const prevTs = toEpochMs(prev.updatedAt);
    const nextTs = toEpochMs(normalized.updatedAt);
    if (nextTs >= prevTs) {
      // Giữ lại duration/episodeName nếu bản ghi mới hơn thiếu (tương thích ngược bản ghi DB cũ)
      bySlug.set(normalized.slug, {
        ...prev,
        ...normalized,
        duration:
          normalized.duration > 0
            ? normalized.duration
            : prev.episodeIndex === normalized.episodeIndex
              ? prev.duration
              : 0,
        episodeName:
          normalized.episodeName ||
          (prev.episodeIndex === normalized.episodeIndex ? prev.episodeName : ''),
      });
    } else if (prev.duration === 0 && normalized.duration > 0 && prev.episodeIndex === normalized.episodeIndex) {
      bySlug.set(normalized.slug, {
        ...prev,
        duration: normalized.duration,
        episodeName: prev.episodeName || normalized.episodeName,
      });
    }
  };

  if (Array.isArray(dbHistory)) dbHistory.forEach(ingest);
  if (Array.isArray(localHistory)) localHistory.forEach(ingest);

  return Array.from(bySlug.values())
    .sort((a, b) => toEpochMs(b.updatedAt) - toEpochMs(a.updatedAt))
    .slice(0, limit);
};

export const saveLocalWatchHistoryItem = (username, rawItem, limit = 20) => {
  if (!username || typeof localStorage === 'undefined') return;
  const normalized = normalizeWatchHistoryItem(rawItem);
  if (!normalized) return;
  try {
    const key = `watchHistory_${username}`;
    const raw = localStorage.getItem(key);
    let list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) list = [];
    list = list.filter((h) => h && h.slug !== normalized.slug);
    list.unshift(normalized);
    list = list.slice(0, limit);
    localStorage.setItem(key, JSON.stringify(list));
  } catch (e) {
    console.error('Failed to save local history', e);
  }
};

export const removeLocalWatchHistoryItem = (username, slug) => {
  if (!username || !slug || typeof localStorage === 'undefined') return;
  try {
    const key = `watchHistory_${username}`;
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return;
    localStorage.setItem(key, JSON.stringify(list.filter((m) => m && m.slug !== slug)));
  } catch (e) {
    console.error('Failed to remove local history item', e);
  }
};
