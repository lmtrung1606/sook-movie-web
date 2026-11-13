import React, { useEffect, useRef } from 'react';
import { useAIVoiceover } from '../hooks/useAIVoiceover';

/**
 * Bảng điều khiển "AI Thuyết Minh Tự Động (Beta)" cho 100% phim (kể cả phim chỉ có Vietsub)
 * Refs: REQ-DUB-007, REQ-DUB-008, REQ-DUB-009, REQ-DUB-010
 */
const AIVoiceoverPanel = ({
  videoRef,
  imdbId,
  isSeries = false,
  seasonNumber = 1,
  episodeNumber = 1,
  isNativeDubActive = false,
  onSyncBroadcast,
  remoteSyncEvent,
}) => {
  const fileInputRef = useRef(null);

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
    applyRemoteSyncState,
  } = useAIVoiceover({
    videoRef,
    imdbId,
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

  const statusBadgeColor = {
    idle: 'bg-gray-800 text-gray-400 border-gray-700',
    loading: 'bg-amber-950/80 text-amber-300 border-amber-500/50',
    translating: 'bg-sky-950/80 text-sky-300 border-sky-500/50',
    ready: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/50',
    'no-subs': 'bg-orange-950/80 text-orange-300 border-orange-500/50',
    error: 'bg-red-950/80 text-red-300 border-red-500/50',
  }[status] || 'bg-gray-800 text-gray-400 border-gray-700';

  return (
    <div className="bg-gradient-to-r from-[#161b22] via-[#171717] to-[#141f1a] border border-emerald-900/50 rounded-xl p-4 md:p-5 mb-6 shadow-xl">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-xl shrink-0">
            🎙️
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-white font-bold text-sm md:text-base">
                AI Thuyết Minh Tự Động
              </h3>
              <span className="text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                Beta
              </span>
              {cuesCount > 0 && enabled && (
                <span className="text-xs text-gray-400">({cuesCount} câu thoại)</span>
              )}
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              {isNativeDubActive
                ? 'Nguồn phát hiện tại đã có sẵn Thuyết Minh / Lồng Tiếng gốc chuẩn phòng thu.'
                : 'Đọc thuyết minh tiếng Việt tự động kết hợp hạ nhỏ tiếng phim nền (Audio Ducking) cho phim chỉ có Vietsub.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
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
            className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#242424] hover:bg-[#323232] text-gray-200 border border-gray-700 transition flex items-center gap-1.5"
            title="Tải file phụ đề .srt hoặc .vtt từ thiết bị của bạn"
          >
            <span>📂</span>
            <span>Nạp .SRT/.VTT</span>
          </button>

          <button
            type="button"
            onClick={() => toggleEnabled(!enabled)}
            className={`px-4 py-2 rounded-lg text-xs md:text-sm font-bold transition-all shadow-md flex items-center gap-2 ${
              enabled
                ? 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-emerald-900/50'
                : 'bg-[#262626] hover:bg-[#363636] text-white border border-gray-700'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                enabled ? 'bg-black animate-pulse' : 'bg-gray-400'
              }`}
            />
            {enabled ? 'Đang Bật AI' : 'Bật AI Thuyết Minh'}
          </button>
        </div>
      </div>

      {/* Expanded Control Bar when Enabled */}
      {enabled && (
        <div className="mt-4 pt-4 border-t border-gray-800/80 space-y-3">
          {/* Status & Subtitle Track Selector */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium ${statusBadgeColor}`}>
              {(status === 'loading' || status === 'translating') && (
                <span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
              )}
              <span>{statusMessage}</span>
            </div>

            {tracks.length > 0 && (
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-400 whitespace-nowrap">Bản phụ đề:</label>
                <select
                  value={selectedTrackId}
                  onChange={(e) => {
                    if (e.target.value !== 'manual') {
                      selectTrack(e.target.value);
                    }
                  }}
                  className="bg-[#1f1f1f] text-white text-xs border border-gray-700 rounded-lg px-2.5 py-1.5 outline-none focus:border-emerald-500"
                >
                  {selectedTrackId === 'manual' && (
                    <option value="manual">📂 File tải lên từ máy</option>
                  )}
                  {tracks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Audio Ducking & Sync Offset Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-black/40 p-3 rounded-lg border border-gray-800/80">
            {/* Ducking Volume Slider */}
            <div className="flex items-center justify-between gap-3">
              <div className="text-xs">
                <span className="text-gray-300 font-semibold">Âm lượng phim nền khi đọc:</span>{' '}
                <span className="text-emerald-400 font-bold">{Math.round(duckRatio * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="0.6"
                step="0.05"
                value={duckRatio}
                onChange={(e) => setDuckRatio(parseFloat(e.target.value))}
                className="w-28 md:w-36 accent-emerald-500 cursor-pointer"
              />
            </div>

            {/* Sync Offset Buttons */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-gray-300 font-semibold">Căn nhịp thoại:</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => adjustSyncOffset(-0.5)}
                  className="px-2.5 py-1 rounded bg-[#252525] hover:bg-[#353535] text-xs font-bold text-gray-200 border border-gray-700 transition"
                  title="Đọc sớm hơn 0.5 giây"
                >
                  -0.5s
                </button>
                <button
                  type="button"
                  onClick={resetSyncOffset}
                  className="px-2.5 py-1 rounded bg-[#1b1b1b] hover:bg-[#2a2a2a] text-xs font-mono font-bold text-emerald-400 border border-gray-800 min-w-[58px] text-center"
                  title="Đặt lại độ lệch về 0.0s"
                >
                  {syncOffset > 0 ? `+${syncOffset.toFixed(1)}s` : `${syncOffset.toFixed(1)}s`}
                </button>
                <button
                  type="button"
                  onClick={() => adjustSyncOffset(0.5)}
                  className="px-2.5 py-1 rounded bg-[#252525] hover:bg-[#353535] text-xs font-bold text-gray-200 border border-gray-700 transition"
                  title="Đọc trễ hơn 0.5 giây"
                >
                  +0.5s
                </button>
              </div>
            </div>
          </div>

          {/* Live Spoken Line Preview */}
          {activeText && (
            <div className="bg-emerald-950/30 border border-emerald-800/40 rounded-lg px-3.5 py-2 flex items-center gap-2.5">
              <span className="text-emerald-400 text-sm animate-pulse">🔊</span>
              <p className="text-emerald-100 text-xs md:text-sm italic line-clamp-2">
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
