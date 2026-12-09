import type { AcousticEvent, AcousticCategory } from './classification';

type TimedSound = { start: number; duration: number };
type SoundCategory = Exclude<AcousticCategory, 'silence'> | 'peak';

export type TimelineData = { events: AcousticEvent[]; peaks: TimedSound[] };
export type SoundMoment = {
  start: number;
  end: number;
  category: SoundCategory;
};

const snoringGap = 5;
const playbackPadding = 0.75;

export function soundMoments({ events, peaks }: TimelineData, duration: number) {
  const detected: SoundMoment[] = [];
  const identifiedRanges: { start: number; end: number }[] = [];
  let snoring: SoundMoment | undefined;
  for (const event of [...events].sort((a, b) => a.start - b.start)) {
    const { category, start } = event;
    const end = Math.min(duration, start + event.duration);
    if (category === 'silence' || end <= start) continue;
    if (category !== 'unknown') identifiedRanges.push({ start, end });

    if (category === 'snoring' && snoring && start - snoring.end <= snoringGap) {
      snoring.end = Math.max(snoring.end, end);
    } else {
      const moment = { start, end, category };
      detected.push(moment);
      if (category === 'snoring') snoring = moment;
    }
  }

  const unmatchedPeaks: SoundMoment[] = [];
  let next = 0;
  let latestEnd = -Infinity;
  for (const peak of [...peaks].sort((a, b) => a.start - b.start)) {
    const end = Math.min(duration, peak.start + peak.duration);
    if (end <= peak.start) continue;
    // Use the original ranges so sounds between grouped snores remain selectable.
    while (next < identifiedRanges.length && identifiedRanges[next].start <= peak.start) {
      latestEnd = Math.max(latestEnd, identifiedRanges[next++].end);
    }
    const following = identifiedRanges[next];
    if (latestEnd <= peak.start && (!following || following.start >= end)) {
      unmatchedPeaks.push({ start: peak.start, end, category: 'peak' });
    }
  }

  return [...detected, ...unmatchedPeaks].sort((a, b) => a.start - b.start);
}

export function playbackRange(moment: SoundMoment, duration: number): [number, number] {
  return [Math.max(0, moment.start - playbackPadding), Math.min(duration, moment.end + playbackPadding)];
}
