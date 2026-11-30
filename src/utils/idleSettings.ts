// Auto-logout (idle) time, chosen on the Settings page and remembered in
// this browser. 0 means "never auto-logout for inactivity" - the 8-hour
// maximum session limit still applies either way.

export const IDLE_MINUTES_KEY = "fm_idle_minutes";
export const DEFAULT_IDLE_MINUTES = 120;

export const IDLE_OPTIONS: { minutes: number; label: string }[] = [
  { minutes: 30, label: "30 minutes" },
  { minutes: 60, label: "1 hour" },
  { minutes: 120, label: "2 hours (recommended)" },
  { minutes: 240, label: "4 hours" },
  { minutes: 0, label: "Off - only the 8-hour session limit" },
];

export const getIdleMinutes = (): number => {
  try {
    const raw = localStorage.getItem(IDLE_MINUTES_KEY);
    if (raw === null) return DEFAULT_IDLE_MINUTES;
    const value = Number(raw);
    return IDLE_OPTIONS.some((o) => o.minutes === value)
      ? value
      : DEFAULT_IDLE_MINUTES;
  } catch {
    return DEFAULT_IDLE_MINUTES;
  }
};

export const setIdleMinutes = (minutes: number) => {
  try {
    localStorage.setItem(IDLE_MINUTES_KEY, String(minutes));
  } catch {
    // storage blocked - the default will be used
  }
};
