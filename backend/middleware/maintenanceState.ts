// Singleton module lưu trạng thái maintenance mode (in-memory)
// Server restart = tự tắt maintenance → hợp lý vì deploy code mới = muốn site hoạt động lại

interface MaintenanceState {
  enabled: boolean;
  message: string;
  enabledAt: Date | null;
  enabledBy: string;
}

const state: MaintenanceState = {
  enabled: false,
  message: '',
  enabledAt: null,
  enabledBy: '',
};

export const isEnabled = (): boolean => state.enabled;

export const enable = (message: string, adminUsername: string): void => {
  state.enabled = true;
  state.message = message || 'Hệ thống đang bảo trì, vui lòng quay lại sau.';
  state.enabledAt = new Date();
  state.enabledBy = adminUsername;
};

export const disable = (): void => {
  state.enabled = false;
  state.message = '';
  state.enabledAt = null;
  state.enabledBy = '';
};

export const getState = (): MaintenanceState => ({ ...state });
