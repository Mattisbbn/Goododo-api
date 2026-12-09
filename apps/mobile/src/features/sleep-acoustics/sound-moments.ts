import type { AcousticEvent, AcousticCategory } from './classification';

type TimedSound = { start: number; duration: number };
type SoundCategory = Exclude<AcousticCategory, 'silence'> | 'peak';

export type TimelineData = { events: AcousticEvent[]; peaks: TimedSound[] };
export type SoundMoment = {
  start: number;
  end: number;
  category: SoundCategory;
  hasPeak?: boolean;
};

const snoringGap = 5;
const playbackPadding = 0.75;

export function soundMoments({ events, peaks }: TimelineData, duration: number) {
  const detected: SoundMoment[] = [];
  const eventRanges: { start: number; end: number; moment: SoundMoment }[] = [];
  let snoring: SoundMoment | undefined;
  for (const event of [...events].sort((a, b) => a.start - b.start)) {
    const { category, start } = event;
    const end = Math.min(duration, start + event.duration);
    if (category === 'silence' || end <= start) continue;

    if (category === 'snoring' && snoring && start - snoring.end <= snoringGap) {
      snoring.end = Math.max(snoring.end, end);
      eventRanges.push({ start, end, moment: snoring });
    } else {
      const moment = { start, end, category };
      detected.push(moment);
      if (category === 'snoring') snoring = moment;
      eventRanges.push({ start, end, moment });
    }
  }

  const unmatchedPeaks: SoundMoment[] = [];
  let next = 0;
  let covering: (typeof eventRanges)[number] | undefined;
  for (const peak of peaks) {
    const end = Math.min(duration, peak.start + peak.duration);
    if (end <= peak.start) continue;
    // Use the detected ranges so a peak between two snores stays selectable.
    while (next < eventRanges.length && eventRanges[next].start <= peak.start) {
      const event = eventRanges[next++];
      if (!covering || event.end > covering.end) covering = event;
    }
    if (covering && covering.end >= end) covering.moment.hasPeak = true;
    else unmatchedPeaks.push({ start: peak.start, end, category: 'peak' });
  }

  return [...detected, ...unmatchedPeaks].sort((a, b) => a.start - b.start);
}

export function playbackRange(moment: SoundMoment, duration: number): [number, number] {
  return [Math.max(0, moment.start - playbackPadding), Math.min(duration, moment.end + playbackPadding)];
}
