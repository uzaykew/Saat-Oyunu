export type Period = 'OO' | 'OS';
export type GameMode = 'CHALLENGE' | 'QUIZ' | 'FREE';
export type GameState = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY';

export interface ClockTime {
  hour12: number; // 1..12
  minute: number; // 0, 5, 10, ..., 55
  period: Period; // 'OO' = Öğleden Önce, 'OS' = Öğleden Sonra
}

const HOUR_BASE: Record<number, string> = {
  1: 'bir',
  2: 'iki',
  3: 'üç',
  4: 'dört',
  5: 'beş',
  6: 'altı',
  7: 'yedi',
  8: 'sekiz',
  9: 'dokuz',
  10: 'on',
  11: 'on bir',
  12: 'on iki',
};

const HOUR_ACC: Record<number, string> = {
  1: 'biri',
  2: 'ikiyi',
  3: 'üçü',
  4: 'dördü',
  5: 'beşi',
  6: 'altıyı',
  7: 'yediyi',
  8: 'sekizi',
  9: 'dokuzu',
  10: 'onu',
  11: 'on biri',
  12: 'on ikiyi',
};

const HOUR_DAT: Record<number, string> = {
  1: 'bire',
  2: 'ikiye',
  3: 'üçe',
  4: 'dörde',
  5: 'beşe',
  6: 'altıya',
  7: 'yediye',
  8: 'sekize',
  9: 'dokuza',
  10: 'ona',
  11: 'on bire',
  12: 'on ikiye',
};

const MINUTE_WORDS: Record<number, string> = {
  5: 'beş',
  10: 'on',
  15: 'on beş',
  20: 'yirmi',
  25: 'yirmi beş',
  30: 'otuz',
  35: 'otuz beş',
  40: 'kırk',
  45: 'kırk beş',
  50: 'elli',
  55: 'elli beş',
};

export function to24Hour(hour12: number, period: Period): number {
  const normalized = ((hour12 - 1 + 12) % 12) + 1;
  if (period === 'OO') {
    return normalized === 12 ? 0 : normalized;
  }
  return normalized === 12 ? 12 : normalized + 12;
}

export function formatDigital24(time: ClockTime): string {
  const h24 = to24Hour(time.hour12, time.period);
  const hh = String(h24).padStart(2, '0');
  const mm = String(time.minute).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatDigitalParts(time: ClockTime): { hh: string; mm: string } {
  const h24 = to24Hour(time.hour12, time.period);
  return {
    hh: String(h24).padStart(2, '0'),
    mm: String(time.minute).padStart(2, '0'),
  };
}

export function getPeriodLabel(period: Period): string {
  return period === 'OO' ? 'Öğleden Önce' : 'Öğleden Sonra';
}

export function formatTurkishReading(time: ClockTime): string {
  const { hour12, minute, period } = time;
  const nextHour = hour12 === 12 ? 1 : hour12 + 1;
  const periodPrefix = period === 'OO' ? 'Öğleden önce' : 'Öğleden sonra';

  if (minute === 0) {
    if (period === 'OO' && hour12 === 12) {
      return 'Gece yarısı saat on iki';
    }
    if (period === 'OS' && hour12 === 12) {
      return 'Öğlen saat on iki';
    }
    return `${periodPrefix} saat ${HOUR_BASE[hour12]}`;
  }

  if (minute === 15) {
    return `${periodPrefix} ${HOUR_ACC[hour12]} çeyrek geçiyor`;
  }

  if (minute === 30) {
    return `${periodPrefix} saat ${HOUR_BASE[hour12]} buçuk`;
  }

  if (minute === 45) {
    return `${periodPrefix} ${HOUR_DAT[nextHour]} çeyrek var`;
  }

  if (minute < 30) {
    return `${periodPrefix} ${HOUR_ACC[hour12]} ${MINUTE_WORDS[minute]} geçiyor`;
  }

  const remaining = 60 - minute;
  return `${periodPrefix} ${HOUR_DAT[nextHour]} ${MINUTE_WORDS[remaining]} var`;
}

export function isSameClockTime(a: ClockTime, b: ClockTime): boolean {
  return a.hour12 === b.hour12 && a.minute === b.minute && a.period === b.period;
}

export function snapMinute5(rawMinute: number): number {
  const rounded = Math.round(rawMinute / 5) * 5;
  return ((rounded % 60) + 60) % 60;
}

export function getMismatchHint(current: ClockTime, target: ClockTime): string {
  const hourMatches = current.hour12 === target.hour12;
  const minuteMatches = current.minute === target.minute;
  const periodMatches = current.period === target.period;

  if (!periodMatches && hourMatches && minuteMatches) {
    return target.period === 'OO'
      ? 'Akrep ve yelkovan doğru! Şimdi "Öğleden Önce" seçeneğini seç.'
      : 'Akrep ve yelkovan doğru! Şimdi "Öğleden Sonra" seçeneğini seç.';
  }

  const parts: string[] = [];
  if (!hourMatches) parts.push('akrebi (kırmızı)');
  if (!minuteMatches) parts.push('yelkovanı (mavi)');

  if (parts.length > 0 && !periodMatches) {
    return `Tekrar dene: ${parts.join(' ve ')} kontrol et, ayrıca ${getPeriodLabel(target.period)} seçili olmalı.`;
  }

  if (parts.length > 0) {
    return `Biraz daha! ${parts.join(' ve ')} hedef saate göre düzelt.`;
  }

  return 'Saati tekrar kontrol edelim!';
}

// 5-minute multiples: either filtered to OO / OS category or balanced mixed
export function generateChallengeQueue(count = 8, periodFilter?: Period): ClockTime[] {
  const specialMinutes = [0, 15, 30, 45];
  const fiveMinutes = [5, 10, 20, 25, 35, 40, 50, 55];

  const queue: ClockTime[] = [];
  const usedKeys = new Set<string>();

  const pickRandom = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

  // Use chosen category or ensure half OO and half OS, mixed order
  const periods: Period[] = [];
  for (let i = 0; i < count; i++) {
    periods.push(periodFilter ?? (i % 2 === 0 ? 'OO' : 'OS'));
  }
  if (!periodFilter) {
    for (let i = periods.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [periods[i], periods[j]] = [periods[j], periods[i]];
    }
  }

  for (let i = 0; i < count; i++) {
    let candidate: ClockTime;
    let guard = 0;
    do {
      const hour12 = Math.floor(Math.random() * 12) + 1;
      const minute = i < 3 ? pickRandom(specialMinutes) : pickRandom(fiveMinutes);
      const period = periods[i];
      candidate = { hour12, minute, period };
      guard++;
    } while (usedKeys.has(`${candidate.hour12}-${candidate.minute}-${candidate.period}`) && guard < 40);

    usedKeys.add(`${candidate.hour12}-${candidate.minute}-${candidate.period}`);
    queue.push(candidate);
  }

  // Shuffle final queue so special and general 5-min times are mixed
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }

  return queue;
}

// Create a starting clock position guaranteed NOT to match the target
export function createScrambledStart(target: ClockTime, keepPeriod = false): ClockTime {
  const hour12 = ((target.hour12 + 3) % 12) + 1;
  const minute = (target.minute + 25) % 60;
  if (keepPeriod) {
    return {
      hour12,
      minute,
      period: target.period,
    };
  }
  const flipPeriod = Math.random() < 0.65;
  return {
    hour12,
    minute,
    period: flipPeriod ? (target.period === 'OO' ? 'OS' : 'OO') : target.period,
  };
}

// Generate two digital clock choices (one exact match, one plausible 5-minute distractor)
export function generateTwoDigitalChoices(target: ClockTime): [ClockTime, ClockTime] {
  const candidates: ClockTime[] = [
    // +1 hour mistake (common when Akrep sits between hours)
    {
      hour12: target.hour12 === 12 ? 1 : target.hour12 + 1,
      minute: target.minute,
      period: target.period,
    },
    // -1 hour mistake
    {
      hour12: target.hour12 === 1 ? 12 : target.hour12 - 1,
      minute: target.minute,
      period: target.period,
    },
    // Mirror / shifted minute mistake (5-minute multiples only)
    {
      hour12: target.hour12,
      minute:
        target.minute === 0 || target.minute === 30
          ? (target.minute + 15) % 60
          : (60 - target.minute) % 60,
      period: target.period,
    },
    // Opposite period (ÖÖ vs ÖS)
    {
      hour12: target.hour12,
      minute: target.minute,
      period: target.period === 'OO' ? 'OS' : 'OO',
    },
  ];

  const targetStr = formatDigital24(target);
  const valid = candidates.filter((c) => formatDigital24(c) !== targetStr);
  const distractor = valid[Math.floor(Math.random() * valid.length)] ?? {
    hour12: target.hour12 === 12 ? 1 : target.hour12 + 1,
    minute: target.minute,
    period: target.period,
  };

  return Math.random() < 0.5 ? [target, distractor] : [distractor, target];
}
