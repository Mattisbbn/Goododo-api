export function palette(dark: boolean) {
  return dark
    ? { page: '#111519', panel: '#1b2328', text: '#eef3f1', muted: '#aebdc1', line: '#36464c',
        accent: '#80ddbf', onAccent: '#152720', danger: '#ffb2a5', chart: '#10191d' }
    : { page: '#f5f7f6', panel: '#ffffff', text: '#172523', muted: '#4d6265', line: '#cdd9d7',
        accent: '#176451', onAccent: '#ffffff', danger: '#9e352b', chart: '#e7eeed' };
}

export type Palette = ReturnType<typeof palette>;

export function timecode(seconds: number, precision = false) {
  const total = Math.floor(Math.max(0, seconds) * 1000 + 1e-6);
  const hours = Math.floor(total / 3_600_000).toString().padStart(2, '0');
  const minutes = Math.floor(total / 60_000 % 60).toString().padStart(2, '0');
  const secs = Math.floor(total / 1000 % 60).toString().padStart(2, '0');
  const fraction = Math.floor(total % 1000 / 10).toString().padStart(2, '0');
  return `${hours}:${minutes}:${secs}${precision ? `.${fraction}` : ''}`;
}
