/**
 * A Path's colours, as the CSS variables the Paths screens read.
 *
 * Each Path declares its own accent. Outside any one Path (the library, the
 * Home invitation) nothing is set, so the screens fall back to the profile's
 * own accent and no Path's colour stands for Paths as a whole.
 */
function rgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Inline style for an element that shows one Path, or undefined for none. */
export function pathThemeStyle(spec) {
  const c = rgb(spec?.accent);
  if (!c) return undefined;
  const strong = rgb(spec.accentStrong) ? spec.accentStrong : spec.accent;
  return {
    '--pth-accent': spec.accent,
    '--pth-accent-strong': strong,
    '--pth-soft': `rgba(${c.join(', ')}, 0.12)`,
    '--pth-line': `rgba(${c.join(', ')}, 0.36)`,
    '--pth-on-strong': '#0A0D10',
  };
}
