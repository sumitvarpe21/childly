export const SCREEN_TIME_PRESETS = [0, 15, 30, 45, 60] as const;
export const MAX_SCREEN_TIME_MINUTES = 240;

export interface ScreenTimeStatus {
  dailyMinutesLimit: number;
  dailySecondsWatched: number;
  isUnlimited: boolean;
  remainingSeconds: number | null;
  limitReached: boolean;
}

export function computeScreenTimeStatus(
  dailyMinutesLimit: number,
  dailySecondsWatched: number
): ScreenTimeStatus {
  const safeLimit =
    Number.isFinite(dailyMinutesLimit) && dailyMinutesLimit > 0
      ? Math.min(MAX_SCREEN_TIME_MINUTES, Math.floor(dailyMinutesLimit))
      : 0;
  const safeWatched =
    Number.isFinite(dailySecondsWatched) && dailySecondsWatched > 0
      ? Math.floor(dailySecondsWatched)
      : 0;

  if (safeLimit === 0) {
    return {
      dailyMinutesLimit: 0,
      dailySecondsWatched: safeWatched,
      isUnlimited: true,
      remainingSeconds: null,
      limitReached: false,
    };
  }

  const limitSeconds = safeLimit * 60;
  const remainingSeconds = Math.max(0, limitSeconds - safeWatched);
  return {
    dailyMinutesLimit: safeLimit,
    dailySecondsWatched: safeWatched,
    isUnlimited: false,
    remainingSeconds,
    limitReached: safeWatched >= limitSeconds,
  };
}

export function mergeElapsedWatchSeconds(params: {
  storedDate: string;
  storedSeconds: number;
  todayDate: string;
  deltaSeconds: number;
}): { watchDate: string; totalSeconds: number } {
  const base =
    params.storedDate === params.todayDate && params.storedSeconds > 0
      ? Math.floor(params.storedSeconds)
      : 0;
  const delta =
    Number.isFinite(params.deltaSeconds) && params.deltaSeconds > 0
      ? Math.floor(params.deltaSeconds)
      : 0;
  return {
    watchDate: params.todayDate,
    totalSeconds: Math.min(86_400, base + delta),
  };
}

export function formatRemainingShort(remainingSeconds: number): string {
  const clamped = Math.max(0, Math.floor(remainingSeconds));
  if (clamped === 0) return "0m left";
  if (clamped < 60) return "<1m left";
  const mins = Math.ceil(clamped / 60);
  return `${mins}m left`;
}

export function formatMinutesWatched(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  if (safe < 60) return `${safe}s`;
  const mins = Math.floor(safe / 60);
  return `${mins}m`;
}
