import { NextRequest } from "next/server";
import { prisma } from "./prisma";

export interface RateLimitConfig {
  maxAttempts: number;
  windowMs: number;
  blockDurationMs: number;
}

export interface RateLimitState {
  attempts: number;
  windowStartMs: number;
  blockedUntilMs: number | null;
}

export interface RateLimitEvaluation {
  allowed: boolean;
  remainingAttempts: number;
  retryAfterSeconds: number;
  nextState: RateLimitState;
}

export const RATE_LIMIT_CONFIGS = {
  LOGIN_IP: {
    maxAttempts: 10,
    windowMs: 15 * 60 * 1000,
    blockDurationMs: 15 * 60 * 1000,
  },
  LOGIN_EMAIL: {
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000,
    blockDurationMs: 15 * 60 * 1000,
  },
  PIN_VERIFY: {
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000,
    blockDurationMs: 15 * 60 * 1000,
  },
  ADMIN_AUTH: {
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000,
    blockDurationMs: 15 * 60 * 1000,
  },
  RECOVERY_EMAIL: {
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000,
    blockDurationMs: 15 * 60 * 1000,
  },
  OTP_VERIFY: {
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000,
    blockDurationMs: 15 * 60 * 1000,
  },
  REGISTER_IP: {
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000,
    blockDurationMs: 15 * 60 * 1000,
  },
} satisfies Record<string, RateLimitConfig>;

/**
 * Pure state machine for evaluating and updating a rate-limit bucket.
 * When `increment` is false, checks whether the caller is currently blocked.
 * When `increment` is true, records one attempt and activates a block once `maxAttempts` is exceeded.
 */
export function evaluateRateLimitTransition(
  current: RateLimitState | null,
  config: RateLimitConfig,
  nowMs: number,
  increment: boolean
): RateLimitEvaluation {
  if (current?.blockedUntilMs && current.blockedUntilMs > nowMs) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((current.blockedUntilMs - nowMs) / 1000)
    );
    return {
      allowed: false,
      remainingAttempts: 0,
      retryAfterSeconds,
      nextState: current,
    };
  }

  const windowExpired =
    !current ||
    nowMs - current.windowStartMs >= config.windowMs ||
    (current.blockedUntilMs !== null && current.blockedUntilMs <= nowMs);

  const baseAttempts = windowExpired ? 0 : current.attempts;
  const baseWindowStart = windowExpired ? nowMs : current.windowStartMs;

  if (!increment) {
    return {
      allowed: true,
      remainingAttempts: Math.max(0, config.maxAttempts - baseAttempts),
      retryAfterSeconds: 0,
      nextState: {
        attempts: baseAttempts,
        windowStartMs: baseWindowStart,
        blockedUntilMs: null,
      },
    };
  }

  const nextAttempts = baseAttempts + 1;
  if (nextAttempts > config.maxAttempts) {
    const blockedUntilMs = nowMs + config.blockDurationMs;
    return {
      allowed: false,
      remainingAttempts: 0,
      retryAfterSeconds: Math.max(1, Math.ceil(config.blockDurationMs / 1000)),
      nextState: {
        attempts: nextAttempts,
        windowStartMs: baseWindowStart,
        blockedUntilMs,
      },
    };
  }

  return {
    allowed: true,
    remainingAttempts: Math.max(0, config.maxAttempts - nextAttempts),
    retryAfterSeconds: 0,
    nextState: {
      attempts: nextAttempts,
      windowStartMs: baseWindowStart,
      blockedUntilMs: null,
    },
  };
}

// Secondary in-memory fallback so rate limiting keeps working even if a DB query hiccups
const memoryBuckets = new Map<string, RateLimitState>();

async function applyBucketTransition(
  key: string,
  config: RateLimitConfig,
  increment: boolean
): Promise<RateLimitEvaluation> {
  const nowMs = Date.now();
  try {
    const row = await prisma.rateLimitBucket.findUnique({ where: { key } });
    const current: RateLimitState | null = row
      ? {
          attempts: row.attempts,
          windowStartMs: row.windowStart.getTime(),
          blockedUntilMs: row.blockedUntil ? row.blockedUntil.getTime() : null,
        }
      : null;

    const evaluation = evaluateRateLimitTransition(
      current,
      config,
      nowMs,
      increment
    );
    memoryBuckets.set(key, evaluation.nextState);

    if (increment) {
      await prisma.rateLimitBucket.upsert({
        where: { key },
        create: {
          key,
          attempts: evaluation.nextState.attempts,
          windowStart: new Date(evaluation.nextState.windowStartMs),
          blockedUntil: evaluation.nextState.blockedUntilMs
            ? new Date(evaluation.nextState.blockedUntilMs)
            : null,
        },
        update: {
          attempts: evaluation.nextState.attempts,
          windowStart: new Date(evaluation.nextState.windowStartMs),
          blockedUntil: evaluation.nextState.blockedUntilMs
            ? new Date(evaluation.nextState.blockedUntilMs)
            : null,
        },
      });
    }

    return evaluation;
  } catch {
    const memCurrent = memoryBuckets.get(key) ?? null;
    const evaluation = evaluateRateLimitTransition(
      memCurrent,
      config,
      nowMs,
      increment
    );
    memoryBuckets.set(key, evaluation.nextState);
    return evaluation;
  }
}

export async function checkRateLimit(
  keys: Array<{ key: string; config: RateLimitConfig }>
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  let maxRetry = 0;
  for (const entry of keys) {
    const res = await applyBucketTransition(entry.key, entry.config, false);
    if (!res.allowed) {
      maxRetry = Math.max(maxRetry, res.retryAfterSeconds);
    }
  }
  return {
    allowed: maxRetry === 0,
    retryAfterSeconds: maxRetry,
  };
}

export async function recordRateLimitAttempt(
  keys: Array<{ key: string; config: RateLimitConfig }>
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  let maxRetry = 0;
  for (const entry of keys) {
    const res = await applyBucketTransition(entry.key, entry.config, true);
    if (!res.allowed) {
      maxRetry = Math.max(maxRetry, res.retryAfterSeconds);
    }
  }
  return {
    allowed: maxRetry === 0,
    retryAfterSeconds: maxRetry,
  };
}

export async function clearRateLimits(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  for (const k of keys) {
    memoryBuckets.delete(k);
  }
  await prisma.rateLimitBucket
    .deleteMany({ where: { key: { in: keys } } })
    .catch(() => {});
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return (
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("cf-connecting-ip")?.trim() ||
    "unknown"
  );
}

export function formatRetryAfterMessage(
  retryAfterSeconds: number,
  actionLabel = "attempts"
): string {
  const mins = Math.floor(retryAfterSeconds / 60);
  const secs = retryAfterSeconds % 60;
  const waitText = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  return `Too many ${actionLabel}. Please wait ${waitText} before trying again.`;
}
