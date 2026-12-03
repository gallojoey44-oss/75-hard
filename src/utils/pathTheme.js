/**
 * A Path's colours, as the CSS variables the Paths screens read.
 *
 * Each Path declares its own accent, and a look (framework LOOKS): the night
 * sky every Path shares, drawn its own way. Outside any one Path (the
 * library, the Home invitation) only the night sky is set and the accent is
 * the profile's own, so no Path's colour stands for Paths as a whole.
 */
function rgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * The night each look is drawn in: the page, the sky at the top of it, a
 * warm or cool glow, the ink of its text, and the colour a recognized
 * ability takes (a lit star, a bloom, a seal).
 */
export const LOOK_PALETTES = {
  stars: { bg: '#070914', sky: '#0E1536', glow: '#BFF5E8', ink: '#F0F0FF', mark: '#F2FFFB', ground: '#0B1530' },
  grove: { bg: '#081115', sky: '#18223F', glow: '#FFCB7A', ink: '#EEF2F6', mark: '#EEF0FF', ground: '#122429' },
  ink: { bg: '#13100C', sky: '#2A2117', glow: '#F2C879', ink: '#F4ECDA', mark: '#B8432A', ground: '#1C1711' },
};

export const lookPalette = (spec) => LOOK_PALETTES[spec?.look] || LOOK_PALETTES.stars;

/** Inline style for an element that shows one Path, or undefined for none. */
export function pathThemeStyle(spec) {
  const c = rgb(spec?.accent);
  if (!c) return undefined;
  const strong = rgb(spec.accentStrong) ? spec.accentStrong : spec.accent;
  const pal = lookPalette(spec);
  return {
    '--pth-accent': spec.accent,
    '--pth-accent-strong': strong,
    '--pth-soft': `rgba(${c.join(', ')}, 0.12)`,
    '--pth-line': `rgba(${c.join(', ')}, 0.36)`,
    '--pth-on-strong': '#0A0D10',
    '--pth-bg': pal.bg,
    '--pth-sky': pal.sky,
    '--pth-glow': pal.glow,
    '--pth-ink': pal.ink,
    '--pth-mark': pal.mark,
    '--pth-ground': pal.ground,
    // Scenes are tinted from the accent; inside a Path, that is the Path's.
    '--accent': strong,
  };
}
