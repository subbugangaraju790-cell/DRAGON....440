import React from 'react';

interface DragonLogoProps {
  className?: string;
}

export const DragonLogo: React.FC<DragonLogoProps> = ({ className = 'w-9 h-9' }) => (
  <svg
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="Dragon Aquaculture logo"
  >
    <rect x="2" y="2" width="44" height="44" rx="10" fill="#0B1712" stroke="#22C55E" strokeOpacity="0.45" strokeWidth="1.5" />
    {/* Outer stylized dragon crest + wave */}
    <path
      d="M12 31C14.5 23 20.5 14 31 11C28.2 15.2 27.6 18.4 30.2 20.5C33.4 20.1 35.8 21.8 36.5 24.5C32.5 23.4 29 24.8 26.8 27.2C24.2 30 20.8 32 16 32.5"
      stroke="#22C55E"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Horn / dorsal fin accent */}
    <path
      d="M20.5 16L17.5 11.5L24.5 14"
      stroke="#22D3EE"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Eye mark */}
    <circle cx="29.5" cy="17.5" r="1.6" fill="#22D3EE" />
    {/* Water wave base */}
    <path
      d="M10 35.5C13.5 33 17 38 20.5 35.5C24 33 27.5 38 31 35.5C34.5 33 36.5 35.8 38.5 34.5"
      stroke="#10B981"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);
