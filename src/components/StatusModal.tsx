import React from 'react';
import type { DisplayModePreference } from '../game/displayRange';
import type { HudSnapshot } from '../game/ThreeEngine';
import { MYTHIC_SIGHTINGS } from '../game/mythicEcology';
import {
  ANCIENT_CLUES,
  EXPLORATION_SITES,
  LOST_CIVILIZATION_CANON,
  REALMS,
  RELIC_SECRETS,
} from '../game/worldData';
import { ContinentMap } from './ContinentMap';

interface StatusModalProps {
  mode: 'paused' | 'gameover' | 'journal';
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onCloseJournal: () => void;
  onSelectDisplayMode: (mode: DisplayModePreference) => void;
}

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  mode,
  hud,
  onResume,
  onRestart,
  onTitle,
  onCloseJournal,
  onSelectDisplayMode,
}) => {
  if (mode === 'journal') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#070a12]/72 p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chronicle of the Nine Realms"
          className="flex max-h-[84vh] w-full max-w-2xl flex-col border border-[#e6c87a]/55 bg-[#0e141f]/95 p-6 text-[#f4ebd9]"
        >
          <div className="flex items-center justify-between gap-4 border-b border-[#e6c87a]/25 pb-4">
            <div>
              <div className="text-xs tracking-[0.24em] text-[#9efbe6] uppercase">
                Chronicle of Secrets
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-wider text-[#fdf4e3]">
                Inscriptions of the Nine Realms ({hud.discoveredCount}/{hud.totalRelics})
              </h2>
            </div>
            <button
              type="button"
              onClick={onCloseJournal}
              className="shrink-0 border border-[#e6c87a]/45 px-4 py-1.5 text-xs tracking-[0.18em] text-[#f4ebd9] uppercase hover:border-[#7ef9e0] hover:text-[#7ef9e0]"
            >
              Close
            </button>
          </div>

          <div className="mt-4 space-y-4 overflow-y-auto pr-2">
            <div className="border border-[#e6c87a]/30 bg-[#131b29]/90 p-4">
              <div className="flex items-baseline justify-between">
                <span className="font-display text-sm font-semibold tracking-wider text-[#ffe39c]">
                  Nine-Realms Continent Atlas · 九界舆图
                </span>
                <span className="text-xs text-[#9efbe6] tabular-nums">
                  {EXPLORATION_SITES.length} sites
                </span>
              </div>
              <p className="mt-1.5 font-serif-lore text-xs italic text-[#cfc4ae]">
                {LOST_CIVILIZATION_CANON.summary}
              </p>
              <div className="mt-3">
                <ContinentMap
                  playerX={hud.playerX}
                  playerZ={hud.playerZ}
                  discoveredRelicIds={hud.discoveredRelicIds}
                  discoveredSightingIds={hud.discoveredSightingIds}
                />
              </div>
              <div className="mt-3 space-y-2 border-t border-white/10 pt-2.5">
                {REALMS.map((realm) => {
                  const sites = EXPLORATION_SITES.filter((site) => site.realmIndex === realm.index);
                  if (sites.length === 0) return null;
                  return (
                    <div key={`atlas-${realm.id}`} className="border-l-2 border-[#e6c87a]/30 pl-3">
                      <div className="text-[11px] font-semibold tracking-wider text-[#fdf4e3]">
                        {realm.name} · {realm.chineseTitle}
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[#cfc4ae]">
                        {sites.map((site) => (
                          <span key={site.id} className="whitespace-nowrap">
                            · {site.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {REALMS.map((realm) => {
              const realmRelics = RELIC_SECRETS.filter((r) => r.realmIndex === realm.index);
              return (
                <div key={realm.id} className="border border-white/10 bg-[#131b29]/80 p-4">
                  <div className="flex items-baseline justify-between">
                    <span className="font-display text-sm font-semibold tracking-wider text-[#ffe39c]">
                      {realm.name} · {realm.chineseTitle}
                    </span>
                    <span className="text-xs text-[#9efbe6]">{realm.cultivationRank}</span>
                  </div>
                  <div className="mt-2.5 space-y-2">
                    {realmRelics.map((relic) => {
                      const found = hud.discoveredRelicIds.includes(relic.id);
                      return (
                        <div key={relic.id} className="border-l-2 border-[#e6c87a]/40 pl-3">
                          <div className="text-xs font-semibold tracking-wide text-[#f4ebd9]">
                            {found ? relic.title : 'Unawakened Stele'}
                          </div>
                          <div className="font-serif-lore text-sm italic text-[#cfc4ae]">
                            {found
                              ? `“${relic.inscription}”`
                              : 'Seek the glowing jade shrine within this realm to awaken its memory.'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {(() => {
                    const realmClues = ANCIENT_CLUES.filter((c) => c.realmIndex === realm.index);
                    const foundClues = realmClues.filter((c) => hud.discoveredClueIds.includes(c.id));
                    if (realmClues.length === 0) return null;
                    return (
                      <div className="mt-3 border-t border-white/10 pt-2.5 space-y-2">
                        <div className="flex items-baseline justify-between text-[10px] tracking-[0.2em] text-[#9efbe6]/80 uppercase">
                          <span>{realm.index === 0 ? 'Antiquity Field Notes' : 'Field Notes'}</span>
                          <span className="tabular-nums text-[#cfc4ae]/80">
                            {foundClues.length}/{realmClues.length}
                          </span>
                        </div>
                        {foundClues.map((clue) => (
                          <div key={clue.id} className="border-l-2 border-[#7ef9e0]/40 pl-3">
                            <div className="text-xs font-semibold tracking-wide text-[#d8f7ef]">
                              {clue.title}
                            </div>
                            <div className="font-serif-lore text-sm italic text-[#cfc4ae]">
                              “{clue.observation}”
                            </div>
                          </div>
                        ))}
                        {foundClues.length === 0 && (
                          <div className="font-serif-lore text-xs italic text-[#cfc4ae]/70">
                            {realm.index === 0
                              ? 'Explore the valley’s sunken ruins, dry canal arches, and western ridge—or resonate with Spirit Pulse [F] near ancient stone.'
                              : 'Resonate with Spirit Pulse [F] near side shrines, pavilions, and inscribed tablets within this realm.'}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              );
            })}

            <div className="border border-white/10 bg-[#131b29]/80 p-4">
              <div className="flex items-baseline justify-between">
                <span className="font-display text-sm font-semibold tracking-wider text-[#9efbe6]">
                  Mythic Bestiary Sightings · 灵兽异闻
                </span>
                <span className="text-xs text-[#ffe39c]">
                  {hud.discoveredSightingIds.length}/{MYTHIC_SIGHTINGS.length}
                </span>
              </div>
              <div className="mt-2.5 space-y-2">
                {MYTHIC_SIGHTINGS.filter((s) => hud.discoveredSightingIds.includes(s.id)).map((s) => (
                  <div key={s.id} className="border-l-2 border-[#ffe39c]/45 pl-3">
                    <div className="text-xs font-semibold tracking-wide text-[#fdf4e3]">
                      {s.title} · {s.chineseTitle}
                    </div>
                    <div className="text-[11px] text-[#9efbe6]/80">{s.habitat}</div>
                    <div className="font-serif-lore text-sm italic text-[#cfc4ae]">
                      “{s.observation}”
                    </div>
                  </div>
                ))}
                {hud.discoveredSightingIds.length === 0 && (
                  <div className="font-serif-lore text-xs italic text-[#cfc4ae]/70">
                    Observe leaping river carp, paired Fenghuang, mountain dragons, and reclusive Qilin along sacred waters—or resonate gently with Spirit Pulse [F].
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isVictory = mode === 'gameover';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#070a12]/68 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isVictory ? 'Divine Ascension Complete' : 'Pilgrimage Paused'}
        className="w-full max-w-md border border-[#e6c87a]/60 bg-[#0d131d]/94 p-7 text-center text-[#f4ebd9]"
      >
        <div className="text-xs tracking-[0.26em] text-[#9efbe6] uppercase">
          {isVictory
            ? '神庭至尊 · Almighty Sovereign'
            : `${hud.cultivationStageName} · ${hud.cultivationChinese}`}
        </div>
        <h2 className="mt-2 font-display text-3xl font-bold tracking-[0.14em] text-[#fdf4e3]">
          {isVictory ? 'Ascension Complete' : 'Pilgrimage Paused'}
        </h2>
        <p className="mt-2 font-serif-lore text-base italic text-[#d8ccb6]">
          {isVictory
            ? 'You traversed the five realms and joined the eternal Soulstream at the roof of heaven.'
            : 'Rest beside the drifting soulstream before resuming your ascent.'}
        </p>

        {/* Mastery Stat Tiles */}
        <div className="mt-6 grid grid-cols-3 gap-2.5">
          <div className="border border-[#e6c87a]/25 bg-[#141c2b] p-3">
            <div className="text-[10px] tracking-[0.16em] text-[#b9c6c4] uppercase">Time</div>
            <div className="tabular-nums mt-1 font-display text-lg font-semibold text-[#fdf4e3]">
              {formatTime(hud.elapsedSeconds)}
            </div>
          </div>
          <div className="border border-[#e6c87a]/25 bg-[#141c2b] p-3">
            <div className="text-[10px] tracking-[0.16em] text-[#b9c6c4] uppercase">Secrets</div>
            <div className="tabular-nums mt-1 font-display text-lg font-semibold text-[#ffe39c]">
              {hud.discoveredCount}/{hud.totalRelics}
            </div>
          </div>
          <div className="border border-[#e6c87a]/25 bg-[#141c2b] p-3">
            <div className="text-[10px] tracking-[0.16em] text-[#b9c6c4] uppercase">Dao Stage</div>
            <div className="tabular-nums mt-1 font-display text-lg font-semibold text-[#7ef9e0]">
              {hud.cultivationChinese}
            </div>
          </div>
        </div>

        {/* Display Range (SDR / HDR / Auto) */}
        {!isVictory && (
          <div className="mt-5 border border-[#e6c87a]/25 bg-[#121926] p-3">
            <div className="flex items-center justify-between text-[10px] tracking-[0.16em] text-[#b9c6c4] uppercase">
              <span>Display Range</span>
              <span className="text-[#9efbe6]">Active: {hud.resolvedRange.toUpperCase()}</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {(['auto', 'sdr', 'hdr'] as DisplayModePreference[]).map((opt) => {
                const selected = hud.displayMode === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => onSelectDisplayMode(opt)}
                    aria-pressed={selected}
                    className={`border py-1.5 font-display text-xs tracking-[0.16em] uppercase transition-colors ${
                      selected
                        ? 'border-[#7ef9e0] bg-[#182c38] text-[#9efbe6]'
                        : 'border-white/15 bg-transparent text-[#cfc4ae] hover:border-[#e6c87a]/50 hover:text-[#fdf4e3]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="mt-6 flex flex-col gap-2.5">
          {!isVictory && (
            <button
              type="button"
              onClick={onResume}
              className="w-full border border-[#7ef9e0]/80 bg-[#152430] py-3 font-display text-sm font-semibold tracking-[0.2em] text-[#9efbe6] uppercase transition-colors hover:bg-[#1c3040]"
            >
              Resume Ascent
            </button>
          )}
          <button
            type="button"
            data-start={isVictory ? 'true' : undefined}
            onClick={onRestart}
            className="w-full border border-[#e6c87a]/70 bg-[#18202c] py-3 font-display text-sm font-semibold tracking-[0.2em] text-[#fdf4e3] uppercase transition-colors hover:border-[#ffe39c] hover:bg-[#222c3c]"
          >
            {isVictory ? 'Begin New Pilgrimage' : 'Restart Journey'}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full border border-white/15 bg-transparent py-2.5 font-display text-xs tracking-[0.2em] text-[#cfc4ae] uppercase transition-colors hover:border-[#e6c87a]/50 hover:text-[#fdf4e3]"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
};
