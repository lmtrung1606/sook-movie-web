const AD_SEGMENT_PATTERNS = [
  /(?:^|\/)convertv[^/]*\//i,
  /(?:^|\/)v\d+\/[a-f0-9]{16,}\/segment_\d+\.ts(?:$|\?)/i,
];

/**
 * Kiểm tra xem URI của một segment .ts có khớp pattern quảng cáo chèn trong HLS hay không.
 * @param {string} uri
 * @returns {boolean}
 */
export function isAdSegmentUri(uri) {
  if (typeof uri !== 'string') return false;
  const trimmed = uri.trim();
  if (!trimmed || trimmed.startsWith('#')) return false;
  return AD_SEGMENT_PATTERNS.some((pattern) => pattern.test(trimmed));
}

/**
 * Lọc bỏ các cụm segment quảng cáo được bọc bởi #EXT-X-DISCONTINUITY trong playlist .m3u8.
 * Duyệt tuyến tính O(n) một vòng, không dùng regex backtracking nặng để đảm bảo < 2ms.
 *
 * @param {string} playlistText
 * @returns {{ text: string, removedSegments: number, removedDurationSec: number }}
 */
export function stripHlsAds(playlistText) {
  if (typeof playlistText !== 'string' || !playlistText) {
    return { text: playlistText || '', removedSegments: 0, removedDurationSec: 0 };
  }

  // Bỏ qua Master playlist (không chứa #EXTINF:) hoặc playlist không có điểm cắt DISCONTINUITY
  if (!playlistText.includes('#EXTINF:') || !playlistText.includes('#EXT-X-DISCONTINUITY')) {
    return { text: playlistText, removedSegments: 0, removedDurationSec: 0 };
  }

  const lineBreak = playlistText.includes('\r\n') ? '\r\n' : '\n';
  const lines = playlistText.split(/\r?\n/);

  const sections = [];
  let current = {
    lines: [],
    segmentCount: 0,
    adSegmentCount: 0,
    durationSec: 0,
    hasEndlist: false,
    incomingKeyLine: null,
    keyBeforeFirstSegment: null,
    outgoingKeyLine: null,
  };

  let pendingDuration = 0;
  let runningOriginalKey = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === '#EXT-X-DISCONTINUITY') {
      current.outgoingKeyLine = runningOriginalKey;
      sections.push(current);
      current = {
        lines: [],
        segmentCount: 0,
        adSegmentCount: 0,
        durationSec: 0,
        hasEndlist: false,
        incomingKeyLine: runningOriginalKey,
        keyBeforeFirstSegment: null,
        outgoingKeyLine: runningOriginalKey,
      };
      pendingDuration = 0;
      continue;
    }

    if (trimmed === '#EXT-X-ENDLIST') {
      current.hasEndlist = true;
    }

    if (trimmed.startsWith('#EXT-X-KEY:')) {
      runningOriginalKey = trimmed.includes('METHOD=NONE') ? null : trimmed;
      if (current.segmentCount === 0 && current.keyBeforeFirstSegment === null) {
        current.keyBeforeFirstSegment = trimmed;
      }
    }

    if (trimmed.startsWith('#EXTINF:')) {
      const colonIdx = trimmed.indexOf(':');
      const commaIdx = trimmed.indexOf(',', colonIdx + 1);
      const durStr = commaIdx !== -1 ? trimmed.slice(colonIdx + 1, commaIdx) : trimmed.slice(colonIdx + 1);
      const parsed = Number.parseFloat(durStr);
      pendingDuration = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } else if (trimmed && !trimmed.startsWith('#')) {
      current.segmentCount += 1;
      current.durationSec += pendingDuration;
      pendingDuration = 0;
      if (isAdSegmentUri(trimmed)) {
        current.adSegmentCount += 1;
      }
    }

    current.lines.push(line);
  }
  current.outgoingKeyLine = runningOriginalKey;
  sections.push(current);

  let removedSegments = 0;
  let removedDurationSec = 0;

  // Đánh dấu các section quảng cáo (toàn bộ segment trong section là segment ad)
  const droppedFlags = sections.map((sec) => {
    if (sec.segmentCount > 0 && sec.adSegmentCount === sec.segmentCount) {
      removedSegments += sec.segmentCount;
      removedDurationSec += sec.durationSec;
      return true;
    }
    return false;
  });

  if (removedSegments === 0) {
    return { text: playlistText, removedSegments: 0, removedDurationSec: 0 };
  }

  // Loại bỏ luôn các section rỗng nằm kẹp giữa 2 thẻ #EXT-X-DISCONTINUITY cạnh block quảng cáo
  for (let i = 0; i < sections.length; i++) {
    if (droppedFlags[i]) continue;
    const isBlankSection =
      sections[i].segmentCount === 0 &&
      sections[i].lines.every((l) => l.trim() === '');
    if (isBlankSection && (droppedFlags[i - 1] || droppedFlags[i + 1])) {
      droppedFlags[i] = true;
    }
  }

  const outputLines = [];
  let hadKeptMediaSection = false;
  let originalHadEndlist = false;
  let keptHasEndlist = false;
  let effectiveOutputKey = null;

  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i];
    if (sec.hasEndlist) originalHadEndlist = true;

    if (droppedFlags[i]) {
      continue;
    }

    // Giữ lại đúng 1 thẻ #EXT-X-DISCONTINUITY tại ranh giới nối giữa 2 đoạn phim (mid-roll)
    // để Hls.js reset timestampOffset & giữ đồng bộ Audio-Video, không chèn thừa sau header pre-roll.
    if (hadKeptMediaSection && sec.segmentCount > 0) {
      outputLines.push('#EXT-X-DISCONTINUITY');
    }

    // Bảo toàn #EXT-X-KEY hợp lệ nếu section giữ lại dựa vào key kế thừa từ playlist gốc (REQ-HLS-AD-004)
    if (sec.segmentCount > 0 && sec.keyBeforeFirstSegment === null) {
      if (sec.incomingKeyLine !== effectiveOutputKey) {
        outputLines.push(sec.incomingKeyLine || '#EXT-X-KEY:METHOD=NONE');
      }
    }

    for (let j = 0; j < sec.lines.length; j++) {
      outputLines.push(sec.lines[j]);
    }

    effectiveOutputKey = sec.outgoingKeyLine;
    if (sec.hasEndlist) keptHasEndlist = true;
    if (sec.segmentCount > 0) {
      hadKeptMediaSection = true;
    }
  }

  if (originalHadEndlist && !keptHasEndlist) {
    outputLines.push('#EXT-X-ENDLIST');
  }

  return {
    text: outputLines.join(lineBreak),
    removedSegments,
    removedDurationSec: Math.round(removedDurationSec * 1000) / 1000,
  };
}

/**
 * Tạo cấu hình Hls.js có custom pLoader lọc quảng cáo .m3u8 ngay trên trình duyệt.
 * Giữ nguyên URL gốc nên 0 network hop trung gian và không đổi hành vi fallback.
 *
 * @param {typeof import('hls.js').default} HlsClass
 * @returns {Record<string, unknown>}
 */
export function createAdFreeHlsConfig(HlsClass) {
  const BaseLoader = HlsClass?.DefaultConfig?.loader;
  if (typeof BaseLoader !== 'function') {
    return {};
  }

  class AdFreePlaylistLoader extends BaseLoader {
    load(context, config, callbacks) {
      const wrappedCallbacks = {
        ...callbacks,
        onSuccess: (response, stats, ctx, networkDetails) => {
          try {
            const isPlaylistType = ctx?.type === 'level' || ctx?.type === 'manifest';
            if (isPlaylistType && typeof response?.data === 'string' && response.data.includes('#EXTINF:')) {
              const { text } = stripHlsAds(response.data);
              if (text !== response.data) {
                callbacks.onSuccess({ ...response, data: text }, stats, ctx, networkDetails);
                return;
              }
            }
          } catch {
            // Fail-safe: trả nguyên response gốc nếu có bất kỳ lỗi bất ngờ nào
          }
          callbacks.onSuccess(response, stats, ctx, networkDetails);
        },
      };

      super.load(context, config, wrappedCallbacks);
    }
  }

  return {
    pLoader: AdFreePlaylistLoader,
    // Tinh chỉnh AV Sync & vượt micro-gap tại ranh giới #EXT-X-DISCONTINUITY (REQ-HLS-AD-005)
    maxAudioFramesDrift: 1,
    maxBufferHole: 0.5,
    nudgeOffset: 0.1,
    nudgeMaxRetry: 5,
  };
}
