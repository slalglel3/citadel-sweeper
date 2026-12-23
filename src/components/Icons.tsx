import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

/** Medieval black-powder bomb / cursed mine */
export const MineIcon: React.FC<IconProps> = ({ size = 20, className, style }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    className={className}
    style={{ width: size, height: size, minWidth: size, minHeight: size, display: 'block', ...style }}
    aria-hidden="true"
  >
    {/* Fuse */}
    <path d="M18 7 C20 3.5, 24 3, 25.5 5.5" stroke="#d4a156" strokeWidth="2.2" strokeLinecap="round" />
    {/* Spark */}
    <path d="M26 2.5 L26.6 5 L29 5.5 L26.8 6.8 L27.3 9 L25.4 7.4 L23.2 8.4 L24.2 6.2 L22.5 4.6 L24.9 4.7 Z" fill="#ff9f2e" />
    <circle cx="25.8" cy="5.6" r="1.4" fill="#fff0a6" />
    {/* Spikes */}
    <rect x="14.5" y="7" width="3" height="3.5" rx="0.8" fill="#5e544d" />
    {/* Iron sphere */}
    <circle cx="15.5" cy="18.5" r="10.2" fill="#2c2422" stroke="#120e0d" strokeWidth="1.8" />
    <circle cx="15.5" cy="18.5" r="8.2" fill="url(#mineBodyGrad)" />
    {/* Metallic sheen */}
    <ellipse cx="12.2" cy="14.8" rx="3.1" ry="1.9" transform="rotate(-32 12.2 14.8)" fill="#8d827a" opacity="0.65" />
    {/* Glowing rune ring */}
    <circle cx="15.5" cy="18.5" r="3.2" fill="#c9382b" />
    <circle cx="15.5" cy="18.5" r="1.4" fill="#ffae42" />
    <defs>
      <radialGradient id="mineBodyGrad" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#655a53" />
        <stop offset="55%" stopColor="#352d2a" />
        <stop offset="100%" stopColor="#171211" />
      </radialGradient>
    </defs>
  </svg>
);

/** Crimson royal pennant flag */
export const FlagIcon: React.FC<IconProps & { warded?: boolean }> = ({
  size = 20,
  className,
  style,
  warded = false,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    className={className}
    style={{ width: size, height: size, minWidth: size, minHeight: size, display: 'block', ...style }}
    aria-hidden="true"
  >
    {/* Pedestal */}
    <path d="M8 26.5 H20 L18.5 23.5 H9.5 Z" fill="#4f433b" stroke="#221b17" strokeWidth="1.4" strokeLinejoin="round" />
    {/* Pole */}
    <rect x="11.2" y="5" width="2.6" height="20" rx="1" fill="#8b6938" stroke="#362611" strokeWidth="1" />
    <circle cx="12.5" cy="4.8" r="2.1" fill="#f0c869" stroke="#5b3e12" strokeWidth="1" />
    {/* Banner */}
    <path
      d="M13.8 6.5 L26.5 11 L23 14 L26.5 17.2 L13.8 19.5 Z"
      fill={warded ? '#2c7ec9' : '#c02c26'}
      stroke={warded ? '#154472' : '#5f110d'}
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    {/* Heraldic emblem */}
    <path
      d={warded ? 'M17.5 10.5 L19.8 13 L17.5 15.6 L15.2 13 Z' : 'M17.6 10.2 L18.4 12.2 L20.6 12.2 L18.8 13.5 L19.5 15.6 L17.6 14.3 L15.7 15.6 L16.4 13.5 L14.6 12.2 L16.8 12.2 Z'}
      fill="#f8dc8c"
    />
  </svg>
);

/** Question mark arcane rune */
export const QuestionRuneIcon: React.FC<IconProps> = ({ size = 18, className, style }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    style={{ width: size, height: size, minWidth: size, minHeight: size, display: 'block', ...style }}
    aria-hidden="true"
  >
    <path
      d="M8.5 8.8 C8.5 6.4 10.2 5 12.3 5 C14.6 5 16.2 6.4 16.2 8.4 C16.2 10.1 15.1 11 13.6 11.9 C12.5 12.6 12.1 13.3 12.1 14.6"
      stroke="#d4af37"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <circle cx="12.1" cy="18.6" r="1.8" fill="#f5d98a" />
  </svg>
);

/** Paladin Royal Shield */
export const ShieldIcon: React.FC<IconProps & { active?: boolean }> = ({
  size = 20,
  className,
  style,
  active = true,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    className={className}
    style={{ width: size, height: size, minWidth: size, minHeight: size, display: 'block', ...style }}
    aria-hidden="true"
  >
    <path
      d="M16 3 L27 7 V15.5 C27 22.3 22 27.1 16 29.5 C10 27.1 5 22.3 5 15.5 V7 Z"
      fill={active ? '#2b6cb0' : '#4a4541'}
      stroke={active ? '#f0c869' : '#736a63'}
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path
      d="M16 6.5 L23.8 9.4 V15.4 C23.8 20.5 20.2 24.3 16 26.2 C11.8 24.3 8.2 20.5 8.2 15.4 V9.4 Z"
      fill={active ? '#3b82c4' : '#3a3531'}
      opacity="0.7"
    />
    {/* Cross emblem */}
    <path
      d="M14.6 9.5 H17.4 V14.2 H21.6 V17 H17.4 V23 H14.6 V17 H10.4 V14.2 H14.6 Z"
      fill={active ? '#f8dc8c' : '#857b72'}
    />
  </svg>
);

/** Pickaxe / Shovel tool for revealing stone tiles */
export const PickaxeIcon: React.FC<IconProps> = ({ size = 20, className, style }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    className={className}
    style={{ width: size, height: size, minWidth: size, minHeight: size, display: 'block', ...style }}
    aria-hidden="true"
  >
    <path d="M7.5 24.5 L21.5 10.5" stroke="#9e6d39" strokeWidth="3.6" strokeLinecap="round" />
    <path d="M7.5 24.5 L21.5 10.5" stroke="#5a3817" strokeWidth="1" strokeLinecap="round" strokeDasharray="3 4" />
    <path
      d="M12.5 5.5 C18.5 5 23.5 8.5 26 14.5 L22.2 16 C20.3 12 17.5 9.8 13.5 9.3 Z"
      fill="#cfd6dc"
      stroke="#3b434b"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M18.5 8.5 L23 13" stroke="#f5f8fa" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
    <circle cx="20.6" cy="11.2" r="2.2" fill="#d9b25f" stroke="#543b12" strokeWidth="1.2" />
  </svg>
);

/** Medieval Hourglass */
export const HourglassIcon: React.FC<IconProps> = ({ size = 20, className, style }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    style={{ width: size, height: size, minWidth: size, minHeight: size, display: 'block', ...style }}
    aria-hidden="true"
  >
    <path d="M5 3 H19" stroke="#e2b85f" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M5 21 H19" stroke="#e2b85f" strokeWidth="2.4" strokeLinecap="round" />
    <path
      d="M7 4 C7 8.5 10 10.5 12 12 C14 10.5 17 8.5 17 4 Z"
      fill="#383029"
      stroke="#c7a055"
      strokeWidth="1.4"
    />
    <path
      d="M7 20 C7 15.5 10 13.5 12 12 C14 13.5 17 15.5 17 20 Z"
      fill="#383029"
      stroke="#c7a055"
      strokeWidth="1.4"
    />
    <path d="M9.4 7.5 H14.6 L12 10.6 Z" fill="#f0c05a" />
    <path d="M8.8 18.8 H15.2 L12 15.3 Z" fill="#f0c05a" />
  </svg>
);

/** Knight Crest / Center Reset Face */
export const CrestStatusIcon: React.FC<{
  phase: 'ready' | 'playing' | 'won' | 'lost';
  shieldFlash?: boolean;
  size?: number;
}> = ({ phase, shieldFlash = false, size = 30 }) => {
  if (phase === 'won') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        style={{ width: size, height: size, minWidth: size, minHeight: size, display: 'block' }}
        aria-hidden="true"
      >
        <path
          d="M4 22 L6.5 10 L12 15.5 L16 6 L20 15.5 L25.5 10 L28 22 Z"
          fill="#f4c44e"
          stroke="#6b440a"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <rect x="4.5" y="22" width="23" height="4.2" rx="1.4" fill="#d99a26" stroke="#6b440a" strokeWidth="1.4" />
        <circle cx="16" cy="24.1" r="1.4" fill="#d63228" />
        <circle cx="10.2" cy="24.1" r="1.1" fill="#3a89d9" />
        <circle cx="21.8" cy="24.1" r="1.1" fill="#3a89d9" />
        <circle cx="16" cy="6" r="1.8" fill="#fff1a8" />
      </svg>
    );
  }

  if (phase === 'lost') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        style={{ width: size, height: size, minWidth: size, minHeight: size, display: 'block' }}
        aria-hidden="true"
      >
        <path
          d="M16 4 C9.8 4 6 8.5 6 14.3 C6 18.4 8.2 21 10.6 22.3 V26.2 H21.4 V22.3 C23.8 21 26 18.4 26 14.3 C26 8.5 22.2 4 16 4 Z"
          fill="#d9cebe"
          stroke="#3b2f28"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <ellipse cx="11.6" cy="14.5" rx="2.7" ry="3.1" fill="#2c1d1b" />
        <ellipse cx="20.4" cy="14.5" rx="2.7" ry="3.1" fill="#2c1d1b" />
        <circle cx="11.6" cy="14.5" r="1" fill="#e5533d" />
        <circle cx="20.4" cy="14.5" r="1" fill="#e5533d" />
        <path d="M16 17.4 L14.5 20 H17.5 Z" fill="#2c1d1b" />
        <path d="M13 23 V26 M16 23 V26 M19 23 V26" stroke="#3b2f28" strokeWidth="1.4" />
      </svg>
    );
  }

  // Ready / Playing / Shield flash: Knight helm
  const helmAccent = shieldFlash ? '#5cb3ff' : phase === 'playing' ? '#f4c44e' : '#e0c078';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      style={{ width: size, height: size, minWidth: size, minHeight: size, display: 'block' }}
      aria-hidden="true"
    >
      {/* Plume */}
      <path d="M16 3 C21 3 23.5 6.5 23 10.2 C19.5 8.5 16 8.8 14 10 C13.5 7 14 4.2 16 3 Z" fill="#c73228" stroke="#5b110d" strokeWidth="1.2" />
      {/* Helm dome */}
      <path
        d="M8.5 16.5 V13 C8.5 8.2 11.8 5.2 16 5.2 C20.2 5.2 23.5 8.2 23.5 13 V16.5 L22 25.2 L16 28 L10 25.2 Z"
        fill="#a9b2ba"
        stroke="#2f353a"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      {/* Visor slit */}
      <path d="M10.2 14.5 H21.8 V17.2 H17.2 V23.6 H14.8 V17.2 H10.2 Z" fill="#26211e" />
      {/* Gilded trim */}
      <path d="M10.5 13.8 H21.5" stroke={helmAccent} strokeWidth="1.8" strokeLinecap="round" />
      {/* Glowing eyes */}
      <circle cx="13" cy="15.8" r="0.9" fill={shieldFlash ? '#8ed4ff' : '#f8d377'} />
      <circle cx="19" cy="15.8" r="0.9" fill={shieldFlash ? '#8ed4ff' : '#f8d377'} />
    </svg>
  );
};

/** Small X mark for wrong flag overlay */
export const WrongCrossIcon: React.FC<IconProps> = ({ size = 20, style }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    style={{ width: size, height: size, minWidth: size, minHeight: size, display: 'block', ...style }}
    aria-hidden="true"
  >
    <path d="M5 5 L19 19 M19 5 L5 19" stroke="#ff3b30" strokeWidth="3.2" strokeLinecap="round" />
  </svg>
);

/** Decorative Castle Crest for app header */
export const CastleCrestIcon: React.FC<IconProps> = ({ size = 24, style }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    style={{ width: size, height: size, minWidth: size, minHeight: size, display: 'block', ...style }}
    aria-hidden="true"
  >
    <path
      d="M5 27 V11 H9 V14 H12 V8 H14.5 V11 H17.5 V8 H20 V14 H23 V11 H27 V27 Z"
      fill="#7c6d5f"
      stroke="#2a211b"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M13 27 V20.5 C13 18.6 14.3 17.5 16 17.5 C17.7 17.5 19 18.6 19 20.5 V27 Z" fill="#2c1d15" />
    <path d="M16 4 V8" stroke="#e4bc5a" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M16 4.2 L21 6 L16 7.8 Z" fill="#c73228" />
  </svg>
);
