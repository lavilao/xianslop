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

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onPause,
  onToggleMute,
  onOpenJournal,
  onPulse,
  onCycleDisplayMode,
}) => {
  const qiPct = Math.max(0, Math.min(100, Math.round((hud.qi / Math.max(1, hud.maxQi)) * 100)));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 md:p-6">
      {/* Top Perimeter Row: Top-Left intentionally empty for full atmospheric immersion */}
      <div className="flex items-start justify-end gap-4">
        {/* Top-Right: Compact Square Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPulse();
            }}
            aria-label="Spirit Pulse (F)"
            title="Spirit Pulse [F]"
            className="flex h-10 w-10 items-center justify-center border border-[#7ef9e0]/40 bg-[#0b1019]/55 text-[#9efbe6] transition-colors hover:border-[#7ef9e0] hover:bg-[#172430]"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
              <circle cx="12" cy="12" r="3" fill="currentColor" />
              <circle cx="12" cy="12" r="7" strokeOpacity="0.7" />
              <circle cx="12" cy="12" r="10.5" strokeOpacity="0.35" />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenJournal();
            }}
            aria-label="Chronicle of Secrets (J)"
            title="Chronicle of Secrets [J]"
            className="flex h-10 w-10 items-center justify-center border border-[#e6c87a]/40 bg-[#0b1019]/55 text-[#e6c87a] transition-colors hover:border-[#e6c87a] hover:bg-[#1b1f2a]"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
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
            aria-label={`Display Range: ${hud.resolvedRange.toUpperCase()} (${hud.displayMode}). Press V to cycle`}
            title={`Display Range [V]: ${hud.displayMode.toUpperCase()} → ${hud.resolvedRange.toUpperCase()}`}
            className="flex h-10 items-center justify-center border border-[#e6c87a]/35 bg-[#0b1019]/55 px-2.5 font-display text-[11px] font-semibold tracking-[0.14em] text-[#f4ebd9] uppercase transition-colors hover:border-[#7ef9e0] hover:text-[#7ef9e0]"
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
            aria-label={hud.muted ? 'Unmute Audio (M)' : 'Mute Audio (M)'}
            title="Toggle Audio [M]"
            className="flex h-10 w-10 items-center justify-center border border-[#e6c87a]/35 bg-[#0b1019]/55 text-[#f4ebd9] transition-colors hover:border-[#7ef9e0]"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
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
            aria-label="Pause Game (Esc)"
            title="Pause [Esc / P]"
            className="flex h-10 w-10 items-center justify-center border border-[#e6c87a]/40 bg-[#0b1019]/55 text-[#f4ebd9] transition-colors hover:border-[#e6c87a]"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          </button>
        </div>
      </div>

      {/* Bottom Perimeter Row */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Spirit Qi, Cultivation Stage & Discovered Secrets */}
        <div className="flex items-center gap-4 border-l border-[#e6c87a]/65 bg-[#0b1019]/52 px-4 py-2.5">
          {/* Spirit Qi Meter */}
          <div className="flex items-center gap-2.5">
            <svg viewBox="0 0 24 24" className="h-6 w-6 text-[#7ef9e0]" fill="none" stroke="#0d121b" strokeWidth="1.2">
              <polygon points="12,2 19,12 12,22 5,12" fill="currentColor" />
              <polygon points="12,5 15.5,12 12,19 8.5,12" fill="#e6fff9" fillOpacity="0.55" />
            </svg>
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[10px] tracking-[0.18em] text-[#b9c6c4] uppercase">Spirit Qi</span>
                <span className="tabular-nums font-display text-sm font-semibold text-[#9efbe6]">
                  {hud.qi}
                </span>
              </div>
              <div className="mt-1 h-1 w-24 bg-white/15">
                <div
                  className="h-full bg-[#7ef9e0] transition-all duration-150"
                  style={{ width: `${qiPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="h-7 w-px bg-[#e6c87a]/25" />

          {/* Cultivation Stage */}
          <div>
            <div className="text-[10px] tracking-[0.18em] text-[#b9c6c4] uppercase">Cultivation</div>
            <div className="flex items-baseline gap-1.5 font-display text-xs font-semibold tracking-wider text-[#fdf4e3]">
              <span>{hud.cultivationStageName}</span>
              <span className="font-serif-lore text-xs text-[#9efbe6]">{hud.cultivationChinese}</span>
            </div>
          </div>

          <div className="h-7 w-px bg-[#e6c87a]/25" />

          {/* Secrets Discovered Counter */}
          <div className="flex items-center gap-2">
            <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#e6c87a]" fill="none" stroke="#0d121b" strokeWidth="1.2">
              <path d="M12 2l3 6 6.5 1-4.8 4.6 1.2 6.4L12 17l-5.9 3 1.2-6.4L2.5 9 9 8z" fill="currentColor" />
            </svg>
            <div>
              <div className="text-[10px] tracking-[0.18em] text-[#c9bfa8] uppercase">Secrets</div>
              <div className="tabular-nums font-display text-sm font-semibold text-[#ffe39c]">
                {hud.discoveredCount} / {hud.totalRelics}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom-Center: Relic Inscription Storytelling Toast */}
        {hud.activeRelicToast && (
          <div className="max-w-xl border-y border-[#e6c87a]/45 bg-[#0b1019]/72 px-6 py-3 text-center">
            <div className="font-display text-xs tracking-[0.22em] text-[#ffe39c] uppercase">
              Relic Awakened · {hud.activeRelicToast.title}
            </div>
            <p className="mt-1 font-serif-lore text-base italic leading-snug text-[#f4ebd9]">
              “{hud.activeRelicToast.inscription}”
            </p>
          </div>
        )}

        {/* Bottom-Right: Compact Action Key Legend */}
        <div className="hidden md:block text-right text-[11px] tracking-[0.12em] text-[#dfd3bc]/85 hud-text-shadow uppercase">
          Mouse Look · Space Glide · Shift Dash · F Pulse
        </div>
      </div>
    </div>
  );
};
