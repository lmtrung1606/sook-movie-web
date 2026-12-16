import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import apiClient from '../utils/apiClient';
import socket from '../services/socket';
import {
  SEASONAL_THEME_META,
  isValidThemeMode,
  resolveEffectiveSeasonalTheme,
} from '../utils/seasonalThemeCore';

const STORAGE_KEY = 'sook_seasonal_theme_mode';
const CHANNEL_NAME = 'sook_seasonal_theme_sync';

function readCachedMode() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return isValidThemeMode(saved) ? saved : 'auto';
  } catch {
    return 'auto';
  }
}

const SeasonalThemeContext = createContext({
  mode: 'auto',
  effectiveTheme: 'none',
  themeMeta: SEASONAL_THEME_META.none,
  updatedBy: 'system',
  updatedAt: null,
  refreshTheme: async () => {},
  applyThemePayload: () => {},
});

export function SeasonalThemeProvider({ children }) {
  const [themeState, setThemeState] = useState(() => {
    const initialMode = readCachedMode();
    return {
      mode: initialMode,
      effectiveTheme: resolveEffectiveSeasonalTheme(initialMode),
      updatedBy: 'system',
      updatedAt: null,
    };
  });

  const applyThemePayload = useCallback((payload, broadcastCrossTab = false) => {
    if (!payload || !isValidThemeMode(payload.mode)) return;
    const resolved =
      payload.effectiveTheme && payload.effectiveTheme !== 'auto'
        ? payload.effectiveTheme
        : resolveEffectiveSeasonalTheme(payload.mode);

    try {
      localStorage.setItem(STORAGE_KEY, payload.mode);
    } catch {
      // Ignore private storage quota errors
    }

    const nextState = {
      mode: payload.mode,
      effectiveTheme: resolved,
      updatedBy: payload.updatedBy || 'system',
      updatedAt: payload.updatedAt || null,
    };

    setThemeState(nextState);

    if (broadcastCrossTab && typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel(CHANNEL_NAME);
        ch.postMessage(nextState);
        ch.close();
      } catch {
        // Ignore unsupported BroadcastChannel environments
      }
    }
  }, []);

  const refreshTheme = useCallback(async () => {
    try {
      const res = await apiClient.get('/api/admin/theme');
      if (res?.data) {
        applyThemePayload(res.data, false);
      }
    } catch {
      // Giữ fallback lịch tự động local nếu mạng tạm gián đoạn
    }
  }, [applyThemePayload]);

  useEffect(() => {
    refreshTheme();

    // Lắng nghe realtime từ Backend qua Socket.IO (khi đang ở Lobby / Room / Watch / Admin)
    const handleSocketUpdate = (payload) => {
      applyThemePayload(payload, false);
    };
    socket.on('seasonal-theme-updated', handleSocketUpdate);

    // Lắng nghe đồng bộ tức thời giữa các Tab cùng trình duyệt (ví dụ Admin đổi ở Tab 1 -> Tab 2 cập nhật 0ms)
    let channel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = (event) => {
          if (event?.data) applyThemePayload(event.data, false);
        };
      } catch {
        channel = null;
      }
    }

    const handleStorage = (event) => {
      if (event.key === STORAGE_KEY && isValidThemeMode(event.newValue)) {
        applyThemePayload({ mode: event.newValue }, false);
      }
    };
    window.addEventListener('storage', handleStorage);

    // Khi user quay lại tab đang mở Trang Chủ (nơi socket chưa autoConnect), đồng bộ nhẹ nhàng
    const handleVisibility = () => {
      if (!document.hidden && !socket.connected) {
        refreshTheme();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // Tự động tính lại effectiveTheme mỗi 60s nếu đang để mode = 'auto' và vừa bước qua mốc 00:00
    const clockTimer = setInterval(() => {
      setThemeState((prev) => {
        if (prev.mode !== 'auto') return prev;
        const recalculated = resolveEffectiveSeasonalTheme('auto');
        if (recalculated === prev.effectiveTheme) return prev;
        return { ...prev, effectiveTheme: recalculated };
      });
    }, 60000);

    return () => {
      socket.off('seasonal-theme-updated', handleSocketUpdate);
      if (channel) channel.close();
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(clockTimer);
    };
  }, [applyThemePayload, refreshTheme]);

  // Gắn data-seasonal-theme lên thẻ <html> để CSS toàn cục có thể tinh chỉnh viền sáng tinh tế nếu cần
  useEffect(() => {
    document.documentElement.setAttribute('data-seasonal-theme', themeState.effectiveTheme);
  }, [themeState.effectiveTheme]);

  const contextValue = useMemo(
    () => ({
      mode: themeState.mode,
      effectiveTheme: themeState.effectiveTheme,
      themeMeta: SEASONAL_THEME_META[themeState.effectiveTheme] || SEASONAL_THEME_META.none,
      updatedBy: themeState.updatedBy,
      updatedAt: themeState.updatedAt,
      refreshTheme,
      applyThemePayload,
    }),
    [themeState, refreshTheme, applyThemePayload]
  );

  return (
    <SeasonalThemeContext.Provider value={contextValue}>
      {children}
    </SeasonalThemeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSeasonalTheme() {
  return useContext(SeasonalThemeContext);
}
