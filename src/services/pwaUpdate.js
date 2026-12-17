import { registerSW } from 'virtual:pwa-register';

const DISMISSED_AT_KEY = 'pwa-update-dismissed-at';
const DISMISS_TTL_MS = 24 * 60 * 60 * 1000;

let updateSWFn = null;
let needsRefresh = false;
const listeners = new Set();

function isDismissedRecently() {
  if (typeof window === 'undefined') return false;
  const raw = window.localStorage.getItem(DISMISSED_AT_KEY);
  if (!raw) return false;

  const timestamp = Number(raw);
  if (!Number.isFinite(timestamp)) {
    window.localStorage.removeItem(DISMISSED_AT_KEY);
    return false;
  }

  return Date.now() - timestamp < DISMISS_TTL_MS;
}

function notifyListeners() {
  listeners.forEach((listener) => listener(needsRefresh));
}

export function initPwaUpdate() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  if (updateSWFn) return;

  updateSWFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      if (isDismissedRecently()) return;
      needsRefresh = true;
      notifyListeners();
    },
    onOfflineReady() {
      console.log('App disponivel para uso offline.');
    },
  });
}

export function subscribeToPwaUpdate(listener) {
  listeners.add(listener);
  if (needsRefresh && !isDismissedRecently()) {
    listener(true);
  }
  return () => {
    listeners.delete(listener);
  };
}

export function applyPwaUpdate() {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(DISMISSED_AT_KEY);
  }
  needsRefresh = false;
  notifyListeners();
  updateSWFn?.(true);
}

export function dismissPwaUpdate() {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(DISMISSED_AT_KEY, String(Date.now()));
  }
  needsRefresh = false;
  notifyListeners();
}
