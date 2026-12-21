import React from 'react';
import type { HudSnapshot } from '../game/ThreeEngine';

interface GameHudProps {
  hud: HudSnapshot;
  onPause: () => void;
  onToggleMute: () => void;
  onOpenJournal: () => void;
  onPulse: () => void;
  onCycleDisplayMode: () => void;
}

/**
 * Ultra-minimal silent pilgrimage HUD: zero subtitles, zero realm/stage labels,
 * zero control-hint banners, zero relic toast paragraphs. Only five discreet glyphs.
 */
export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onPause,
  onToggleMute,
  onOpenJournal,
  onPulse,
  onCycleDisplayMode,
}) => {
  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex items-start justify-end p-4 md:p-6">
      <div className="pointer-events-auto flex items-center gap-1.5">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onPulse();
          }}
          aria-label="Spirit Pulse (F)"
          className="flex h-9 w-9 items-center justify-center border border-[#e6c87a]/30 bg-[#0b1019]/42 text-[#9efbe6]/90 transition-colors hover:border-[#7ef9e0]/80 hover:bg-[#14202c]/70"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7">
            <circle cx="12" cy="12" r="2.6" fill="currentColor" />
            <circle cx="12" cy="12" r="6.8" strokeOpacity="0.65" />
            <circle cx="12" cy="12" r="10.2" strokeOpacity="0.3" />
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenJournal();
          }}
          aria-label="Chronicle (J)"
          className="flex h-9 w-9 items-center justify-center border border-[#e6c87a]/30 bg-[#0b1019]/42 text-[#e6c87a]/90 transition-colors hover:border-[#e6c87a] hover:bg-[#1b1f2a]/70"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7">
            <path d="M4 5.5A2.5 2.5 0 016.5 3H19v17H6.5A2.5 2.5 0 004 22V5.5z" />
            <path d="M8 7h7M8 11h7M8 15h4" />
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onCycleDisplayMode();
          }}
          aria-label={`Display Range: ${hud.resolvedRange.toUpperCase()}`}
          className="flex h-9 items-center justify-center border border-[#e6c87a]/30 bg-[#0b1019]/42 px-2.5 font-display text-[10px] font-semibold tracking-[0.14em] text-[#f4ebd9]/90 uppercase transition-colors hover:border-[#7ef9e0]/80 hover:text-[#9efbe6]"
        >
          {hud.resolvedRange.toUpperCase()}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={hud.muted ? 'Unmute (M)' : 'Mute (M)'}
          className="flex h-9 w-9 items-center justify-center border border-[#e6c87a]/30 bg-[#0b1019]/42 text-[#f4ebd9]/90 transition-colors hover:border-[#7ef9e0]/80"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7">
            <path d="M11 5L6 9H2v6h4l5 4V5z" />
            {hud.muted ? (
              <path d="M22 9l-6 6M16 9l6 6" />
            ) : (
              <path d="M15.5 8.5a5 5 0 010 7" />
            )}
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          aria-label="Pause (Esc)"
          className="flex h-9 w-9 items-center justify-center border border-[#e6c87a]/30 bg-[#0b1019]/42 text-[#f4ebd9]/90 transition-colors hover:border-[#e6c87a]"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
            <rect x="6" y="5" width="3.5" height="14" rx="1" />
            <rect x="14.5" y="5" width="3.5" height="14" rx="1" />
          </svg>
        </button>
      </div>
    </div>
  );
};
