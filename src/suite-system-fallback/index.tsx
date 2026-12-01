import type { SVGProps } from 'react';

export const suiteTokens = {
  surface: '#F8F8F6',
  surfaceElevated: '#FFFFFF',
  ink: '#141413',
  inkMuted: '#6B6B66',
  hairline: '#E2E2DC',
  accent: '#C84B31',
} as const;

export interface StetMarkProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

/**
 * StetMark: Horizontal baseline rule intersected by a vertical cursor bar
 * with a single dot beneath it (Braun / Dieter Rams Swiss-modernist mark).
 */
export function StetMark({ size = 22, className = '', ...props }: StetMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Stet"
      className={className}
      {...props}
    >
      {/* Horizontal baseline rule */}
      <line x1="3" y1="14" x2="21" y2="14" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
      {/* Vertical cursor bar intersecting the baseline */}
      <line x1="12" y1="4" x2="12" y2="16.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
      {/* Single dot beneath */}
      <circle cx="12" cy="20" r="1.35" fill="#C84B31" />
    </svg>
  );
}
