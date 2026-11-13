/**
 * Bộ phân tích cú pháp phụ đề .SRT và .VTT sang danh sách câu thoại (cues) cho AI Voiceover
 * Refs: REQ-DUB-008
 */

const parseTimestampToSeconds = (raw = '') => {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':');
  if (parts.length === 3) {
    const h = parseFloat(parts[0]) || 0;
    const m = parseFloat(parts[1]) || 0;
    const s = parseFloat(parts[2]) || 0;
    return h * 3600 + m * 60 + s;
  }
  if (parts.length === 2) {
    const m = parseFloat(parts[0]) || 0;
    const s = parseFloat(parts[1]) || 0;
    return m * 60 + s;
  }
  return NaN;
};

const cleanCueText = (rawText = '') => {
  return rawText
    .replace(/\{\\[^}]*\}/g, ' ') // Xóa thẻ định dạng ASS/SSA {\an8}
    .replace(/<[^>]+>/g, ' ') // Xóa thẻ HTML <i>, <b>, <font>
    .replace(/[♪♫♬]/g, ' ') // Xóa ký hiệu nốt nhạc
    .replace(/\[[^\]]*\]/g, ' ') // Xóa ghi chú khiếm thính [Nhạc], [Cười]
    .replace(/\([^)]*(nhạc|music|sigh|laugh|applause|tiếng)[^)]*\)/gi, ' ')
    .replace(/(?:^|\s)[-–—]\s*/g, ' ') // Bỏ gạch đầu dòng hội thoại
    .replace(/\s+/g, ' ')
    .trim();
};

/**
 * Phân tích nội dung chuỗi .srt hoặc .vtt thành mảng cues đã làm sạch
 * @param {string} content
 * @returns {Array<{ index: number, start: number, end: number, text: string }>}
 */
export const parseSubtitleText = (content = '') => {
  if (!content || typeof content !== 'string') return [];

  const normalized = content
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/^WEBVTT[^\n]*\n+/i, '');

  const blocks = normalized.split(/\n{2,}/);
  const cues = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) continue;

    // Tìm dòng chứa mũi tên thời gian "-->"
    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;

    const timeLine = lines[timeLineIdx];
    const [startRaw, endWithSettings] = timeLine.split('-->');
    if (!startRaw || !endWithSettings) continue;

    const endRaw = endWithSettings.trim().split(/\s+/)[0];
    const start = parseTimestampToSeconds(startRaw);
    const end = parseTimestampToSeconds(endRaw);

    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) continue;

    const rawBody = lines.slice(timeLineIdx + 1).join(' ');
    const text = cleanCueText(rawBody);

    // Bỏ qua câu rỗng hoặc chỉ có dấu câu
    if (!text || !/[a-zA-ZÀ-ỹ0-9]/.test(text)) continue;

    cues.push({
      index: cues.length + 1,
      start: Math.round(start * 100) / 100,
      end: Math.round(end * 100) / 100,
      text,
    });
  }

  return cues.sort((a, b) => a.start - b.start);
};

/**
 * Trích xuất số tập nguyên dương từ tên/slug của tập phim KKPhim (vd: "Tập 05" -> 5, "Full" -> 1)
 */
export const extractEpisodeNumber = (episodeObj, fallbackIndex = 0) => {
  if (episodeObj) {
    const source = `${episodeObj.name || ''} ${episodeObj.slug || ''}`;
    const match = source.match(/(\d+)/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > 0) return num;
    }
  }
  return fallbackIndex + 1;
};
