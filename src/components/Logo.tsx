import { useId } from 'react';

const sizes = {
  sm: 'text-2xl',
  md: 'text-4xl',
  lg: 'text-6xl',
};

// Handwritten wordmark with a stroke that flows underneath and ends in a tick.
export default function Logo({ size = 'md' }: { size?: keyof typeof sizes }) {
  const gradient = useId();

  return (
    <span className={`inline-block select-none ${sizes[size]}`}>
      <span className="block bg-gradient-to-r from-indigo-300 via-violet-300 to-fuchsia-300 bg-clip-text px-[0.1em] font-logo leading-[1.5] text-transparent">
        TaskFlow
      </span>
      <svg viewBox="0 0 200 24" className="-mt-[0.3em] block w-0 min-w-full" aria-hidden="true">
        <defs>
          <linearGradient id={gradient} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="200" y2="0">
            <stop stopColor="#818cf8" />
            <stop offset="1" stopColor="#e879f9" />
          </linearGradient>
        </defs>
        <path
          className="logo-stroke"
          pathLength="1"
          d="M6 14C38 2 62 24 98 14s52-10 72-1l8 7 16-18"
          fill="none"
          stroke={`url(#${gradient})`}
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
