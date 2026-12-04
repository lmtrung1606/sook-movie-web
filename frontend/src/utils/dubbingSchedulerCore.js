/**
 * Bộ lõi Lập lịch & Khớp Nhịp Thoại Thuần Khiết cho AI Thuyết Minh (Pure State-Machine Core)
 * - Đảm bảo không phát tiếng khi video HLS đang xoay buffering (readyState < 3 / waiting / seeking)
 * - Khớp câu O(log N) chống nuốt câu gối mốc thời gian & bỏ đuôi câu ngắn ngay sau khi Tua
 * - Co giãn tốc độ đọc dựa trên thời lượng thực tế còn lại trên màn hình
 * - Chia tách gói dịch 2 tầng (Fast 4 câu tức thì + Background 60 câu ngầm) khi Tua phim sub Anh
 * Refs: REQ-DUB-009, REQ-DUB-010, REQ-DUB-012, REQ-DUB-014, REQ-DUB-015
 */

// Bù khoảng lặng đầu file MP3 (~160ms) + giải mã (~50ms) CHỈ khi loa AI đang rảnh
export const LEAD_TIME_SEC = 0.22;

// Nếu vừa tua rơi vào phần đuôi còn dưới 0.55s của câu thoại dài (> 1.2s) thì bỏ qua để đón chuẩn câu kế tiếp
export const MIN_REMAINING_AFTER_SEEK_SEC = 0.55;

/**
 * Kiểm tra thẻ <video> đã thực sự sẵn sàng chạy khung hình chưa (REQ-DUB-012)
 */
export const isVideoFramePlayable = (videoState) => {
  if (!videoState) return false;
  const { paused, ended, seeking, isBuffering, readyState } = videoState;
  if (paused || ended || seeking || isBuffering) return false;
  // HAVE_FUTURE_DATA = 3, HAVE_ENOUGH_DATA = 4
  if (typeof readyState === 'number' && readyState < 3) return false;
  return true;
};

/**
 * Tìm kiếm nhị phân vị trí bắt đầu quét quanh mốc thời gian hiện tại (O(log N) cho phim > 2000 câu)
 */
const findScanStartIdx = (cues, minStartRaw) => {
  let lo = 0;
  let hi = cues.length - 1;
  let ans = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].end < minStartRaw) {
      ans = mid + 1;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return Math.min(ans, cues.length);
};

/**
 * Chọn câu thoại cần phát tại thời điểm currentTime (REQ-DUB-015)
 */
export const selectCueForPlayback = (
  cues,
  currentTime,
  {
    offset = 0,
    lastSpokenCueIndex = -1,
    isSpeaking = false,
    justSeeked = false,
  } = {}
) => {
  if (!Array.isArray(cues) || cues.length === 0) {
    return { cue: null, cueIdx: -1, nextCue: null, skippedTailCueIndex: null };
  }

  // Chỉ kích hoạt bù sớm LEAD_TIME_SEC khi loa AI đang rảnh (không cắt cụt chữ cuối câu trước)
  const leadSec = isSpeaking ? 0 : LEAD_TIME_SEC;
  const rawTime = currentTime - offset;
  const startIdx = findScanStartIdx(cues, rawTime - 15);
  let skippedTailCueIndex = null;

  for (let i = startIdx; i < cues.length; i += 1) {
    const c = cues[i];
    const triggerStart = c.start + offset - leadSec;

    // Vì cues đã sắp xếp tăng dần theo start, vượt quá ngưỡng kích hoạt thì dừng quét ngay
    if (triggerStart > currentTime) {
      break;
    }

    // Bỏ qua các câu đã đọc để không bao giờ kẹt ở câu cũ khi 2 câu gối thời gian
    if (c.index <= lastSpokenCueIndex) {
      continue;
    }

    const effectiveEnd = Math.max(c.end + offset, c.start + offset + 0.65);
    if (currentTime >= triggerStart && currentTime <= effectiveEnd) {
      const cueDuration = c.end - c.start;
      const remainingSec = effectiveEnd - currentTime;

      // Nếu người dùng vừa bấm Tua rơi sát đuôi của một câu dài sắp tắt -> bỏ qua đuôi thừa
      if (justSeeked && cueDuration > 1.2 && remainingSec < MIN_REMAINING_AFTER_SEEK_SEC) {
        skippedTailCueIndex = c.index;
        continue;
      }

      return {
        cue: c,
        cueIdx: i,
        nextCue: cues[i + 1] || null,
        skippedTailCueIndex,
      };
    }
  }

  return { cue: null, cueIdx: -1, nextCue: null, skippedTailCueIndex };
};

/**
 * Tính tốc độ đọc (1.10x -> 1.50x) khớp với phần thời lượng THỰC TẾ còn lại trên màn hình (REQ-DUB-015)
 */
export const computeRemainingPlaybackRate = ({
  cue,
  nextCue = null,
  cleanText = '',
  currentTime = 0,
  offset = 0,
}) => {
  if (!cue || !cleanText) return 1.15;

  const anchorNow = Math.max(currentTime, cue.start + offset);
  const cueEndEff = Math.max(cue.end + offset, cue.start + offset + 0.95);
  const remainingCueSec = Math.max(0.9, cueEndEff - anchorNow);

  const gapToNextSec = nextCue
    ? Math.max(0.9, nextCue.start + offset - anchorNow - 0.06)
    : remainingCueSec + 0.5;

  const availableSec = Math.min(remainingCueSec + 0.42, gapToNextSec);
  const estimatedReadSec = Math.max(0.55, cleanText.length / 13.5);
  const clamped = Math.min(1.5, Math.max(1.1, estimatedReadSec / availableSec));

  return Math.round(clamped * 100) / 100;
};

/**
 * Lấy danh sách các câu thoại sắp tới để tải trước MP3 vào RAM
 */
export const selectUpcomingPreloadCues = (
  cues,
  currentTime,
  { offset = 0, horizonSec = 32, maxCount = 10 } = {}
) => {
  if (!Array.isArray(cues) || cues.length === 0) return [];
  const rawNow = currentTime - offset;
  const startIdx = findScanStartIdx(cues, rawNow - 12);
  const result = [];

  for (let i = startIdx; i < cues.length && result.length < maxCount; i += 1) {
    const c = cues[i];
    const startEff = c.start + offset;
    const endEff = c.end + offset;
    if (startEff > currentTime + horizonSec) break;
    if (endEff >= currentTime - 0.2) {
      result.push(c);
    }
  }

  return result;
};

/**
 * Tách ứng viên dịch Anh -> Việt thành 2 tầng khi Tua (REQ-DUB-014):
 * - fastBatch (tối đa 4 câu trong 26s đầu): dịch siêu tốc ~200ms để phát tiếng ngay
 * - backgroundBatch (tối đa 60 câu tiếp theo trong 260s): dịch ngầm không chặn loa
 */
export const partitionTranslationCandidates = (
  cues,
  effectiveNow,
  {
    fastWindowSec = 26,
    fastLimit = 4,
    bgWindowSec = 260,
    bgLimit = 60,
  } = {}
) => {
  if (!Array.isArray(cues) || cues.length === 0) {
    return { fastBatch: [], backgroundBatch: [] };
  }

  const startIdx = findScanStartIdx(cues, effectiveNow - 12);
  const windowCandidates = [];

  for (let i = startIdx; i < cues.length; i += 1) {
    const c = cues[i];
    if (c.start > effectiveNow + bgWindowSec) break;
    if (c.end >= effectiveNow - 1.5 && !c.viText && !c._translating) {
      windowCandidates.push(c);
      if (windowCandidates.length >= fastLimit + bgLimit) break;
    }
  }

  if (windowCandidates.length === 0) {
    return { fastBatch: [], backgroundBatch: [] };
  }

  let fastBatch = windowCandidates
    .filter((c) => c.start <= effectiveNow + fastWindowSec)
    .slice(0, fastLimit);

  // Nếu đoạn đầu chưa có thoại trong 26s nhưng có thoại ở xa hơn -> vẫn lấy trước 2 câu gần nhất cho fastBatch
  if (fastBatch.length === 0) {
    fastBatch = windowCandidates.slice(0, Math.min(2, windowCandidates.length));
  }

  const fastSet = new Set(fastBatch);
  const backgroundBatch = windowCandidates
    .filter((c) => !fastSet.has(c))
    .slice(0, bgLimit);

  return { fastBatch, backgroundBatch };
};
