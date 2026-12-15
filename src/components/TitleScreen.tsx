import React from 'react';
import type { DisplayModePreference, ResolvedDynamicRange } from '../game/displayRange';

interface TitleScreenProps {
  onStart: () => void;
  muted: boolean;
  onToggleMute: () => void;
  displayMode: DisplayModePreference;
  resolvedRange: ResolvedDynamicRange;
  onCycleDisplayMode: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  muted,
  onToggleMute,
  displayMode,
  resolvedRange,
  onCycleDisplayMode,
}) => {
  const modeLabel =
    displayMode === 'auto'
      ? `${resolvedRange.toUpperCase()} · AUTO`
      : displayMode.toUpperCase();

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-12 pointer-events-none">
      {/* Top-right display range & audio toggles */}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onCycleDisplayMode();
          }}
          aria-label={`Display Range: ${modeLabel}. Click or press V to switch`}
          title="Cycle Display Range [V] (Auto / SDR / HDR)"
          className="pointer-events-auto flex h-10 items-center justify-center border border-[#e6c87a]/35 bg-[#0b1019]/50 px-3 font-display text-[11px] font-semibold tracking-[0.16em] text-[#f4ebd9] uppercase transition-colors hover:border-[#7ef9e0]/70 hover:text-[#7ef9e0]"
        >
          {modeLabel}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
          className="pointer-events-auto flex h-10 w-10 items-center justify-center border border-[#e6c87a]/35 bg-[#0b1019]/50 text-[#f4ebd9] transition-colors hover:border-[#7ef9e0]/70 hover:text-[#7ef9e0]"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M11 5L6 9H2v6h4l5 4V5z" />
            {muted ? (
              <path d="M22 9l-6 6M16 9l6 6" />
            ) : (
              <>
                <path d="M15.5 8.5a5 5 0 010 7" />
                <path d="M18.5 6a8.5 8.5 0 010 12" />
              </>
            )}
          </svg>
        </button>
      </div>

      {/* Left-third Title Lockup over calm sky negative space */}
      <div className="my-auto max-w-lg pl-2 md:pl-6">
        {/* Bespoke inline SVG Xianxia Seal & Emblem */}
        <svg
          viewBox="0 0 420 132"
          className="mb-4 w-full max-w-[400px] overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <filter id="sealShadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="3" stdDeviation="6" floodColor="#070a10" floodOpacity="0.9" />
            </filter>
          </defs>
          {/* Celestial Seal Crest */}
          <g transform="translate(24, 24)" filter="url(#sealShadow)">
            <circle cx="0" cy="0" r="18" fill="none" stroke="#e6c87a" strokeWidth="1.5" strokeOpacity="0.85" />
            <polygon points="0,-13 9,0 0,13 -9,0" fill="#7ef9e0" fillOpacity="0.9" stroke="#0d131d" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="3.2" fill="#ffe699" />
          </g>
          {/* Seal Calligraphic Text */}
          <text
            x="56"
            y="30"
            fill="#9efbe6"
            fontSize="14"
            letterSpacing="6"
            fontFamily="Cinzel, Georgia, serif"
            filter="url(#sealShadow)"
          >
            魂川五境 · FIVE REALMS
          </text>
          {/* Main Display Title */}
          <text
            x="4"
            y="88"
            fill="#f7eedb"
            fontSize="54"
            fontWeight="700"
            letterSpacing="7"
            fontFamily="Cinzel, Georgia, serif"
            stroke="#0b0e17"
            strokeWidth="4"
            paintOrder="stroke fill"
            filter="url(#sealShadow)"
          >
            SOULSTREAM
          </text>
          {/* Under-rule flourish */}
          <path
            d="M 6 106 L 280 106 M 288 106 L 302 106"
            stroke="#e6c87a"
            strokeWidth="1.5"
            strokeOpacity="0.75"
          />
          <text
            x="6"
            y="126"
            fill="#e8dcc6"
            fontSize="15"
            fontStyle="italic"
            fontFamily="Cormorant Garamond, Georgia, serif"
            filter="url(#sealShadow)"
          >
            Follow the drifting souls from mortal dust to the Divine Apex
          </text>
        </svg>

        <h1 className="sr-only">Soulstream: Five Realms</h1>

        <div className="mt-5 flex items-center gap-4">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="pointer-events-auto inline-flex items-center gap-3 border border-[#e6c87a]/75 bg-[#0b1019]/58 px-7 py-3.5 font-display text-sm font-semibold tracking-[0.22em] text-[#fdf4e3] uppercase transition-colors hover:border-[#7ef9e0] hover:bg-[#142230]/80 hover:text-[#9efbe6] focus:outline-none focus:ring-2 focus:ring-[#7ef9e0]/70"
          >
            <span>Begin Pilgrimage</span>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </button>
        </div>
      </div>

      {/* Bottom flat borderless control hints */}
      <div className="flex justify-center">
        <p className="hud-text-shadow text-center text-xs tracking-[0.14em] text-[#e6dcc8]/90 uppercase">
          WASD Move · Mouse Look · Space Leap / Qi Glide · Shift Wind Step · F Spirit Pulse · Esc Pause
        </p>
      </div>
    </div>
  );
};
