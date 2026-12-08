'use client';

import * as React from 'react';
import {
  Bell,
  Check,
  Copy,
  Info,
  Mail,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Share2,
  Smartphone,
  Trash2,
  Volume2,
} from 'lucide-react';

import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

type BellInterval = {
  id: string;
  totalSeconds: number;
};

type TimerSettings = {
  durationSeconds: number;
  intervals: BellInterval[];
};

type TimeInputDraft = {
  minutes: string;
  seconds: string;
};

type TimerStatus = 'idle' | 'running' | 'paused' | 'complete';

type WakeLockHandle = {
  release: () => Promise<void>;
};

const DEFAULT_INTERVALS: BellInterval[] = [
  { id: 'bell-1', totalSeconds: 5 * 60 },
  { id: 'bell-2', totalSeconds: 10 * 60 },
  { id: 'bell-3', totalSeconds: 15 * 60 },
];

const DEFAULT_DURATION = 15 * 60;
const MAX_INTERVALS = 9;
const MAX_MINUTES = 24 * 60;

function capDuration(totalSeconds: number) {
  return Math.max(0, Math.min(totalSeconds, MAX_MINUTES * 60));
}

function createInterval(totalSeconds: number): BellInterval {
  const safeSeconds = Math.max(1, capDuration(totalSeconds));

  return {
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `bell-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    totalSeconds: safeSeconds,
  };
}

function cloneDefaultIntervals() {
  return DEFAULT_INTERVALS.map((interval) =>
    createInterval(interval.totalSeconds),
  );
}

function createTimeInputDraft(totalSeconds: number): TimeInputDraft {
  return {
    minutes: String(Math.floor(totalSeconds / 60)),
    seconds: String(totalSeconds % 60),
  };
}

function createIntervalInputDrafts(intervals: BellInterval[]) {
  return Object.fromEntries(
    intervals.map((interval) => [
      interval.id,
      createTimeInputDraft(interval.totalSeconds),
    ]),
  );
}

function normalizeTimeInput(rawValue: string, maximum: number) {
  if (rawValue === '') {
    return '';
  }

  const parsed = Number.parseInt(rawValue, 10);
  return Number.isFinite(parsed)
    ? String(Math.min(maximum, Math.max(0, parsed)))
    : '';
}

function timeInputValue(value: string) {
  return value === '' ? 0 : Number.parseInt(value, 10) || 0;
}

function formatClock(totalSeconds: number) {
  const rounded = Math.max(0, Math.ceil(totalSeconds));
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function formatDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  if (minutes === 0) {
    return `${seconds}s`;
  }

  if (seconds === 0) {
    return `${minutes}m`;
  }

  return `${minutes}m ${seconds}s`;
}

function parsePositiveSeconds(value: string | null) {
  if (!value) {
    return null;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? capDuration(parsed) : null;
}

function parseSharedSettings(): TimerSettings | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const params = new URLSearchParams(window.location.search);
  const encoded = params.get('bells');
  const durationSeconds = parsePositiveSeconds(
    params.get('length') ?? params.get('duration'),
  );

  const parsed = encoded
    ?.split(',')
    .map((value) => Number.parseInt(value, 10))
    .filter((value) => Number.isFinite(value) && value > 0)
    .slice(0, MAX_INTERVALS);

  if (!durationSeconds && (!parsed || parsed.length === 0)) {
    return null;
  }

  const intervals =
    parsed && parsed.length > 0
      ? parsed.map((totalSeconds) => createInterval(totalSeconds))
      : cloneDefaultIntervals();
  const fallbackDuration = intervals.at(-1)?.totalSeconds ?? DEFAULT_DURATION;

  return {
    durationSeconds: durationSeconds ?? fallbackDuration,
    intervals,
  };
}

function readSavedSettings(): TimerSettings | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const savedSettings = window.localStorage.getItem('stillbell-settings');
    if (savedSettings) {
      const values = JSON.parse(savedSettings) as {
        durationSeconds?: unknown;
        intervals?: unknown;
      };
      const intervals = Array.isArray(values.intervals)
        ? values.intervals
            .filter((value) => Number.isFinite(value) && value > 0)
            .slice(0, MAX_INTERVALS)
            .map((totalSeconds) => createInterval(Number(totalSeconds)))
        : cloneDefaultIntervals();
      const savedDuration =
        typeof values.durationSeconds === 'number' &&
        Number.isFinite(values.durationSeconds) &&
        values.durationSeconds > 0
          ? capDuration(values.durationSeconds)
          : (intervals.at(-1)?.totalSeconds ?? DEFAULT_DURATION);

      return {
        durationSeconds: savedDuration,
        intervals: intervals.length > 0 ? intervals : cloneDefaultIntervals(),
      };
    }

    const saved = window.localStorage.getItem('stillbell-intervals');
    if (!saved) {
      return null;
    }

    const values = JSON.parse(saved) as number[];
    const intervals = values
      .filter((value) => Number.isFinite(value) && value > 0)
      .slice(0, MAX_INTERVALS)
      .map((totalSeconds) => createInterval(Number(totalSeconds)));

    return intervals.length > 0
      ? {
          durationSeconds: intervals.at(-1)?.totalSeconds ?? DEFAULT_DURATION,
          intervals,
        }
      : null;
  } catch {
    return null;
  }
}

export default function Home() {
  const [intervals, setIntervals] =
    React.useState<BellInterval[]>(DEFAULT_INTERVALS);
  const [duration, setDuration] = React.useState(DEFAULT_DURATION);
  const [durationInput, setDurationInput] = React.useState<TimeInputDraft>(() =>
    createTimeInputDraft(DEFAULT_DURATION),
  );
  const [intervalInputs, setIntervalInputs] = React.useState<
    Record<string, TimeInputDraft>
  >(() => createIntervalInputDrafts(DEFAULT_INTERVALS));
  const [status, setStatus] = React.useState<TimerStatus>('idle');
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);
  const [completedBells, setCompletedBells] = React.useState<number[]>([]);
  const [shareMessage, setShareMessage] = React.useState(
    'Keep your phone unlocked and this page open so the bells can sound.',
  );
  const [validationAttempted, setValidationAttempted] = React.useState(false);
  const [hydrated, setHydrated] = React.useState(false);

  const bellAudioRef = React.useRef<HTMLAudioElement | null>(null);
  const bellTimeoutsRef = React.useRef<number[]>([]);
  const completedBellRef = React.useRef<Set<number>>(new Set());
  const startBellPlayedRef = React.useRef(false);
  const startedAtRef = React.useRef(0);
  const wakeLockRef = React.useRef<WakeLockHandle | null>(null);

  React.useEffect(() => {
    let isActive = true;

    queueMicrotask(() => {
      if (!isActive) {
        return;
      }

      const settings = parseSharedSettings() ?? readSavedSettings();
      const nextIntervals = settings?.intervals ?? cloneDefaultIntervals();
      const nextDuration = settings?.durationSeconds ?? DEFAULT_DURATION;
      setIntervals(nextIntervals);
      setDuration(nextDuration);
      setDurationInput(createTimeInputDraft(nextDuration));
      setIntervalInputs(createIntervalInputDrafts(nextIntervals));
      setHydrated(true);
    });

    return () => {
      isActive = false;
    };
  }, []);

  React.useEffect(
    () => () => {
      bellTimeoutsRef.current.forEach((timeoutId) =>
        window.clearTimeout(timeoutId),
      );
    },
    [],
  );

  React.useEffect(() => {
    if (!hydrated) {
      return;
    }

    try {
      window.localStorage.setItem(
        'stillbell-settings',
        JSON.stringify({
          durationSeconds: duration,
          intervals: intervals.map((interval) => interval.totalSeconds),
        }),
      );
    } catch {
      // Local storage is a convenience only; the timer still works without it.
    }
  }, [duration, hydrated, intervals]);

  const allFieldsComplete =
    durationInput.minutes !== '' &&
    durationInput.seconds !== '' &&
    intervals.every((interval) => {
      const input = intervalInputs[interval.id];
      return Boolean(input && input.minutes !== '' && input.seconds !== '');
    });
  const bellTimesIncreasing = intervals.every((interval, index) => {
    const previous = intervals[index - 1];
    return (
      interval.totalSeconds > 0 &&
      (!previous || interval.totalSeconds > previous.totalSeconds)
    );
  });
  const bellsWithinDuration = intervals.every(
    (interval) => interval.totalSeconds <= duration,
  );
  const canStart =
    intervals.length > 0 &&
    allFieldsComplete &&
    duration > 0 &&
    bellTimesIncreasing &&
    bellsWithinDuration;
  const validationMessage = !allFieldsComplete
    ? 'Fill in every Min and Sec field before starting.'
    : duration <= 0
      ? 'Set a session length above zero.'
      : !bellTimesIncreasing
        ? 'Each bell needs to be later than the one above.'
        : !bellsWithinDuration
          ? 'Bells need to happen before the session ends.'
          : null;

  const progress =
    duration > 0 ? Math.min(100, (elapsedSeconds / duration) * 100) : 0;
  const nextBellIndex = intervals.findIndex(
    (interval) =>
      interval.totalSeconds > elapsedSeconds &&
      interval.totalSeconds <= duration,
  );
  const nextBell = nextBellIndex >= 0 ? intervals[nextBellIndex] : null;
  const remainingToNext = nextBell ? nextBell.totalSeconds - elapsedSeconds : 0;
  const remainingTotal = Math.max(0, duration - elapsedSeconds);

  const releaseWakeLock = React.useCallback(async () => {
    if (!wakeLockRef.current) {
      return;
    }

    try {
      await wakeLockRef.current.release();
    } catch {
      // Wake lock support varies by browser and should not interrupt the timer.
    } finally {
      wakeLockRef.current = null;
    }
  }, []);

  const requestWakeLock = React.useCallback(async () => {
    if (typeof navigator === 'undefined' || wakeLockRef.current) {
      return;
    }

    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockHandle> };
    };

    if (!nav.wakeLock) {
      return;
    }

    try {
      wakeLockRef.current = await nav.wakeLock.request('screen');
    } catch {
      wakeLockRef.current = null;
    }
  }, []);

  const playOneBell = React.useCallback((reportSuccess = false) => {
    const audio = bellAudioRef.current;
    if (!audio) {
      setShareMessage('Sound is unavailable in this browser');
      return;
    }

    try {
      audio.pause();
      audio.currentTime = 0;
      const playback = audio.play();

      void playback
        .then(() => {
          if (reportSuccess) {
            setShareMessage('Bell sounded');
          }
        })
        .catch(() => {
          setShareMessage(
            'Sound is blocked. Turn off Silent Mode, then tap Test again.',
          );
        });
    } catch {
      setShareMessage(
        'Sound is blocked. Turn off Silent Mode, then tap Test again.',
      );
    }
  }, []);

  const ringBell = React.useCallback(
    (count: number, reportSuccess = false) => {
      bellTimeoutsRef.current.forEach((timeoutId) =>
        window.clearTimeout(timeoutId),
      );
      bellTimeoutsRef.current = [];

      playOneBell(reportSuccess);

      for (let index = 1; index < count; index += 1) {
        bellTimeoutsRef.current.push(
          // Space strikes two seconds apart, leaving time for the chime to finish.
          window.setTimeout(() => playOneBell(), index * 2000),
        );
      }

      if ('vibrate' in navigator) {
        navigator.vibrate(
          Array.from({ length: count }, () => [35, 120]).flat(),
        );
      }
    },
    [playOneBell],
  );

  const resetTimer = React.useCallback(
    (nextStatus: TimerStatus = 'idle') => {
      completedBellRef.current = new Set();
      startBellPlayedRef.current = false;
      setCompletedBells([]);
      setElapsedSeconds(0);
      setStatus(nextStatus);
      setValidationAttempted(false);
      void releaseWakeLock();
    },
    [releaseWakeLock],
  );

  const startTimer = React.useCallback(() => {
    if (!canStart) {
      setValidationAttempted(true);
      return;
    }

    setValidationAttempted(false);
    if (elapsedSeconds === 0 && !startBellPlayedRef.current) {
      ringBell(1);
      startBellPlayedRef.current = true;
    }
    void requestWakeLock();
    completedBellRef.current = new Set(completedBells);
    startedAtRef.current = Date.now() - elapsedSeconds * 1000;
    setStatus('running');
  }, [canStart, completedBells, elapsedSeconds, requestWakeLock, ringBell]);

  const pauseTimer = React.useCallback(() => {
    setStatus('paused');
    void releaseWakeLock();
  }, [releaseWakeLock]);

  React.useEffect(() => {
    if (status !== 'running') {
      return undefined;
    }

    const tick = () => {
      const elapsed = Math.min(
        duration,
        Math.floor((Date.now() - startedAtRef.current) / 1000),
      );
      setElapsedSeconds(elapsed);

      intervals.forEach((interval, index) => {
        if (
          elapsed >= interval.totalSeconds &&
          !completedBellRef.current.has(index)
        ) {
          completedBellRef.current.add(index);
          setCompletedBells(Array.from(completedBellRef.current));
          ringBell(index + 1);
        }
      });

      if (elapsed >= duration) {
        resetTimer('idle');
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 250);

    return () => window.clearInterval(intervalId);
  }, [duration, intervals, resetTimer, ringBell, status]);

  React.useEffect(() => {
    if (status !== 'running') {
      return undefined;
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void requestWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [requestWakeLock, status]);

  const updateInterval = (
    id: string,
    part: 'minutes' | 'seconds',
    rawValue: string,
  ) => {
    if (status === 'running') {
      return;
    }

    const targetInterval = intervals.find((interval) => interval.id === id);
    if (!targetInterval) {
      return;
    }

    const currentInput =
      intervalInputs[id] ?? createTimeInputDraft(targetInterval.totalSeconds);
    const normalizedValue = normalizeTimeInput(
      rawValue,
      part === 'minutes' ? MAX_MINUTES : 59,
    );
    const nextInput = { ...currentInput, [part]: normalizedValue };
    const nextTotalSeconds =
      timeInputValue(nextInput.minutes) * 60 +
      timeInputValue(nextInput.seconds);

    setIntervalInputs((current) => ({ ...current, [id]: nextInput }));

    setIntervals((current) =>
      current.map((interval) => {
        if (interval.id !== id) {
          return interval;
        }

        return {
          ...interval,
          totalSeconds: nextTotalSeconds,
        };
      }),
    );
    setDuration((currentDuration) =>
      Math.max(currentDuration, nextTotalSeconds),
    );
    resetTimer('idle');
  };

  const updateDuration = (part: 'minutes' | 'seconds', rawValue: string) => {
    if (status === 'running') {
      return;
    }

    const normalizedValue = normalizeTimeInput(
      rawValue,
      part === 'minutes' ? MAX_MINUTES : 59,
    );
    const nextInput = { ...durationInput, [part]: normalizedValue };
    const nextMinutes = timeInputValue(nextInput.minutes);
    const nextSeconds = timeInputValue(nextInput.seconds);

    setDurationInput(nextInput);
    setDuration(capDuration(nextMinutes * 60 + nextSeconds));
    resetTimer('idle');
  };

  const addInterval = () => {
    if (status === 'running' || intervals.length >= MAX_INTERVALS) {
      return;
    }

    const last = intervals.at(-1)?.totalSeconds ?? 0;
    const nextTotalSeconds = last + 5 * 60;
    const nextInterval = createInterval(nextTotalSeconds);
    setIntervals([...intervals, nextInterval]);
    setIntervalInputs((current) => ({
      ...current,
      [nextInterval.id]: createTimeInputDraft(nextInterval.totalSeconds),
    }));
    setDuration((currentDuration) =>
      Math.max(currentDuration, nextTotalSeconds),
    );
    resetTimer('idle');
  };

  const removeInterval = (id: string) => {
    if (status === 'running' || intervals.length === 1) {
      return;
    }

    setIntervals((current) => current.filter((interval) => interval.id !== id));
    setIntervalInputs((current) => {
      const nextInputs = { ...current };
      delete nextInputs[id];
      return nextInputs;
    });
    resetTimer('idle');
  };

  const shareUrl = React.useCallback(() => {
    if (typeof window === 'undefined') {
      return '';
    }

    const url = new URL(window.location.href);
    url.searchParams.set('length', String(duration));
    url.searchParams.set(
      'bells',
      intervals.map((interval) => interval.totalSeconds).join(','),
    );
    return url.toString();
  }, [duration, intervals]);

  const shareText = React.useMemo(
    () =>
      `StillBell meditation timer: ${formatDuration(duration)} session; bells at ${intervals
        .map((interval) => formatDuration(interval.totalSeconds))
        .join(', ')}`,
    [duration, intervals],
  );

  const copyShareLink = React.useCallback(async () => {
    const url = shareUrl();
    if (!url) {
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      setShareMessage('Link copied');
    } catch {
      setShareMessage('Copy unavailable');
    }
  }, [shareUrl]);

  const shareTimer = React.useCallback(async () => {
    const url = shareUrl();
    const payload = {
      title: 'StillBell meditation timer',
      text: shareText,
      url,
    };

    try {
      if ('share' in navigator) {
        await navigator.share(payload);
        setShareMessage('Shared');
        return;
      }

      await copyShareLink();
    } catch {
      setShareMessage('Share canceled');
    }
  }, [copyShareLink, shareText, shareUrl]);

  const encodedShareBody = React.useMemo(() => {
    const url = hydrated ? shareUrl() : '';
    return encodeURIComponent(`${shareText}\n${url}`);
  }, [hydrated, shareText, shareUrl]);

  const smsHref = React.useMemo(() => {
    if (typeof navigator === 'undefined') {
      return `sms:?body=${encodedShareBody}`;
    }

    const platform = navigator.platform.toLowerCase();
    const userAgent = navigator.userAgent.toLowerCase();
    const isIos =
      /iphone|ipad|ipod/.test(userAgent) ||
      (platform === 'macintel' && navigator.maxTouchPoints > 1);

    return isIos
      ? `sms:&body=${encodedShareBody}`
      : `sms:?body=${encodedShareBody}`;
  }, [encodedShareBody]);

  const completedBellSet = React.useMemo(
    () => new Set(completedBells),
    [completedBells],
  );

  return (
    <main className="min-h-svh bg-background text-foreground">
      <audio ref={bellAudioRef} preload="auto" src="/bell.mp3">
        <track
          kind="captions"
          label="Bell chime"
          src="/bell.vtt"
          srcLang="en"
        />
      </audio>
      <div className="mx-auto flex min-h-svh w-full max-w-6xl flex-col gap-5 px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(18px,env(safe-area-inset-top))] sm:px-6 lg:grid lg:grid-cols-[minmax(340px,0.9fr)_minmax(420px,1.1fr)] lg:items-start lg:gap-8 lg:py-8">
        <header className="flex items-center justify-between gap-3 lg:col-span-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase text-accent-foreground">
              StillBell
            </p>
            <h1 className="text-2xl font-semibold text-balance sm:text-3xl">
              Meditation timer
            </h1>
          </div>
          <Button
            aria-label="Share timer"
            className="h-11 w-11 rounded-lg border-border bg-card text-primary shadow-sm hover:bg-secondary"
            onClick={shareTimer}
            size="icon"
            variant="outline"
          >
            <Share2 aria-hidden="true" className="size-5" />
          </Button>
        </header>

        <section className="rounded-lg border border-border bg-card p-4 shadow-[0_20px_70px_rgb(24_48_40/10%)] sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                {status === 'complete'
                  ? 'Session complete'
                  : nextBell
                    ? `Next: bell ${nextBellIndex + 1}`
                    : 'Session set'}
              </p>
              <p className="text-sm text-muted-foreground">
                {nextBell
                  ? `${nextBellIndex + 1} chime${nextBellIndex === 0 ? '' : 's'} at ${formatDuration(nextBell.totalSeconds)}`
                  : `${formatDuration(duration)} total`}
              </p>
            </div>
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
              <Bell aria-hidden="true" className="size-5" />
            </span>
          </div>

          <div className="mt-5 grid gap-2">
            <p
              className="flex min-h-5 items-start justify-center gap-2 text-pretty text-center text-xs leading-5 text-muted-foreground"
              aria-live="polite"
            >
              <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              <span>{shareMessage}</span>
            </p>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-foreground">
                Session length
              </p>
              <p className="font-mono text-sm text-muted-foreground">
                {formatClock(duration)}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label
                className="grid gap-1 text-sm font-medium text-muted-foreground"
                htmlFor="session-minutes"
              >
                Min
                <Input
                  aria-label="Session length minutes"
                  aria-invalid={
                    validationAttempted && durationInput.minutes === ''
                  }
                  className="h-11 text-base"
                  disabled={status === 'running'}
                  id="session-minutes"
                  inputMode="numeric"
                  min={0}
                  onChange={(event) =>
                    updateDuration('minutes', event.target.value)
                  }
                  pattern="[0-9]*"
                  type="number"
                  value={durationInput.minutes}
                />
              </label>
              <label
                className="grid gap-1 text-sm font-medium text-muted-foreground"
                htmlFor="session-seconds"
              >
                Sec
                <Input
                  aria-label="Session length seconds"
                  aria-invalid={
                    validationAttempted && durationInput.seconds === ''
                  }
                  className="h-11 text-base"
                  disabled={status === 'running'}
                  id="session-seconds"
                  inputMode="numeric"
                  max={59}
                  min={0}
                  onChange={(event) =>
                    updateDuration('seconds', event.target.value)
                  }
                  pattern="[0-9]*"
                  type="number"
                  value={durationInput.seconds}
                />
              </label>
            </div>
          </div>

          <div
            aria-label={`${Math.round(progress)} percent complete`}
            className="mx-auto my-6 grid size-[min(72vw,280px)] place-items-center rounded-full border border-border"
            style={{
              background: `conic-gradient(var(--primary) ${progress * 3.6}deg, var(--muted) 0deg)`,
            }}
          >
            <div className="grid size-[calc(100%-22px)] place-items-center rounded-full border border-border bg-card text-center shadow-inner">
              <div aria-live="polite" aria-atomic="true">
                <p className="text-sm font-medium text-muted-foreground">
                  {status === 'running'
                    ? 'Remaining'
                    : status === 'paused'
                      ? 'Paused'
                      : 'Time'}
                </p>
                <p className="mt-1 font-mono text-[clamp(3rem,18vw,5.6rem)] font-semibold leading-none">
                  {formatClock(status === 'idle' ? duration : remainingTotal)}
                </p>
                <p className="mt-3 text-sm text-muted-foreground">
                  {nextBell
                    ? `${formatClock(remainingToNext)} to bell ${nextBellIndex + 1}`
                    : 'No more bells'}
                </p>
              </div>
            </div>
          </div>

          <Progress
            aria-label="Timer progress"
            className="[&_[data-slot=progress-track]]:h-2 [&_[data-slot=progress-track]]:bg-muted"
            value={progress}
          />

          <div className="mt-5 grid grid-cols-[1fr_auto] gap-3">
            {status === 'running' ? (
              <Button className="h-12 text-base" onClick={pauseTimer}>
                <Pause
                  aria-hidden="true"
                  data-icon="inline-start"
                  className="size-5"
                />
                Pause
              </Button>
            ) : (
              <Button className="h-12 text-base" onClick={startTimer}>
                <Play
                  aria-hidden="true"
                  data-icon="inline-start"
                  className="size-5"
                />
                {status === 'paused' ? 'Resume' : 'Start'}
              </Button>
            )}
            <Button
              aria-label="Reset timer"
              className="h-12 w-12"
              disabled={status === 'idle' && elapsedSeconds === 0}
              onClick={() => resetTimer('idle')}
              size="icon"
              variant="outline"
            >
              <RotateCcw aria-hidden="true" className="size-5" />
            </Button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <Button
              className="h-11"
              onClick={() => ringBell(1, true)}
              variant="secondary"
            >
              <Volume2
                aria-hidden="true"
                data-icon="inline-start"
                className="size-4"
              />
              Test
            </Button>
            <Button className="h-11" onClick={copyShareLink} variant="outline">
              <Copy
                aria-hidden="true"
                data-icon="inline-start"
                className="size-4"
              />
              Copy
            </Button>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Bell schedule
              </p>
              <h2 className="text-xl font-semibold">Intervals</h2>
            </div>
            <Button
              aria-label="Add interval"
              className="h-11 w-11"
              disabled={
                status === 'running' || intervals.length >= MAX_INTERVALS
              }
              onClick={addInterval}
              size="icon"
              variant="secondary"
            >
              <Plus aria-hidden="true" className="size-5" />
            </Button>
          </div>

          {validationAttempted && validationMessage && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {validationMessage}
            </div>
          )}

          <div className="flex flex-col gap-3">
            {intervals.map((interval, index) => {
              const intervalInput =
                intervalInputs[interval.id] ??
                createTimeInputDraft(interval.totalSeconds);
              const isComplete = completedBellSet.has(index);
              const isNext = nextBellIndex === index && status !== 'complete';
              const minuteInputId = `${interval.id}-minutes`;
              const secondInputId = `${interval.id}-seconds`;

              return (
                <article
                  className={cn(
                    'rounded-lg border bg-card p-3 shadow-sm transition-colors',
                    isNext ? 'border-primary/60' : 'border-border',
                    isComplete && 'bg-secondary/70',
                  )}
                  key={interval.id}
                >
                  <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
                    <span
                      className={cn(
                        'flex h-10 w-10 items-center justify-center rounded-lg',
                        isComplete
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-primary',
                      )}
                    >
                      {isComplete ? (
                        <Check aria-hidden="true" className="size-5" />
                      ) : (
                        <Bell aria-hidden="true" className="size-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-semibold">Bell {index + 1}</h3>
                      <p className="text-sm text-muted-foreground">
                        {index + 1} chime{index === 0 ? '' : 's'} at{' '}
                        {formatDuration(interval.totalSeconds)}
                      </p>
                    </div>
                    <Button
                      aria-label={`Remove bell ${index + 1}`}
                      className="h-9 w-9"
                      disabled={status === 'running' || intervals.length === 1}
                      onClick={() => removeInterval(interval.id)}
                      size="icon"
                      variant="ghost"
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </Button>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <label
                      className="grid gap-1 text-sm font-medium text-muted-foreground"
                      htmlFor={minuteInputId}
                    >
                      Min
                      <Input
                        aria-label={`Bell ${index + 1} minutes`}
                        aria-invalid={
                          validationAttempted && intervalInput.minutes === ''
                        }
                        className="h-11 text-base"
                        disabled={status === 'running'}
                        id={minuteInputId}
                        inputMode="numeric"
                        min={0}
                        onChange={(event) =>
                          updateInterval(
                            interval.id,
                            'minutes',
                            event.target.value,
                          )
                        }
                        pattern="[0-9]*"
                        type="number"
                        value={intervalInput.minutes}
                      />
                    </label>
                    <label
                      className="grid gap-1 text-sm font-medium text-muted-foreground"
                      htmlFor={secondInputId}
                    >
                      Sec
                      <Input
                        aria-label={`Bell ${index + 1} seconds`}
                        aria-invalid={
                          validationAttempted && intervalInput.seconds === ''
                        }
                        className="h-11 text-base"
                        disabled={status === 'running'}
                        id={secondInputId}
                        inputMode="numeric"
                        max={59}
                        min={0}
                        onChange={(event) =>
                          updateInterval(
                            interval.id,
                            'seconds',
                            event.target.value,
                          )
                        }
                        pattern="[0-9]*"
                        type="number"
                        value={intervalInput.seconds}
                      />
                    </label>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <a
              className={cn(buttonVariants({ variant: 'outline' }), 'h-11')}
              href={`mailto:?subject=${encodeURIComponent('StillBell meditation timer')}&body=${encodedShareBody}`}
            >
              <Mail
                aria-hidden="true"
                data-icon="inline-start"
                className="size-4"
              />
              Email
            </a>
            <a
              className={cn(buttonVariants({ variant: 'outline' }), 'h-11')}
              href={smsHref}
            >
              <Smartphone
                aria-hidden="true"
                data-icon="inline-start"
                className="size-4"
              />
              Text
            </a>
            <Button className="h-11" onClick={shareTimer} variant="outline">
              <Share2
                aria-hidden="true"
                data-icon="inline-start"
                className="size-4"
              />
              Share
            </Button>
          </div>
        </section>
      </div>
    </main>
  );
}
