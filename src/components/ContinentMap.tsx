import React, { useMemo, useState } from 'react';
import { MYTHIC_SIGHTINGS } from '../game/mythicEcology';
import {
  CONTINENT_HALF_WIDTH,
  CONTINENTAL_ROUTES,
  EXPLORATION_SITES,
  LOST_CIVILIZATION_CANON,
  REALMS,
  RELIC_SECRETS,
  WORLD_Z_MAX,
  WORLD_Z_MIN,
  pathCenterXAtZ,
} from '../game/worldData';

interface ContinentMapProps {
  playerX: number;
  playerZ: number;
  discoveredRelicIds: string[];
  discoveredSightingIds: string[];
}

const SVG_W = 580;
const SVG_H = 320;
const PAD_X = 28;
const PAD_Y = 22;

function toSvgX(worldZ: number): number {
  // South (Mortal Valley, z=+560) on the left -> North (Divine Apex, z=-860) on the right
  const t = (WORLD_Z_MAX - worldZ) / (WORLD_Z_MAX - WORLD_Z_MIN);
  return PAD_X + Math.max(0, Math.min(1, t)) * (SVG_W - PAD_X * 2);
}

function toSvgY(worldX: number): number {
  // West (-X) near top, East (+X) near bottom
  const t = (worldX + CONTINENT_HALF_WIDTH) / (CONTINENT_HALF_WIDTH * 2);
  return PAD_Y + Math.max(0, Math.min(1, t)) * (SVG_H - PAD_Y * 2);
}

export const ContinentMap: React.FC<ContinentMapProps> = ({
  playerX,
  playerZ,
  discoveredRelicIds,
  discoveredSightingIds,
}) => {
  const [selectedLabel, setSelectedLabel] = useState<string>(
    `Jiuhuan Chao (${LOST_CIVILIZATION_CANON.chinese}) — select or hover any province node`
  );

  const siteById = useMemo(
    () => new Map(EXPLORATION_SITES.map((s) => [s.id, s])),
    []
  );

  const mainPathD = useMemo(() => {
    const pts: string[] = [];
    for (let z = WORLD_Z_MAX - 10; z >= WORLD_Z_MIN + 20; z -= 24) {
      const sx = toSvgX(z);
      const sy = toSvgY(pathCenterXAtZ(z));
      pts.push(`${pts.length === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  const bandColors = [
    '#2d3c2b', // 0 Mortal Valley
    '#1c3b34', // 1 Spiritual Mountain
    '#221d38', // 2 Xuan Abyss
    '#182442', // 3 Shattered Immortal Cosmos
    '#3a334e', // 4 Divine Apex
    '#153852', // 5 Void-Refining Star Sea
    '#4a2118', // 6 Ember Wastes
    '#2f2152', // 7 Tribulation Peaks
    '#4a4459', // 8 Origin Sanctum
  ];

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-[#cfc4ae]">
        <span>
          <strong className="text-[#ffe39c]">{LOST_CIVILIZATION_CANON.english}</strong> ·{' '}
          {LOST_CIVILIZATION_CANON.pinyin} ({LOST_CIVILIZATION_CANON.chinese})
        </span>
        <span className="tabular-nums text-[#9efbe6]">
          280m × 2,540m · {REALMS.length} realms · {EXPLORATION_SITES.length} sites
        </span>
      </div>

      <div className="overflow-hidden border border-[#e6c87a]/35 bg-[#0b1019]">
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="block h-auto w-full"
          role="img"
          aria-label="Interactive Nine-Realms Continent Map"
        >
          {/* Five Realm Atmospheric Bands */}
          {REALMS.map((realm, idx) => {
            const x1 = toSvgX(realm.zStart);
            const x2 = toSvgX(realm.zEnd);
            return (
              <g key={realm.id}>
                <rect
                  x={x1}
                  y={0}
                  width={Math.max(1, x2 - x1)}
                  height={SVG_H}
                  fill={bandColors[idx]}
                  opacity={0.48}
                />
                <line
                  x1={x1}
                  y1={0}
                  x2={x1}
                  y2={SVG_H}
                  stroke="#e6c87a"
                  strokeOpacity={0.14}
                  strokeDasharray="3 4"
                />
                <text
                  x={(x1 + x2) * 0.5}
                  y={15}
                  textAnchor="middle"
                  fill="#e6c87a"
                  opacity={0.85}
                  fontSize="9"
                  letterSpacing="1.1"
                >
                  {realm.chineseTitle}
                </text>
              </g>
            );
          })}

          {/* Outer-Continent Non-Linear Routes & Spur Paths */}
          {CONTINENTAL_ROUTES.map((route) => {
            const a = siteById.get(route.from);
            const b = siteById.get(route.to);
            if (!a || !b) return null;
            return (
              <line
                key={route.id}
                x1={toSvgX(a.z)}
                y1={toSvgY(a.x)}
                x2={toSvgX(b.z)}
                y2={toSvgY(b.x)}
                stroke={route.kind === 'outer_loop' ? '#7ef9e0' : '#d8c290'}
                strokeOpacity={route.kind === 'outer_loop' ? 0.45 : 0.32}
                strokeWidth={route.kind === 'outer_loop' ? 1.4 : 1.0}
                strokeDasharray={route.kind === 'outer_loop' ? '4 3' : undefined}
              />
            );
          })}

          {/* Winding Main Pilgrimage Spine */}
          <path d={mainPathD} fill="none" stroke="#f2dfb2" strokeOpacity={0.58} strokeWidth={2} />

          {/* Relic Shrines */}
          {RELIC_SECRETS.map((relic) => {
            const found = discoveredRelicIds.includes(relic.id);
            return (
              <circle
                key={relic.id}
                cx={toSvgX(relic.z)}
                cy={toSvgY(relic.x)}
                r={found ? 3.2 : 2.3}
                fill={found ? '#ffe08a' : '#3a4a5e'}
                stroke="#ffe08a"
                strokeOpacity={0.75}
                strokeWidth={0.8}
                className="cursor-pointer"
                onMouseEnter={() =>
                  setSelectedLabel(found ? `Shrine: ${relic.title}` : 'Unawakened Relic Shrine')
                }
                onClick={() =>
                  setSelectedLabel(found ? `Shrine: ${relic.title}` : 'Unawakened Relic Shrine')
                }
              />
            );
          })}

          {/* Mythic Sighting Markers */}
          {MYTHIC_SIGHTINGS.map((sight) => {
            const seen = discoveredSightingIds.includes(sight.id);
            return (
              <rect
                key={sight.id}
                x={toSvgX(sight.z) - 2.2}
                y={toSvgY(sight.x) - 2.2}
                width={4.4}
                height={4.4}
                fill={seen ? '#9efbe6' : 'none'}
                stroke="#9efbe6"
                strokeOpacity={seen ? 1 : 0.5}
                strokeWidth={0.9}
                transform={`rotate(45 ${toSvgX(sight.z)} ${toSvgY(sight.x)})`}
                className="cursor-pointer"
                onMouseEnter={() => setSelectedLabel(`${sight.title} · ${sight.chineseTitle}`)}
                onClick={() => setSelectedLabel(`${sight.title} · ${sight.chineseTitle}`)}
              />
            );
          })}

          {/* All 25 Exploration Province Nodes */}
          {EXPLORATION_SITES.map((site) => (
            <circle
              key={site.id}
              cx={toSvgX(site.z)}
              cy={toSvgY(site.x)}
              r={4.2}
              fill="#152233"
              stroke="#e6c87a"
              strokeWidth={1.3}
              className="cursor-pointer"
              onMouseEnter={() => setSelectedLabel(`${site.name} (${REALMS[site.realmIndex].name})`)}
              onClick={() => setSelectedLabel(`${site.name} (${REALMS[site.realmIndex].name})`)}
            />
          ))}

          {/* Live Pilgrim Marker */}
          <g>
            <circle
              cx={toSvgX(playerZ)}
              cy={toSvgY(playerX)}
              r={6.8}
              fill="#ff6e62"
              fillOpacity={0.28}
            />
            <circle
              cx={toSvgX(playerZ)}
              cy={toSvgY(playerX)}
              r={3.6}
              fill="#fff3d6"
              stroke="#e05348"
              strokeWidth={1.6}
            />
          </g>

          {/* Compass Legend */}
          <text x={8} y={SVG_H - 8} fill="#cfc4ae" opacity={0.75} fontSize="8.5">
            S ←→ N (Divine Apex) · Top: West · Bottom: East
          </text>
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#d8ccb6]">
        <span className="truncate font-serif-lore italic">{selectedLabel}</span>
        <span className="flex items-center gap-3 text-[10px] tracking-wider text-[#b9c6c4] uppercase">
          <span>○ Province</span>
          <span className="text-[#ffe08a]">● Shrine</span>
          <span className="text-[#9efbe6]">◇ Sighting</span>
          <span className="text-[#ff857a]">◉ You</span>
        </span>
      </div>
    </div>
  );
};
