import type React from 'react';

// ---------------------------------------------------------------------------
// Color aliases – resolved at runtime via CSS custom properties so they
// automatically follow the active Light / Dark theme.
// ---------------------------------------------------------------------------
export const colors = {
  bg0: 'var(--bg)',
  bg1: 'var(--surface-1)',
  bg2: 'var(--surface-2)',
  fg0: 'var(--ink-1)',
  fg1: 'var(--ink-2)',
  fg2: 'var(--ink-3)',
  border0: 'var(--border-subtle)',
  border1: 'var(--border-default)',
  accent: 'var(--accent)',
  accentHover: 'var(--accent-hover)',
  success: 'var(--success)',
  warning: 'var(--warning)',
  error: 'var(--danger)',
  muted: 'var(--ink-4)',
};

// ---------------------------------------------------------------------------
// Spacing scale (px)
// ---------------------------------------------------------------------------
export const space = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 56,
} as const;

// ---------------------------------------------------------------------------
// Border-radius scale (px)
// ---------------------------------------------------------------------------
export const radius = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 10,
  xl: 14,
  pill: 999,
} as const;

// ---------------------------------------------------------------------------
// Typography
// ---------------------------------------------------------------------------
export const font = {
  ui: 'var(--font-ui)',
  mono: 'var(--font-mono)',
  size: { xs: 12, sm: 13, md: 14, lg: 15, xl: 17, xxl: 22 } as const,
  weight: { regular: 400, medium: 500, semibold: 600 } as const,
};

// ---------------------------------------------------------------------------
// style() helper – merges one or more CSSProperties slices, skipping falsy
// values so you can conditionally include pieces.
// ---------------------------------------------------------------------------
export function style(
  ...slices: (React.CSSProperties | false | undefined | null)[]
): React.CSSProperties {
  return Object.assign({}, ...slices.filter(Boolean));
}

// ---------------------------------------------------------------------------
// Presets – reusable style objects for common patterns
// ---------------------------------------------------------------------------
export const presets = {
  card: {
    background: colors.bg1,
    border: `1px solid ${colors.border1}`,
    borderRadius: radius.lg,
    boxShadow: 'none',
  } as React.CSSProperties,

  label: {
    fontSize: font.size.sm,
    color: colors.fg1,
    fontWeight: font.weight.medium,
    display: 'block',
    marginBottom: space[1],
  } as React.CSSProperties,
};
