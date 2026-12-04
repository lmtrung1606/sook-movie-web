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

const VOICE_MODE_OPTIONS = [
  {
    id: 'auto-duet',
    icon: '🎭',
    label: 'Đối đáp Nam - Nữ',
    desc: 'Tự động đổi giọng Nam / Nữ theo đại từ & ngữ cảnh nhân vật',
  },
  {
    id: 'female',
    icon: '👩',
    label: 'Giọng Nữ',
    desc: 'Giọng Nữ trong trẻo, truyền cảm xuyên suốt phim',
  },
  {
    id: 'male',
    icon: '👨',
    label: 'Giọng Nam',
    desc: 'Giọng Nam trầm ấm, mạnh mẽ xuyên suốt phim',
  },
];

/**
 * Bảng điều khiển "AI Thuyết Minh Tự Động V2 — Đa Giọng Đọc & Ngữ Cảnh Điện Ảnh"
 * Refs: REQ-DUB-007..010, REQ-MVD-001..005
 */
const AIVoiceoverPanel = ({
  videoRef,
  imdbId,
  movieQuality = 'FHD',
  movieContext = null,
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
    activeRole,
    voiceMode,
    preferNativeNeural,
    hasNativeNeuralVoices,
    capabilities,
    duckRatio,
    syncOffset,
    toggleEnabled,
    setVoiceMode,
    setPreferNativeNeural,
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
    movieContext,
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

  const statusBadgeColor =
    {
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
                AI Thuyết Minh Đa Giọng Đọc
              </h3>
              <span className="text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                V2
              </span>
              {capabilities.contextAI && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40">
                  ✨ Ngữ cảnh Gemini
                </span>
              )}
              {capabilities.studioMultiVoice && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/40">
                  🎧 Studio WaveNet
                </span>
              )}
              {cuesCount > 0 && enabled && (
                <span className="text-xs text-gray-400">({cuesCount} câu thoại)</span>
              )}
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              {isNativeDubActive
                ? 'Nguồn phát hiện tại đã có sẵn Thuyết Minh / Lồng Tiếng gốc chuẩn phòng thu.'
                : 'Hỗ trợ Đối đáp 2 vai Nam - Nữ tự động, ưu tiên phụ đề WEB-DL chuẩn HD & hạ tiếng nền.'}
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
            <div
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium ${statusBadgeColor}`}
            >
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
                      setShowSyncPicker(false);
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

          {/* Multi-Voice Selector Row (REQ-MVD-004) */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 bg-black/40 p-3 rounded-lg border border-gray-800/80">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-gray-300 font-semibold mr-1">Chế độ giọng đọc:</span>
              {VOICE_MODE_OPTIONS.map((opt) => {
                const active = voiceMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setVoiceMode(opt.id)}
                    title={opt.desc}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 border ${
                      active
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60 shadow-sm'
                        : 'bg-[#1f1f1f] text-gray-400 border-gray-800 hover:bg-[#2b2b2b] hover:text-gray-200'
                    }`}
                  >
                    <span>{opt.icon}</span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {hasNativeNeuralVoices && (
              <button
                type="button"
                onClick={() => setPreferNativeNeural(!preferNativeNeural)}
                title="Trình duyệt của bạn hỗ trợ sẵn giọng Neural bản địa (Microsoft NamMinh / HoaiMy)"
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition self-start md:self-auto flex items-center gap-1.5 ${
                  preferNativeNeural
                    ? 'bg-sky-500/20 text-sky-300 border-sky-500/60'
                    : 'bg-[#1d1d1d] text-gray-400 border-gray-800 hover:text-gray-200'
                }`}
              >
                <span>⚡</span>
                <span>Giọng Neural Trình Duyệt (NamMinh/HoaiMy)</span>
              </button>
            )}
          </div>

          {/* Audio Ducking & Sync Offset Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 bg-black/40 p-3 rounded-lg border border-gray-800/80">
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

            {/* Sync Offset Buttons + 1-Click Visual Sync */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-gray-300 font-semibold">Căn nhịp thoại:</span>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => adjustSyncOffset(-5)}
                  className="px-2 py-1 rounded bg-[#252525] hover:bg-[#353535] text-xs font-bold text-gray-300 border border-gray-700 transition"
                  title="Đọc sớm hơn 5 giây"
                >
                  -5s
                </button>
                <button
                  type="button"
                  onClick={() => adjustSyncOffset(-0.5)}
                  className="px-2 py-1 rounded bg-[#252525] hover:bg-[#353535] text-xs font-bold text-gray-200 border border-gray-700 transition"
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
                  className="px-2 py-1 rounded bg-[#252525] hover:bg-[#353535] text-xs font-bold text-gray-200 border border-gray-700 transition"
                  title="Đọc trễ hơn 0.5 giây"
                >
                  +0.5s
                </button>
                <button
                  type="button"
                  onClick={() => adjustSyncOffset(5)}
                  className="px-2 py-1 rounded bg-[#252525] hover:bg-[#353535] text-xs font-bold text-gray-300 border border-gray-700 transition"
                  title="Đọc trễ hơn 5 giây"
                >
                  +5s
                </button>

                {cuesCount > 0 && (
                  <button
                    type="button"
                    onClick={handleToggleSyncPicker}
                    className={`ml-1 px-2.5 py-1 rounded text-xs font-bold border transition flex items-center gap-1 ${
                      showSyncPicker
                        ? 'bg-emerald-600 text-white border-emerald-400'
                        : 'bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-300 border-emerald-700/60'
                    }`}
                    title="Chọn đúng câu đang hiện trên màn hình để khớp nhịp tự động bằng 1 cú click"
                  >
                    <span>🎯</span>
                    <span>Khớp câu</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 1-Click Visual Cue Sync Drawer */}
          {showSyncPicker && (
            <div className="bg-[#121619] border border-emerald-800/50 rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-gray-300">
                  🎯{' '}
                  <span className="font-semibold text-white">
                    Chọn câu thoại đang xuất hiện trên màn hình
                  </span>{' '}
                  — hệ thống sẽ tự tính độ lệch giây chuẩn cho cả bộ phim:
                </p>
                <button
                  type="button"
                  onClick={handleRefreshNearbyCues}
                  className="text-xs px-2.5 py-1 rounded bg-[#222] hover:bg-[#333] text-emerald-300 border border-gray-700 shrink-0"
                >
                  🔄 Làm mới mốc hiện tại
                </button>
              </div>
              <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
                {nearbyCues.length === 0 ? (
                  <p className="text-xs text-gray-500 py-2 text-center">
                    Không có câu thoại nào quanh mốc thời gian này. Hãy tua tới đoạn nhân vật đang nói rồi bấm Làm mới!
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
                      className="w-full text-left px-3 py-1.5 rounded bg-[#1b2024] hover:bg-emerald-900/50 border border-transparent hover:border-emerald-600/50 transition flex items-center gap-3 text-xs"
                    >
                      <span className="font-mono text-emerald-400 shrink-0">
                        {formatSecondsMMSS(c.start)}
                      </span>
                      <span className="shrink-0" title={c.role === 'M' ? 'Vai Nam' : 'Vai Nữ'}>
                        {c.role === 'M' ? '👨' : '👩'}
                      </span>
                      <span className="text-gray-200 truncate">{c.displayText}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Live Spoken Line Preview with Active Role Badge */}
          {activeText && (
            <div className="bg-emerald-950/30 border border-emerald-800/40 rounded-lg px-3.5 py-2 flex items-center gap-2.5">
              <span className="text-emerald-400 text-sm animate-pulse">🔊</span>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 border ${
                  activeRole === 'M'
                    ? 'bg-sky-950/80 text-sky-300 border-sky-700/60'
                    : 'bg-pink-950/80 text-pink-300 border-pink-700/60'
                }`}
              >
                {activeRole === 'M' ? '👨 Nam' : '👩 Nữ'}
              </span>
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
