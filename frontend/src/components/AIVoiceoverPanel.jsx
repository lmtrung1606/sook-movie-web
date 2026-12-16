import React, { useEffect, useRef, useState } from 'react';
import { useAIVoiceover } from '../hooks/useAIVoiceover';

const formatSecondsMMSS = (sec = 0) => {
  const safe = Math.max(0, Math.floor(sec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const EqualizerBars = ({ active = false, className = 'h-3.5' }) => (
  <span className={`inline-flex items-end gap-[2px] ${className}`} aria-hidden="true">
    <span
      className={`w-[2.5px] h-full rounded-full bg-current ${active ? 'nfx-eq-bar' : 'scale-y-50'}`}
      style={active ? { animationDelay: '0ms' } : undefined}
    />
    <span
      className={`w-[2.5px] h-full rounded-full bg-current ${active ? 'nfx-eq-bar' : 'scale-y-90'}`}
      style={active ? { animationDelay: '180ms' } : undefined}
    />
    <span
      className={`w-[2.5px] h-full rounded-full bg-current ${active ? 'nfx-eq-bar' : 'scale-y-60'}`}
      style={active ? { animationDelay: '340ms' } : undefined}
    />
  </span>
);

/**
 * Bảng điều khiển "AI Thuyết Minh Tự Động" — Giao diện Netflix Obsidian Cinema
 * Refs: REQ-DUB-007..010, REQ-UI-NFX-001, REQ-UI-NFX-002
 */
const AIVoiceoverPanel = ({
  videoRef,
  imdbId,
  movieQuality = 'FHD',
  isSeries = false,
  seasonNumber = 1,
  episodeNumber = 1,
  isNativeDubActive = false,
  onSyncBroadcast,
  remoteSyncEvent,
}) => {
  const fileInputRef = useRef(null);
  const [showSyncPicker, setShowSyncPicker] = useState(false);
  const [nearbyCues, setNearbyCues] = useState([]);

  const {
    enabled,
    status,
    statusMessage,
    tracks,
    selectedTrackId,
    cuesCount,
    activeText,
    duckRatio,
    syncOffset,
    toggleEnabled,
    selectTrack,
    uploadSubtitleFile,
    setDuckRatio,
    adjustSyncOffset,
    resetSyncOffset,
    getNearbyCuesForSync,
    syncToCueAtCurrentTime,
    applyRemoteSyncState,
  } = useAIVoiceover({
    videoRef,
    imdbId,
    movieQuality,
    isSeries,
    seasonNumber,
    episodeNumber,
    onSyncBroadcast,
  });

  // Nhận đồng bộ cài đặt từ thành viên khác trong Phòng Xem Chung
  useEffect(() => {
    if (remoteSyncEvent) {
      applyRemoteSyncState(remoteSyncEvent);
    }
  }, [remoteSyncEvent, applyRemoteSyncState]);

  // Nếu người dùng chuyển sang server Thuyết Minh / Lồng Tiếng gốc phòng thu thì tự tắt AI để tránh chồng 2 giọng đọc
  useEffect(() => {
    if (isNativeDubActive && enabled) {
      toggleEnabled(false);
    }
  }, [isNativeDubActive, enabled, toggleEnabled]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadSubtitleFile(file);
      e.target.value = '';
    }
  };

  const handleToggleSyncPicker = () => {
    if (!showSyncPicker) {
      setNearbyCues(getNearbyCuesForSync());
      setShowSyncPicker(true);
    } else {
      setShowSyncPicker(false);
    }
  };

  const handleRefreshNearbyCues = () => {
    setNearbyCues(getNearbyCuesForSync());
  };

  const statusConfig =
    {
      idle: {
        pill: 'bg-white/[0.04] text-neutral-400 border-white/[0.08]',
        dot: 'bg-neutral-500',
      },
      loading: {
        pill: 'bg-white/[0.05] text-neutral-200 border-white/[0.12]',
        dot: 'bg-amber-400',
      },
      translating: {
        pill: 'bg-white/[0.05] text-neutral-200 border-white/[0.12]',
        dot: 'bg-sky-400',
      },
      ready: {
        pill: 'bg-white/[0.05] text-neutral-200 border-white/[0.12]',
        dot: 'bg-[#46d369]',
      },
      'no-subs': {
        pill: 'bg-amber-500/10 text-amber-200 border-amber-500/25',
        dot: 'bg-amber-400',
      },
      error: {
        pill: 'bg-[#E50914]/15 text-red-200 border-[#E50914]/35',
        dot: 'bg-[#E50914]',
      },
    }[status] || {
      pill: 'bg-white/[0.04] text-neutral-400 border-white/[0.08]',
      dot: 'bg-neutral-500',
    };

  const primaryButtonClass = enabled
    ? 'bg-[#E50914] hover:bg-[#f40612] text-white shadow-lg shadow-[#E50914]/25 border border-[#E50914]'
    : isNativeDubActive
    ? 'bg-[#262626] hover:bg-[#333333] text-neutral-200 border border-white/[0.12]'
    : 'bg-white hover:bg-neutral-200 text-[#141414] border border-white shadow-md';

  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-[#181818] px-4 py-3.5 md:px-5 md:py-4 mb-6 transition-all duration-300 ${
        enabled
          ? 'border border-[#E50914]/45 shadow-[0_10px_34px_-12px_rgba(229,9,20,0.35)]'
          : 'border border-white/[0.08] hover:border-white/[0.14] shadow-xl'
      }`}
    >
      {/* Netflix Red Top Hairline Accent when Active */}
      {enabled && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#E50914] to-transparent" />
      )}

      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          {/* Sleek Monochrome Studio Icon Tile */}
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
              enabled
                ? 'bg-[#E50914]/15 border border-[#E50914]/40 text-[#E50914]'
                : 'bg-white/[0.05] border border-white/[0.09] text-neutral-200'
            }`}
          >
            {enabled && activeText ? (
              <EqualizerBars active className="h-4" />
            ) : (
              <svg
                className="w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" x2="12" y1="19" y2="22" />
              </svg>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-white font-bold tracking-tight text-sm md:text-[15px]">
                AI Thuyết Minh Tự Động
              </h3>
              <span
                className={`text-[10px] uppercase tracking-[0.14em] font-bold px-2 py-0.5 rounded transition-colors ${
                  enabled
                    ? 'bg-[#E50914]/15 text-[#ff5a62] border border-[#E50914]/35'
                    : 'bg-white/[0.06] text-neutral-300 border border-white/[0.12]'
                }`}
              >
                Beta
              </span>
              {cuesCount > 0 && enabled && (
                <span className="text-xs text-neutral-400 font-medium">
                  • {cuesCount} câu thoại
                </span>
              )}
            </div>

            {isNativeDubActive ? (
              <p className="text-xs text-neutral-400 mt-1 flex items-center gap-1.5">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#46d369] shrink-0" />
                <span>
                  Nguồn phát hiện tại đã có sẵn âm thanh{' '}
                  <span className="text-neutral-200 font-medium">
                    Thuyết Minh / Lồng Tiếng gốc
                  </span>{' '}
                  chuẩn phòng thu.
                </span>
              </p>
            ) : (
              <p className="text-xs text-neutral-400 mt-1">
                Tự động đồng bộ phụ đề chuẩn HD & hạ âm lượng nền thông minh khi nhân vật thoại.
              </p>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-2 w-full sm:w-auto self-end sm:self-center shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".srt,.vtt"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 rounded-md text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.12] text-neutral-200 border border-white/[0.1] transition-all flex items-center gap-1.5 cursor-pointer"
            title="Tải file phụ đề .srt hoặc .vtt từ thiết bị của bạn"
          >
            <svg
              className="w-3.5 h-3.5 text-neutral-300"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" x2="12" y1="3" y2="15" />
            </svg>
            <span>Tải Sub (.SRT)</span>
          </button>

          <button
            type="button"
            onClick={() => toggleEnabled(!enabled)}
            className={`px-4 py-2 rounded-md text-xs md:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${primaryButtonClass}`}
          >
            {enabled ? (
              <>
                <EqualizerBars active className="h-3.5" />
                <span>Đang Bật AI</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
                <span>Bật AI Thuyết Minh</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Expanded Studio Control Bar when Enabled */}
      {enabled && (
        <div className="mt-4 pt-3.5 border-t border-white/[0.08] space-y-3">
          {/* Status & Subtitle Track Selector */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs font-medium ${statusConfig.pill}`}
            >
              {status === 'loading' || status === 'translating' ? (
                <span className="w-3 h-3 border-2 border-neutral-300 border-t-transparent rounded-full animate-spin shrink-0" />
              ) : (
                <span className={`w-2 h-2 rounded-full shrink-0 ${statusConfig.dot}`} />
              )}
              <span>{statusMessage}</span>
            </div>

            {tracks.length > 0 && (
              <div className="flex items-center gap-2">
                <label className="text-xs text-neutral-400 whitespace-nowrap font-medium">
                  Bản phụ đề:
                </label>
                <div className="relative">
                  <select
                    value={selectedTrackId}
                    onChange={(e) => {
                      if (e.target.value !== 'manual') {
                        setShowSyncPicker(false);
                        selectTrack(e.target.value);
                      }
                    }}
                    className="appearance-none bg-[#111111] hover:bg-[#151515] text-neutral-100 text-xs border border-white/[0.12] rounded-md pl-3 pr-8 py-1.5 outline-none focus:border-white/30 transition cursor-pointer"
                  >
                    {selectedTrackId === 'manual' && (
                      <option value="manual">File tải lên từ thiết bị</option>
                    )}
                    {tracks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <svg
                    className="pointer-events-none w-3.5 h-3.5 text-neutral-400 absolute right-2.5 top-1/2 -translate-y-1/2"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </div>
              </div>
            )}
          </div>

          {/* Unified Audio Ducking & Precision Sync Offset Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 bg-[#111111] p-3 rounded-lg border border-white/[0.06]">
            {/* Ducking Volume Slider */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <svg
                  className="w-4 h-4 text-neutral-400 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                </svg>
                <span className="text-neutral-300 font-medium">Tiếng phim nền khi đọc:</span>
                <span className="text-white font-bold tabular-nums bg-white/[0.07] px-1.5 py-0.5 rounded text-[11px]">
                  {Math.round(duckRatio * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.1"
                max="0.6"
                step="0.05"
                value={duckRatio}
                onChange={(e) => setDuckRatio(parseFloat(e.target.value))}
                className="w-28 md:w-36 accent-[#E50914] cursor-pointer"
              />
            </div>

            {/* Sync Offset Segmented Stepper + 1-Click Visual Sync */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-neutral-300 font-medium">Căn nhịp thoại:</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex items-center bg-[#1a1a1a] border border-white/[0.09] rounded-md p-0.5">
                  <button
                    type="button"
                    onClick={() => adjustSyncOffset(-5)}
                    className="px-2 py-1 rounded text-[11px] font-semibold text-neutral-300 hover:bg-white/[0.1] hover:text-white transition cursor-pointer"
                    title="Đọc sớm hơn 5 giây"
                  >
                    -5s
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustSyncOffset(-0.5)}
                    className="px-2 py-1 rounded text-[11px] font-semibold text-neutral-300 hover:bg-white/[0.1] hover:text-white transition cursor-pointer"
                    title="Đọc sớm hơn 0.5 giây"
                  >
                    -0.5s
                  </button>
                  <button
                    type="button"
                    onClick={resetSyncOffset}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono font-bold min-w-[54px] text-center transition cursor-pointer ${
                      syncOffset !== 0
                        ? 'bg-[#E50914]/20 text-[#ff6b72]'
                        : 'bg-black/50 text-white'
                    }`}
                    title="Đặt lại độ lệch về 0.0s"
                  >
                    {syncOffset > 0 ? `+${syncOffset.toFixed(1)}s` : `${syncOffset.toFixed(1)}s`}
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustSyncOffset(0.5)}
                    className="px-2 py-1 rounded text-[11px] font-semibold text-neutral-300 hover:bg-white/[0.1] hover:text-white transition cursor-pointer"
                    title="Đọc trễ hơn 0.5 giây"
                  >
                    +0.5s
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustSyncOffset(5)}
                    className="px-2 py-1 rounded text-[11px] font-semibold text-neutral-300 hover:bg-white/[0.1] hover:text-white transition cursor-pointer"
                    title="Đọc trễ hơn 5 giây"
                  >
                    +5s
                  </button>
                </div>

                {cuesCount > 0 && (
                  <button
                    type="button"
                    onClick={handleToggleSyncPicker}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold border transition flex items-center gap-1.5 cursor-pointer ${
                      showSyncPicker
                        ? 'bg-[#E50914] text-white border-[#E50914]'
                        : 'bg-white/[0.06] hover:bg-white/[0.12] text-neutral-200 border-white/[0.12]'
                    }`}
                    title="Chọn đúng câu đang hiện trên màn hình để khớp nhịp tự động bằng 1 cú click"
                  >
                    <svg
                      className="w-3.5 h-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="9" />
                      <line x1="12" x2="12" y1="3" y2="7" />
                      <line x1="12" x2="12" y1="17" y2="21" />
                      <line x1="3" x2="7" y1="12" y2="12" />
                      <line x1="17" x2="21" y1="12" y2="12" />
                    </svg>
                    <span>Khớp câu</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 1-Click Visual Cue Sync Drawer */}
          {showSyncPicker && (
            <div className="bg-[#111111] border border-white/[0.1] rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-neutral-400">
                  <span className="font-semibold text-white">
                    Chọn câu thoại đang xuất hiện trên hình
                  </span>{' '}
                  — hệ thống sẽ tự căn chuẩn nhịp cho toàn bộ phim:
                </p>
                <button
                  type="button"
                  onClick={handleRefreshNearbyCues}
                  className="text-xs px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-neutral-200 border border-white/[0.1] shrink-0 flex items-center gap-1.5 transition cursor-pointer"
                >
                  <svg
                    className="w-3 h-3"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                    <path d="M3 3v5h5" />
                    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                    <path d="M16 16h5v5" />
                  </svg>
                  <span>Làm mới</span>
                </button>
              </div>
              <div className="max-h-44 overflow-y-auto scrollbar-thin space-y-1 pr-1">
                {nearbyCues.length === 0 ? (
                  <p className="text-xs text-neutral-500 py-3 text-center">
                    Không có câu thoại nào quanh mốc này. Hãy tua tới đoạn nhân vật đang nói rồi bấm Làm mới.
                  </p>
                ) : (
                  nearbyCues.map((c) => (
                    <button
                      key={c.index}
                      type="button"
                      onClick={() => {
                        syncToCueAtCurrentTime(c);
                        setShowSyncPicker(false);
                      }}
                      className="w-full text-left px-3 py-1.5 rounded-md bg-white/[0.03] hover:bg-white/[0.09] border border-transparent hover:border-white/[0.12] transition flex items-center gap-3 text-xs cursor-pointer group"
                    >
                      <span className="font-mono text-[11px] text-neutral-400 group-hover:text-white bg-black/50 px-1.5 py-0.5 rounded shrink-0">
                        {formatSecondsMMSS(c.start)}
                      </span>
                      <span className="text-neutral-200 group-hover:text-white truncate">
                        {c.displayText}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Live Spoken Line Preview — Netflix Cinema Caption Bar */}
          {activeText && (
            <div className="bg-[#101010] border border-white/[0.07] border-l-2 border-l-[#E50914] rounded-md px-3.5 py-2.5 flex items-center gap-3">
              <span className="text-[#E50914] shrink-0">
                <EqualizerBars active className="h-3.5" />
              </span>
              <p className="text-neutral-100 text-xs md:text-sm font-medium line-clamp-2">
                “{activeText}”
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AIVoiceoverPanel;
