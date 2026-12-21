import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { ThreeEngine, type HudSnapshot } from './game/ThreeEngine';
import type { GamePhase } from './game/simulation';
import { REALMS } from './game/worldData';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  realmIndex: 0,
  realmName: REALMS[0].name,
  realmChinese: REALMS[0].chineseTitle,
  cultivationRank: REALMS[0].cultivationRank,
  cultivationStageIndex: 0,
  cultivationStageName: 'Qi Gathering',
  cultivationChinese: '炼气期',
  qi: 100,
  maxQi: 100,
  discoveredCount: 0,
  totalRelics: 15,
  discoveredRelicIds: [],
  discoveredClueIds: [],
  discoveredSightingIds: [],
  elapsedSeconds: 0,
  activeRelicToast: null,
  activeRealmBanner: null,
  muted: false,
  progressPercent: 0,
  displayMode: 'auto',
  resolvedRange: 'sdr',
  playerX: 0,
  playerZ: 545,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ThreeEngine | null>(null);

  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const startRealmParam =
    typeof window !== 'undefined'
      ? Number(new URLSearchParams(window.location.search).get('realm') || '0')
      : 0;
  const initialRealmIndex = Number.isFinite(startRealmParam)
    ? Math.max(0, Math.min(4, Math.floor(startRealmParam)))
    : 0;

  const startZParamRaw =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('z')
      : null;
  const parsedStartZ =
    startZParamRaw !== null && startZParamRaw.trim() !== '' && Number.isFinite(Number(startZParamRaw))
      ? Number(startZParamRaw)
      : undefined;

  const startXParamRaw =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('x')
      : null;
  const parsedStartX =
    startXParamRaw !== null && startXParamRaw.trim() !== '' && Number.isFinite(Number(startXParamRaw))
      ? Number(startXParamRaw)
      : undefined;

  const startYawParamRaw =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('yaw')
      : null;
  const parsedStartYaw =
    startYawParamRaw !== null && startYawParamRaw.trim() !== '' && Number.isFinite(Number(startYawParamRaw))
      ? Number(startYawParamRaw)
      : 0;

  const startPitchParamRaw =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('pitch')
      : null;
  const parsedStartPitch =
    startPitchParamRaw !== null &&
    startPitchParamRaw.trim() !== '' &&
    Number.isFinite(Number(startPitchParamRaw))
      ? Number(startPitchParamRaw)
      : undefined;

  const todParamRaw =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('tod')?.toLowerCase()
      : undefined;
  const initialTodOffset =
    todParamRaw === 'dawn'
      ? 0.0
      : todParamRaw === 'noon'
        ? 0.25
        : todParamRaw === 'dusk'
          ? 0.5
          : todParamRaw === 'night'
            ? 0.75
            : undefined;

  const [phase, setPhase] = useState<GamePhase>(autostart ? 'playing' : 'title');
  const [hud, setHud] = useState<HudSnapshot>({
    ...INITIAL_HUD,
    phase: autostart ? 'playing' : 'title',
  });
  const [journalOpen, setJournalOpen] = useState(false);

  const callbacksRef = useRef({
    onHudUpdate: (snapshot: HudSnapshot) => setHud(snapshot),
    onPhaseChange: (nextPhase: GamePhase) => {
      setPhase(nextPhase);
      if (nextPhase === 'title' || nextPhase === 'gameover') {
        setJournalOpen(false);
      }
    },
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialPhase: GamePhase = autostart ? 'playing' : 'title';
    const engine = new ThreeEngine(
      container,
      {
        onHudUpdate: (snap) => callbacksRef.current.onHudUpdate(snap),
        onPhaseChange: (next) => callbacksRef.current.onPhaseChange(next),
      },
      initialPhase,
      initialRealmIndex,
      parsedStartZ,
      parsedStartX,
      parsedStartYaw,
      parsedStartPitch,
      initialTodOffset
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [autostart, initialRealmIndex, parsedStartZ, parsedStartX, parsedStartYaw, parsedStartPitch, initialTodOffset]);

  // Chronicle Journal shortcut [J]
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyJ' && (phase === 'playing' || journalOpen)) {
        setJournalOpen((prev) => {
          const next = !prev;
          if (next) engineRef.current?.pauseGame();
          else engineRef.current?.resumeGame();
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, journalOpen]);

  const handleOpenJournal = () => {
    setJournalOpen(true);
    engineRef.current?.pauseGame();
  };

  const handleCloseJournal = () => {
    setJournalOpen(false);
    engineRef.current?.resumeGame();
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0b0e17]">
      {/* Isolated WebGL Mount Container */}
      <div
        ref={mountRef}
        data-testid="game-canvas-mount"
        className="absolute inset-0 h-full w-full"
      />

      {phase === 'title' && (
        <TitleScreen
          onStart={() => engineRef.current?.startGame()}
          muted={hud.muted}
          onToggleMute={() => engineRef.current?.toggleMute()}
          displayMode={hud.displayMode}
          resolvedRange={hud.resolvedRange}
          onCycleDisplayMode={() => engineRef.current?.cycleDisplayMode()}
        />
      )}

      {phase === 'playing' && (
        <GameHud
          hud={hud}
          onPause={() => engineRef.current?.pauseGame()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onOpenJournal={handleOpenJournal}
          onPulse={() => engineRef.current?.triggerSpiritPulse()}
          onCycleDisplayMode={() => engineRef.current?.cycleDisplayMode()}
        />
      )}

      {journalOpen && (
        <StatusModal
          mode="journal"
          hud={hud}
          onResume={() => {}}
          onRestart={() => {}}
          onTitle={() => {}}
          onCloseJournal={handleCloseJournal}
          onSelectDisplayMode={(m) => engineRef.current?.setDisplayMode(m)}
        />
      )}

      {!journalOpen && (phase === 'paused' || phase === 'gameover') && (
        <StatusModal
          mode={phase}
          hud={hud}
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={() => {
            setJournalOpen(false);
            engineRef.current?.restartGame();
          }}
          onTitle={() => {
            setJournalOpen(false);
            engineRef.current?.returnToTitle();
          }}
          onCloseJournal={handleCloseJournal}
          onSelectDisplayMode={(m) => engineRef.current?.setDisplayMode(m)}
        />
      )}
    </main>
  );
}
