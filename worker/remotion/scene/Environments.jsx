// Environments.jsx — flat colourful 2D scenes for the cartoon-history
// engine: 14 environments (pyramids, temple, colosseum, castle, throne
// room, village, battlefield, ship, war room, trenches, library, market,
// forest, riverbank), day/sunset/night variants, seeded variation, rain +
// lightning for night storm scenes outdoors where weather fits, and story
// props (banners, torches, maps, columns, arches).
// Pure function of (kind, timeOfDay, seed, shotIndex, t, width, height).
import React from "react";
import { OUTLINE, hashStr, rngFrom, starPoints } from "./theme.js";

export const OUTDOOR = new Set(["pyramids", "temple", "colosseum", "castle", "village", "battlefield", "ship", "trenches", "market", "forest", "riverbank"]);
// Night storms (rain + lightning) only where weather makes sense.
const STORMY = new Set(["castle", "village", "battlefield", "ship", "trenches", "forest", "riverbank"]);

const SKIES = {
  day: ["#6fc3ee", "#dff4fd"],
  sunset: ["#7a5aa8", "#f9b26b"],
  night: ["#101736", "#2b3a6b"],
};
const GROUND = {
  pyramids: "#f0cf86", temple: "#e4d7b4", colosseum: "#e3c27a", castle: "#5ea04e", "throne-room": "#7a5a3a",
  village: "#6fae5a", battlefield: "#a89050", ship: "#2f8fd0", "war-room": "#4a3624", trenches: "#7a6a48",
  library: "#5d4630", market: "#d9b878", forest: "#3f7d44", riverbank: "#e8d29a",
};

export function envPalette(kind, timeOfDay = "day") {
  const [skyTop, skyBottom] = SKIES[timeOfDay] || SKIES.day;
  return {
    skyTop, skyBottom,
    ground: GROUND[kind] || "#69a84f",
    wall: timeOfDay === "night" ? "#4a5878" : "#f2e8d5",
    fog: skyBottom,
  };
}

/** Deterministic lightning flash strength 0..1 at time t. */
export function lightningOpacity(t, seed = 1) {
  const phase = (t * 0.42 + (Math.abs(seed) % 10) / 10) % 1;
  if (phase < 0.025) return 0.55;
  if (phase > 0.055 && phase < 0.085) return 0.35;
  return 0;
}

export function RainOverlay({ t = 0, width = 720, height = 1280, seed = 1, intensity = 1 }) {
  const rng = rngFrom(hashStr(`rain:${seed}`));
  const drops = Array.from({ length: Math.round(90 * intensity) }, () => [rng() * (width + 160) - 80, rng() * (height + 160), 26 + rng() * 30]);
  return (
    <g stroke="#bfe3f7" strokeWidth={3.5} strokeLinecap="round" opacity={0.55}>
      {drops.map(([x, y0, len], i) => {
        const y = ((y0 + t * 640) % (height + 160)) - 80;
        return <line key={i} x1={x} y1={y} x2={x - len * 0.28} y2={y + len} />;
      })}
    </g>
  );
}

export function LightningBolt({ x, y, scale = 1, opacity = 1 }) {
  return (
    <polygon
      points="0,0 -34,86 -6,86 -44,190 44,66 12,66 40,0"
      transform={`translate(${x} ${y}) scale(${scale})`}
      fill="#fff6a3" stroke={OUTLINE} strokeWidth={4} strokeLinejoin="round" opacity={opacity}
    />
  );
}

/* ---------- shared bits ---------- */

const O = { stroke: OUTLINE, strokeLinejoin: "round", strokeLinecap: "round" };

function Sky({ c }) {
  const { W, H, time, rng, t, gid } = c;
  const [top, bottom] = SKIES[time] || SKIES.day;
  const stars = time === "night"
    ? Array.from({ length: 46 }, () => [rng() * W, rng() * H * 0.5, 1.6 + rng() * 2.6]) : [];
  const clouds = Array.from({ length: 4 }, (_, i) => [
    ((rng() * W + t * (9 + i * 4)) % (W + 260)) - 130, H * (0.07 + rng() * 0.16), 0.75 + rng() * 0.7,
  ]);
  return (
    <g>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={top} /><stop offset="100%" stopColor={bottom} />
        </linearGradient>
      </defs>
      <rect x={0} y={0} width={W} height={H} fill={`url(#${gid})`} />
      {stars.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#ffffff" opacity={0.85} />)}
      {time === "day" && (
        <g {...O} strokeWidth={5}>
          <circle cx={W * 0.84} cy={H * 0.11} r={44 * c.u + 12} fill="#ffd23d" />
          <circle cx={W * 0.84 - 14} cy={H * 0.11 - 12} r={10} fill="#ffe98a" stroke="none" />
        </g>
      )}
      {time === "sunset" && <circle cx={W * 0.8} cy={H * 0.34} r={58 * c.u + 14} fill="#ff8a4b" stroke={OUTLINE} strokeWidth={5} />}
      {time === "night" && (
        <g>
          <circle cx={W * 0.84} cy={H * 0.11} r={40 * c.u + 10} fill="#f7f3d8" stroke={OUTLINE} strokeWidth={5} />
          <circle cx={W * 0.84 + 18} cy={H * 0.11 - 8} r={34 * c.u + 8} fill={top} opacity={0.92} />
        </g>
      )}
      {clouds.map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s * c.u + 0.3})`} fill={time === "night" ? "#39477a" : "#ffffff"} opacity={time === "night" ? 0.8 : 0.95}>
          <ellipse cx={0} cy={0} rx={58} ry={27} /><ellipse cx={-38} cy={9} rx={38} ry={20} /><ellipse cx={40} cy={9} rx={42} ry={21} />
        </g>
      ))}
    </g>
  );
}

function Pine({ x, y, s, color = "#2e7d46" }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} {...O} strokeWidth={5}>
      <rect x={-9} y={-34} width={18} height={38} fill="#6e5136" />
      <polygon points="0,-210 -58,-96 58,-96" fill={color} />
      <polygon points="0,-168 -68,-48 68,-48" fill={color} />
      <polygon points="0,-118 -76,4 76,4" fill={color} />
    </g>
  );
}

function Interior({ c, wall, floor }) {
  const { W, H, groundY } = c;
  return (
    <g>
      <rect x={0} y={0} width={W} height={H} fill={wall} />
      <rect x={0} y={groundY} width={W} height={H - groundY} fill={floor} />
      <path d={`M 0 ${groundY} L ${W} ${groundY}`} stroke={OUTLINE} strokeWidth={6} />
      {Array.from({ length: 6 }, (_, i) => (
        <line key={i} x1={(W / 6) * i + W * 0.04} y1={H} x2={(W / 6) * i + W * 0.1} y2={groundY}
          stroke={OUTLINE} strokeWidth={3.5} opacity={0.16} />
      ))}
    </g>
  );
}

function SceneForest(c) {
  const { W, H, groundY, rng, time } = c;
  const back = Array.from({ length: 8 }, (_, i) => [W * (0.01 + i * 0.14) + rng() * 24, groundY - H * 0.15, 0.95 + rng() * 0.35]);
  const mid = Array.from({ length: 6 }, (_, i) => [W * (-0.02 + i * 0.2) + rng() * 30, groundY + H * 0.015, 1.2 + rng() * 0.4]);
  const dark = time === "night";
  return (<g>
    <Sky c={c} />
    <rect x={0} y={groundY - H * 0.18} width={W} height={H - groundY + H * 0.18} fill={dark ? "#1f4630" : "#57a05e"} />
    {back.map(([x, y, s], i) => <Pine key={`b${i}`} x={x} y={y} s={s * (c.u + 0.25)} color={dark ? "#173d2a" : "#3f8a52"} />)}
    <polygon points={`${W * 0.4},${groundY - H * 0.1} ${W * 0.58},${groundY - H * 0.1} ${W * 0.74},${H} ${W * 0.26},${H}`}
      fill={dark ? "#4a3d2c" : "#c9a86a"} opacity={0.9} />
    {mid.map(([x, y, s], i) => <Pine key={`m${i}`} x={x} y={y} s={s * (c.u + 0.25)} color={dark ? "#1f5236" : "#2e7d46"} />)}
    <rect x={0} y={groundY + H * 0.05} width={W} height={H - groundY - H * 0.05} fill={dark ? "#265238" : "#4c9455"} opacity={0.85} />
    {dark && (
      <g fill="#ffe98a">
        <circle cx={W * 0.16} cy={H * 0.4} r={6} /><circle cx={W * 0.16 + 26} cy={H * 0.4} r={6} />
        <circle cx={W * 0.84} cy={H * 0.34} r={5} /><circle cx={W * 0.84 + 22} cy={H * 0.34} r={5} />
      </g>
    )}
    <g {...O} strokeWidth={4.5}>
      {Array.from({ length: 5 }, (_, i) => {
        const x = W * (0.08 + rng() * 0.84), y = H * (0.86 + rng() * 0.1);
        return <ellipse key={i} cx={x} cy={y} rx={17 + rng() * 15} ry={9 + rng() * 6} fill="#7d8ea3" />;
      })}
      <g transform={`translate(${W * 0.12} ${H * 0.9}) scale(${c.u + 0.3})`}>
        <path d="M -26 0 Q 0 -44 26 0 Z" fill="#e02b2b" />
        <circle cx={-10} cy={-16} r={5} fill="#ffffff" strokeWidth={3} /><circle cx={12} cy={-10} r={4} fill="#ffffff" strokeWidth={3} />
        <rect x={-8} y={0} width={16} height={18} fill="#fdf6e0" />
      </g>
    </g>
  </g>);
}

function SceneRiverbank(c) {
  const { W, H, groundY, rng, time, t } = c;
  const waterY = H * 0.52;
  return (<g>
    <Sky c={c} />
    {/* far bank trees */}
    <rect x={0} y={waterY - H * 0.045} width={W} height={H * 0.05} fill={time === "night" ? "#1f4630" : "#3f8a52"} />
    {Array.from({ length: 8 }, (_, i) => (
      <Pine key={i} x={W * (0.02 + i * 0.14) + rng() * 24} y={waterY - H * 0.03} s={(0.68 + rng() * 0.3) * (c.u + 0.3)}
        color={time === "night" ? "#173d2a" : "#2e7d46"} />
    ))}
    {/* river */}
    <rect x={0} y={waterY} width={W} height={groundY - waterY + H * 0.02} fill={time === "night" ? "#1f3a6b" : "#4db3e8"} />
    <g fill="none" stroke="#ffffff" strokeWidth={5} strokeLinecap="round" opacity={0.75}>
      {Array.from({ length: 14 }, (_, i) => {
        const x = rng() * W, y = waterY + H * 0.03 + rng() * (groundY - waterY - H * 0.05);
        const drift = Math.sin(t * 1.6 + i) * 10;
        return <path key={i} d={`M ${x + drift} ${y} Q ${x + 22 + drift} ${y - 9} ${x + 44 + drift} ${y}`} />;
      })}
    </g>
    {time !== "day" && <ellipse cx={W * 0.82} cy={waterY + H * 0.1} rx={W * 0.07} ry={12} fill="#ffe98a" opacity={0.5} />}
    {/* sandy bank */}
    <path d={`M 0 ${groundY + H * 0.02} Q ${W * 0.5} ${groundY - H * 0.045} ${W} ${groundY + H * 0.02} L ${W} ${H} L 0 ${H} Z`}
      fill={time === "night" ? "#8a7a52" : "#eed9a4"} />
    {/* reeds + rocks */}
    <g {...O} strokeWidth={4.5}>
      {[0.06, 0.9].map((f) => (
        <g key={f} transform={`translate(${W * f} ${groundY + H * 0.05}) scale(${c.u + 0.35})`}>
          {[-26, -8, 12, 30].map((x, i) => (
            <path key={i} d={`M ${x} 0 Q ${x + (i - 1.5) * 9} -72 ${x + (i - 1.5) * 16} -118`} fill="none" stroke="#3f8a52" strokeWidth={9} />
          ))}
          <ellipse cx={12} cy={-122} rx={10} ry={26} fill="#8a6238" />
        </g>
      ))}
      {Array.from({ length: 4 }, (_, i) => (
        <ellipse key={i} cx={W * (0.16 + rng() * 0.68)} cy={H * (0.88 + rng() * 0.08)}
          rx={16 + rng() * 17} ry={9 + rng() * 6} fill="#8d99a8" />
      ))}
      {/* half-buried clay amphora */}
      <g transform={`translate(${W * 0.8} ${H * 0.9}) rotate(-12) scale(${c.u + 0.3})`}>
        <path d="M -14 -50 L 14 -50 L 12 -38 Q 40 -20 34 14 Q 28 44 0 48 Q -28 44 -34 14 Q -40 -20 -12 -38 Z" fill="#c9733a" />
        <path d="M -30 -4 Q 0 8 30 -4" fill="none" stroke="#f2c230" strokeWidth={6} />
        <path d="M -16 -50 Q -44 -44 -34 -18 M 16 -50 Q 44 -44 34 -18" fill="none" stroke="#c9733a" strokeWidth={9} />
        <polygon points={starPoints(50, -44, 14, 6)} fill="#ffd23d" strokeWidth={3.5} />
      </g>
    </g>
  </g>);
}

/* ---------- history helpers ---------- */

function Flame({ x, y, s = 1, t = 0 }) {
  const f = 1 + Math.sin(t * 13 + x) * 0.1;
  return (
    <g transform={`translate(${x} ${y}) scale(${(s * f).toFixed(3)} ${(s * f).toFixed(3)})`}>
      <path d="M 0 0 Q -22 -26 -4 -62 Q 2 -42 12 -48 Q 26 -26 0 0 Z" fill="#ff9a2b" stroke={OUTLINE} strokeWidth={3.5} strokeLinejoin="round" />
      <path d="M 0 -4 Q -10 -20 -1 -38 Q 9 -24 0 -4 Z" fill="#ffd23d" />
    </g>
  );
}

function Pennant({ x, y, w = 70, h = 46, color = "#c0392b", t = 0, pole = 90, emblem = true }) {
  const wave = Math.sin(t * 4 + x * 0.05) * 6;
  return (
    <g {...O} strokeWidth={4.5}>
      <rect x={x - 4} y={y} width={8} height={pole} fill="#6b3f22" />
      <path d={`M ${x + 4} ${y + 2} Q ${x + w / 2} ${y - 10 + wave} ${x + w} ${y + 2} L ${x + w} ${y + h} Q ${x + w / 2} ${y + h + 10 - wave} ${x + 4} ${y + h} Z`} fill={color} />
      {emblem && <polygon points={starPoints(x + w / 2 + 2, y + h / 2 + 1, 12, 5)} fill="#f2c230" strokeWidth={3} />}
    </g>
  );
}

function Merlons({ x, y, w, n = 6, h = 22, fill }) {
  const mw = w / (n * 2 - 1);
  return (
    <g {...O} strokeWidth={4.5} fill={fill}>
      {Array.from({ length: n }, (_, i) => <rect key={i} x={x + i * mw * 2} y={y - h} width={mw} height={h + 2} />)}
    </g>
  );
}

function Column({ x, y, w, h, fill = "#f1ead8", shade = "#d8cdb0" }) {
  return (
    <g {...O} strokeWidth={4.5}>
      <rect x={x - w * 0.62} y={y} width={w * 1.24} height={h * 0.05} rx={3} fill={fill} />
      <rect x={x - w / 2} y={y + h * 0.05} width={w} height={h * 0.9} fill={fill} />
      <path d={`M ${x - w * 0.18} ${y + h * 0.07} L ${x - w * 0.18} ${y + h * 0.93} M ${x + w * 0.18} ${y + h * 0.07} L ${x + w * 0.18} ${y + h * 0.93}`} stroke={shade} strokeWidth={4} />
      <rect x={x - w * 0.62} y={y + h * 0.95} width={w * 1.24} height={h * 0.05} rx={3} fill={fill} />
    </g>
  );
}

function Pyramid({ cx, baseY, w, h, dark }) {
  const L = dark ? "#9a8556" : "#f2d48e", R = dark ? "#76653e" : "#d9a95a";
  const rows = 5;
  return (
    <g {...O} strokeWidth={5}>
      <polygon points={`${cx - w / 2},${baseY} ${cx},${baseY - h} ${cx},${baseY}`} fill={L} />
      <polygon points={`${cx},${baseY - h} ${cx + w / 2},${baseY} ${cx},${baseY}`} fill={R} />
      <g stroke={OUTLINE} strokeWidth={2.5} opacity={0.25} fill="none">
        {Array.from({ length: rows }, (_, i) => {
          const f = (i + 1) / (rows + 1);
          return <path key={i} d={`M ${cx - (w / 2) * (1 - f)} ${baseY - h * f} L ${cx + (w / 2) * (1 - f)} ${baseY - h * f}`} />;
        })}
      </g>
    </g>
  );
}

function Palm({ x, y, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} {...O} strokeWidth={4.5}>
      <path d="M 0 0 Q 18 -90 6 -170" fill="none" stroke="#8a5a2b" strokeWidth={16} />
      {[-70, -35, 0, 35, 70].map((a, i) => (
        <path key={i} d="M 6 -170 Q 50 -214 96 -176 Q 52 -192 6 -170 Z" fill={i % 2 ? "#3f8a52" : "#4da35a"} transform={`rotate(${a} 6 -170)`} />
      ))}
    </g>
  );
}

function Arch({ x, y, w, h, fill = "#4a3526" }) {
  return <path d={`M ${x} ${y + h} L ${x} ${y + w / 2} Q ${x} ${y} ${x + w / 2} ${y} Q ${x + w} ${y} ${x + w} ${y + w / 2} L ${x + w} ${y + h} Z`} fill={fill} stroke={OUTLINE} strokeWidth={3.5} strokeLinejoin="round" />;
}

function Hut({ x, y, s = 1, wall = "#d9b98a", roof = "#c9a04a" }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} {...O} strokeWidth={5}>
      <rect x={-70} y={-96} width={140} height={96} fill={wall} />
      <path d="M -70 -96 L -70 -70 M 70 -96 L 70 -70" stroke="#8a5a2b" strokeWidth={5} />
      <path d="M -92 -92 L 0 -176 L 92 -92 Q 0 -112 -92 -92 Z" fill={roof} />
      <path d="M -60 -104 L -52 -90 M -30 -112 L -22 -96 M 8 -116 L 16 -98 M 40 -110 L 48 -96" stroke="#9c7a30" strokeWidth={4} />
      <path d="M -24 0 L -24 -52 Q 0 -70 24 -52 L 24 0 Z" fill="#6b3f22" />
      <rect x={34} y={-68} width={26} height={24} rx={4} fill="#ffe98a" strokeWidth={4} />
    </g>
  );
}

/* ---------- new scenes ---------- */

function ScenePyramids(c) {
  const { W, H, groundY, time, t, u } = c;
  const dark = time === "night";
  return (<g>
    <Sky c={c} />
    <rect x={0} y={H * 0.6} width={W} height={H - H * 0.6} fill={dark ? "#8a7a52" : "#f0cf86"} />
    <Pyramid cx={W * 0.74} baseY={H * 0.62} w={W * 0.78} h={H * 0.3} dark={dark} />
    <Pyramid cx={W * 0.2} baseY={H * 0.63} w={W * 0.42} h={H * 0.16} dark={dark} />
    <path d={`M 0 ${H * 0.66} Q ${W * 0.3} ${H * 0.6} ${W * 0.6} ${H * 0.67} T ${W} ${H * 0.65} L ${W} ${H} L 0 ${H} Z`} fill={dark ? "#9a8a60" : "#f6dc9b"} stroke={OUTLINE} strokeWidth={5} strokeLinejoin="round" />
    <path d={`M 0 ${groundY} Q ${W * 0.4} ${groundY - H * 0.04} ${W} ${groundY + H * 0.01} L ${W} ${H} L 0 ${H} Z`} fill={dark ? "#a39265" : "#fbe7b0"} />
    <Palm x={W * 0.08} y={H * 0.76} s={(u + 0.5) * 0.85} />
    <Palm x={W * 0.93} y={H * 0.72} s={(u + 0.5) * 0.7} />
    <g {...O} strokeWidth={4.5} fill={dark ? "#7d6f4a" : "#e2bd72"}>
      <path d={`M ${W * 0.4} ${H * 0.9} Q ${W * 0.46} ${H * 0.87} ${W * 0.52} ${H * 0.9} Z`} />
      <path d={`M ${W * 0.12} ${H * 0.93} Q ${W * 0.17} ${H * 0.9} ${W * 0.22} ${H * 0.93} Z`} />
    </g>
    <g opacity={0.5} fill="none" stroke="#ffffff" strokeWidth={4} strokeLinecap="round">
      {Array.from({ length: 3 }, (_, i) => <path key={i} d={`M ${W * (0.1 + i * 0.3) + Math.sin(t + i) * 8} ${H * 0.69 + i * 6} q 30 -8 60 0`} />)}
    </g>
  </g>);
}

function SceneTemple(c) {
  const { W, H, groundY, time, u } = c;
  const dark = time === "night";
  const marble = dark ? "#b9b4a6" : "#f4eedc", shade = dark ? "#8d8878" : "#d8cdb0";
  const cols = 6, cw = W * 0.062, left = W * 0.16, span = W * 0.68, top = H * 0.37, ch = H * 0.3;
  return (<g>
    <Sky c={c} />
    <path d={`M 0 ${H * 0.58} Q ${W * 0.25} ${H * 0.4} ${W * 0.5} ${H * 0.46} T ${W} ${H * 0.5} L ${W} ${H} L 0 ${H} Z`} fill={dark ? "#4a6a44" : "#8fbf6a"} stroke={OUTLINE} strokeWidth={5} strokeLinejoin="round" />
    <rect x={0} y={groundY} width={W} height={H - groundY} fill={dark ? "#8d8878" : "#e4d7b4"} />
    <g {...O} strokeWidth={5}>
      <rect x={W * 0.1} y={top + ch + 22} width={W * 0.8} height={20} rx={4} fill={marble} />
      <rect x={W * 0.06} y={top + ch + 40} width={W * 0.88} height={22} rx={4} fill={shade} />
      <rect x={W * 0.03} y={top + ch + 60} width={W * 0.94} height={24} rx={4} fill={marble} />
    </g>
    {Array.from({ length: cols }, (_, i) => <Column key={i} x={left + (span / (cols - 1)) * i} y={top} w={cw} h={ch + 24} fill={marble} shade={shade} />)}
    <g {...O} strokeWidth={5}>
      <rect x={W * 0.1} y={top - 28} width={W * 0.8} height={32} fill={marble} />
      <polygon points={`${W * 0.08},${top - 28} ${W * 0.5},${top - H * 0.15} ${W * 0.92},${top - 28}`} fill={marble} />
      <polygon points={`${W * 0.2},${top - 36} ${W * 0.5},${top - H * 0.115} ${W * 0.8},${top - 36}`} fill={shade} opacity={0.6} />
      <circle cx={W * 0.5} cy={top - H * 0.06} r={16 * u + 6} fill="#2b6fd9" />
    </g>
    <g transform={`translate(${W * 0.07} ${H * 0.74})`}><rect x={-6} y={-60} width={12} height={60} fill="#8a5a2b" stroke={OUTLINE} strokeWidth={4} /><ellipse cx={0} cy={-84} rx={52 * (u + 0.4)} ry={40 * (u + 0.4)} fill="#6a9a58" stroke={OUTLINE} strokeWidth={5} /></g>
  </g>);
}

function SceneColosseum(c) {
  const { W, H, groundY, time } = c;
  const dark = time === "night";
  const stone = dark ? "#a89a7c" : "#e7d3a5", deep = dark ? "#3a2c20" : "#5a3f2a";
  const tiers = 3, tierH = H * 0.1, top = H * 0.3;
  return (<g>
    <Sky c={c} />
    <g {...O} strokeWidth={5}>
      <rect x={W * 0.02} y={top} width={W * 0.96} height={tierH * tiers + 14} fill={stone} />
      <rect x={W * 0.02} y={top - 18} width={W * 0.96} height={22} fill={dark ? "#8f8165" : "#d4bd8a"} />
    </g>
    {Array.from({ length: tiers }, (_, r) => Array.from({ length: 7 }, (_, i) => {
      const aw = W * 0.092;
      return <Arch key={`${r}-${i}`} x={W * 0.05 + i * (aw + W * 0.025)} y={top + 14 + r * tierH} w={aw} h={tierH * 0.78} fill={deep} />;
    }))}
    {[0.03, 0.97].map((f) => <Pennant key={f} x={W * f} y={top - 78} color="#c0392b" t={c.t} pole={64} w={60} h={38} />)}
    <rect x={0} y={groundY - H * 0.06} width={W} height={H - groundY + H * 0.06} fill={dark ? "#a98b52" : "#e3c27a"} stroke={OUTLINE} strokeWidth={5} />
    <g opacity={0.35} fill="none" stroke="#8a6a32" strokeWidth={4}>
      <ellipse cx={W / 2} cy={H * 0.9} rx={W * 0.42} ry={H * 0.05} /><ellipse cx={W / 2} cy={H * 0.9} rx={W * 0.25} ry={H * 0.03} />
    </g>
    <g {...O} strokeWidth={4.5}>
      {Array.from({ length: 4 }, (_, i) => <circle key={i} cx={W * (0.14 + i * 0.24)} cy={top - 4} r={0} />)}
    </g>
  </g>);
}

function SceneCastle(c) {
  const { W, H, groundY, time, t } = c;
  const dark = time === "night";
  const wall = dark ? "#7d8696" : "#bfc7d4", wallD = dark ? "#5d6677" : "#9aa4b5", roof = "#b5342b";
  const keepW = W * 0.3;
  return (<g>
    <Sky c={c} />
    <path d={`M 0 ${H * 0.55} Q ${W * 0.3} ${H * 0.45} ${W * 0.6} ${H * 0.52} T ${W} ${H * 0.5} L ${W} ${H} L 0 ${H} Z`} fill={dark ? "#2f5a3d" : "#6fae5a"} stroke={OUTLINE} strokeWidth={5} strokeLinejoin="round" />
    {/* curtain wall */}
    <g {...O} strokeWidth={5}>
      <rect x={W * 0.04} y={H * 0.42} width={W * 0.92} height={H * 0.17} fill={wall} />
    </g>
    <Merlons x={W * 0.04} y={H * 0.42} w={W * 0.92} n={11} h={22} fill={wall} />
    {/* keep */}
    <g {...O} strokeWidth={5}>
      <rect x={W * 0.35} y={H * 0.26} width={keepW} height={H * 0.33} fill={wallD} />
    </g>
    <Merlons x={W * 0.35} y={H * 0.26} w={keepW} n={5} h={24} fill={wallD} />
    <Arch x={W * 0.46} y={H * 0.3} w={W * 0.08} h={H * 0.06} fill={dark ? "#ffe98a" : "#22305c"} />
    {/* towers */}
    {[0.14, 0.86].map((f, i) => (
      <g key={i} {...O} strokeWidth={5}>
        <rect x={W * f - W * 0.075} y={H * 0.3} width={W * 0.15} height={H * 0.29} fill={wall} />
        <polygon points={`${W * f - W * 0.095},${H * 0.3} ${W * f},${H * 0.19} ${W * f + W * 0.095},${H * 0.3}`} fill={roof} />
        <Arch x={W * f - W * 0.02} y={H * 0.36} w={W * 0.04} h={H * 0.05} fill={dark ? "#ffe98a" : "#22305c"} />
      </g>
    ))}
    <Pennant x={W * 0.5} y={H * 0.15} color="#c0392b" t={t} pole={H * 0.12} />
    <Pennant x={W * 0.14} y={H * 0.1} color="#2b6fd9" t={t + 1} pole={H * 0.1} w={54} h={34} />
    <Pennant x={W * 0.86} y={H * 0.1} color="#2b6fd9" t={t + 2} pole={H * 0.1} w={54} h={34} />
    {/* gate */}
    <g {...O} strokeWidth={5}>
      <path d={`M ${W * 0.41} ${H * 0.59} L ${W * 0.41} ${H * 0.5} Q ${W * 0.5} ${H * 0.4} ${W * 0.59} ${H * 0.5} L ${W * 0.59} ${H * 0.59} Z`} fill="#3a2a1a" />
      {Array.from({ length: 5 }, (_, i) => <line key={i} x1={W * (0.43 + i * 0.035)} y1={H * 0.46} x2={W * (0.43 + i * 0.035)} y2={H * 0.59} stroke="#8a96a5" strokeWidth={6} />)}
    </g>
    <rect x={0} y={groundY - H * 0.02} width={W} height={H - groundY + H * 0.02} fill={dark ? "#2f5a3d" : "#5ea04e"} />
    <polygon points={`${W * 0.44},${H * 0.59} ${W * 0.56},${H * 0.59} ${W * 0.78},${H} ${W * 0.22},${H}`} fill={dark ? "#6b5a3a" : "#d9b86a"} opacity={0.95} />
  </g>);
}

function SceneThroneRoom(c) {
  const { W, H, groundY, t, time, u } = c;
  return (<g>
    <Interior c={c} wall="#b59d78" floor="#7a5a3a" />
    {/* arched windows */}
    {[0.08, 0.76].map((f) => (
      <g key={f}>
        <Arch x={W * f} y={H * 0.16} w={W * 0.16} h={H * 0.3} fill={time === "night" ? "#22305c" : "#bfe6f7"} />
        <path d={`M ${W * (f + 0.08)} ${H * 0.2} L ${W * (f + 0.08)} ${H * 0.46}`} stroke={OUTLINE} strokeWidth={4} />
      </g>
    ))}
    {/* stone pillars */}
    {[0.0, 0.96].map((f) => <g key={f}><rect x={W * f - 8} y={0} width={W * 0.06} height={groundY} fill="#9c8660" stroke={OUTLINE} strokeWidth={5} /></g>)}
    {/* hanging banners */}
    {[0.3, 0.7].map((f, i) => (
      <g key={f} {...O} strokeWidth={5}>
        <rect x={W * f - 3} y={H * 0.02} width={6} height={H * 0.04} fill="#6b3f22" />
        <path d={`M ${W * f - 36} ${H * 0.05} L ${W * f + 36} ${H * 0.05} L ${W * f + 36} ${H * 0.25} L ${W * f} ${H * 0.28} L ${W * f - 36} ${H * 0.25} Z`} fill={i ? "#2b6fd9" : "#c0392b"} />
        <polygon points={starPoints(W * f, H * 0.15, 18, 7)} fill="#f2c230" strokeWidth={3.5} />
      </g>
    ))}
    {/* dais, carpet, throne */}
    <polygon points={`${W * 0.4},${groundY} ${W * 0.6},${groundY} ${W * 0.86},${H} ${W * 0.14},${H}`} fill="#a8242e" stroke={OUTLINE} strokeWidth={5} strokeLinejoin="round" />
    <g {...O} strokeWidth={5}>
      <rect x={W * 0.3} y={groundY - H * 0.035} width={W * 0.4} height={H * 0.035} fill="#8f7a52" />
      <rect x={W * 0.34} y={groundY - H * 0.07} width={W * 0.32} height={H * 0.035} fill="#a08a5c" />
      <path d={`M ${W * 0.42} ${groundY - H * 0.07} L ${W * 0.42} ${H * 0.3} Q ${W * 0.5} ${H * 0.24} ${W * 0.58} ${H * 0.3} L ${W * 0.58} ${groundY - H * 0.07} Z`} fill="#f2c230" />
      <path d={`M ${W * 0.45} ${groundY - H * 0.1} L ${W * 0.45} ${H * 0.34} Q ${W * 0.5} ${H * 0.3} ${W * 0.55} ${H * 0.34} L ${W * 0.55} ${groundY - H * 0.1} Z`} fill="#a8242e" />
    </g>
    {[0.2, 0.8].map((f) => (
      <g key={f}>
        <rect x={W * f - 4} y={H * 0.5} width={8} height={30} fill="#6b3f22" stroke={OUTLINE} strokeWidth={4} />
        <Flame x={W * f} y={H * 0.5} s={0.9 * (u + 0.4)} t={t} />
      </g>
    ))}
  </g>);
}

function SceneVillage(c) {
  const { W, H, groundY, time, rng, u } = c;
  const dark = time === "night";
  return (<g>
    <Sky c={c} />
    <path d={`M 0 ${H * 0.56} Q ${W * 0.3} ${H * 0.48} ${W * 0.6} ${H * 0.55} T ${W} ${H * 0.52} L ${W} ${H} L 0 ${H} Z`} fill={dark ? "#2f5a3d" : "#86bf62"} stroke={OUTLINE} strokeWidth={5} strokeLinejoin="round" />
    {Array.from({ length: 5 }, (_, i) => <Pine key={i} x={W * (0.05 + i * 0.22) + rng() * 20} y={H * 0.54} s={(0.8 + rng() * 0.3) * (u + 0.3)} color={dark ? "#173d2a" : "#2e7d46"} />)}
    <Hut x={W * 0.2} y={H * 0.68} s={(u + 0.55) * 0.9} roof={dark ? "#8a7030" : "#c9a04a"} />
    <Hut x={W * 0.78} y={H * 0.66} s={(u + 0.55) * 0.8} wall="#cfae7a" roof={dark ? "#8a7030" : "#d9b45a"} />
    <rect x={0} y={groundY - H * 0.02} width={W} height={H - groundY + H * 0.02} fill={dark ? "#2f5a3d" : "#6fae5a"} />
    <path d={`M ${W * 0.4} ${H * 0.62} Q ${W * 0.5} ${H * 0.7} ${W * 0.46} ${H * 0.8} Q ${W * 0.3} ${H * 0.9} ${W * 0.2} ${H} L ${W * 0.8} ${H} Q ${W * 0.64} ${H * 0.88} ${W * 0.56} ${H * 0.78} Q ${W * 0.52} ${H * 0.68} ${W * 0.46} ${H * 0.62} Z`} fill={dark ? "#6b5a3a" : "#d9b86a"} opacity={0.9} />
    <g {...O} strokeWidth={4.5}>
      {/* well + fence */}
      <rect x={W * 0.52} y={H * 0.74} width={70} height={44} rx={6} fill="#9aa4b5" />
      <path d={`M ${W * 0.52 + 4} ${H * 0.74} L ${W * 0.52 + 4} ${H * 0.7} L ${W * 0.52 + 66} ${H * 0.7} L ${W * 0.52 + 66} ${H * 0.74}`} fill="none" stroke="#6b3f22" strokeWidth={7} />
      {Array.from({ length: 6 }, (_, i) => <rect key={i} x={W * 0.02 + i * 26} y={H * 0.86} width={10} height={48} fill="#8a5a2b" />)}
      <path d={`M ${W * 0.02} ${H * 0.88} L ${W * 0.02 + 140} ${H * 0.88} M ${W * 0.02} ${H * 0.91} L ${W * 0.02 + 140} ${H * 0.91}`} stroke="#8a5a2b" strokeWidth={7} />
      <ellipse cx={W * 0.9} cy={H * 0.92} rx={42} ry={24} fill="#e8c460" />
    </g>
    {dark && <g fill="#ffe98a"><circle cx={W * 0.2 + 46} cy={H * 0.68 - 58} r={9} /><circle cx={W * 0.78 + 42} cy={H * 0.66 - 55} r={8} /></g>}
  </g>);
}

function SceneBattlefield(c) {
  const { W, H, time, t, u } = c;
  const dark = time === "night";
  return (<g>
    <Sky c={c} />
    <path d={`M 0 ${H * 0.52} Q ${W * 0.25} ${H * 0.44} ${W * 0.5} ${H * 0.5} T ${W} ${H * 0.48} L ${W} ${H} L 0 ${H} Z`} fill={dark ? "#3a4a30" : "#8aa05a"} stroke={OUTLINE} strokeWidth={5} strokeLinejoin="round" />
    {/* distant armies: banners + tents */}
    {[0.12, 0.3, 0.7, 0.9].map((f, i) => <Pennant key={i} x={W * f} y={H * 0.36 + (i % 2) * 14} color={i < 2 ? "#2b6fd9" : "#c0392b"} t={t + i} pole={H * 0.12} w={56} h={36} emblem={false} />)}
    {[0.2, 0.8].map((f, i) => (
      <g key={f} {...O} strokeWidth={4.5}>
        <polygon points={`${W * f - 54},${H * 0.52} ${W * f},${H * 0.45} ${W * f + 54},${H * 0.52}`} fill={i ? "#c9a86a" : "#e8dcc0"} />
        <polygon points={`${W * f - 16},${H * 0.52} ${W * f},${H * 0.485} ${W * f + 16},${H * 0.52}`} fill="#3a2a1a" />
      </g>
    ))}
    <rect x={0} y={H * 0.58} width={W} height={H - H * 0.58} fill={dark ? "#4a4a30" : "#a89050"} />
    <path d={`M 0 ${H * 0.66} Q ${W * 0.5} ${H * 0.6} ${W} ${H * 0.66} L ${W} ${H} L 0 ${H} Z`} fill={dark ? "#554a30" : "#b89a5a"} />
    {/* smoke plumes */}
    <g fill={dark ? "#2a2f3a" : "#6d7482"} opacity={0.55}>
      {[0.3, 0.62, 0.84].map((f, i) => Array.from({ length: 4 }, (_, k) => (
        <circle key={`${i}-${k}`} cx={W * f + Math.sin(t * 0.8 + k + i) * 10 + k * 5} cy={H * 0.44 - k * 34 - ((t * 14) % 20)} r={26 + k * 12} />
      )))}
    </g>
    <g {...O} strokeWidth={4.5}>
      {[[0.1, 0.9, -14], [0.86, 0.93, 10], [0.5, 0.95, -4]].map(([fx, fy, rot], i) => (
        <g key={i} transform={`translate(${W * fx} ${H * fy}) rotate(${rot}) scale(${u + 0.35})`}>
          <rect x={-5} y={-120} width={10} height={130} fill="#8a5a2b" /><polygon points="0,-150 -11,-118 11,-118" fill="#dfe7ec" />
        </g>
      ))}
      <g transform={`translate(${W * 0.74} ${H * 0.91}) scale(${u + 0.3})`}><circle cx={0} cy={0} r={38} fill="#c0392b" /><circle cx={0} cy={0} r={28} fill="none" stroke="#f2c230" strokeWidth={6} /><circle cx={0} cy={0} r={9} fill="#c9963a" /></g>
    </g>
  </g>);
}

function SceneShip(c) {
  const { W, H, time, t, u } = c;
  const dark = time === "night";
  const seaY = H * 0.5, bob = Math.sin(t * 1.6) * 8, tilt = Math.sin(t * 1.3) * 1.8;
  return (<g>
    <Sky c={c} />
    <rect x={0} y={seaY} width={W} height={H - seaY} fill={dark ? "#1f3a6b" : "#2f8fd0"} />
    <rect x={0} y={seaY} width={W} height={H * 0.05} fill={dark ? "#27488a" : "#5db3e8"} opacity={0.7} />
    <g transform={`translate(${W * 0.5} ${H * 0.62 + bob}) rotate(${tilt})`} {...O} strokeWidth={5.5}>
      <rect x={-6} y={-H * 0.36} width={12} height={H * 0.34} fill="#6b3f22" />
      <path d={`M ${-W * 0.22} ${-H * 0.33} Q 0 ${-H * 0.28} ${W * 0.22} ${-H * 0.33} L ${W * 0.2} ${-H * 0.12} Q 0 ${-H * 0.07} ${-W * 0.2} ${-H * 0.12} Z`} fill="#f7f3e8" />
      {[-0.13, -0.065, 0, 0.065, 0.13].map((f, i) => i % 2 === 0 && <path key={i} d={`M ${W * f - W * 0.032} ${-H * 0.32} L ${W * f - W * 0.032} ${-H * 0.115} L ${W * f + W * 0.032} ${-H * 0.115} L ${W * f + W * 0.032} ${-H * 0.32} Z`} fill="#c0392b" strokeWidth={0} />)}
      <polygon points={`6,${-H * 0.36} ${W * 0.1},${-H * 0.345} 6,${-H * 0.33}`} fill="#f2c230" />
      <path d={`M ${-W * 0.3} -20 Q ${-W * 0.34} ${-H * 0.08} ${-W * 0.28} ${-H * 0.1} L ${W * 0.26} ${-H * 0.06} Q ${W * 0.34} ${-H * 0.07} ${W * 0.36} ${-H * 0.14} Q ${W * 0.36} -10 ${W * 0.24} 28 L ${-W * 0.22} 28 Q ${-W * 0.3} 20 ${-W * 0.3} -20 Z`} fill="#8a5a2b" />
      <path d={`M ${-W * 0.28} -4 L ${W * 0.3} -4`} stroke="#c9963a" strokeWidth={8} fill="none" />
      {[-0.2, -0.08, 0.04, 0.16].map((f) => <circle key={f} cx={W * f} cy={10} r={11 * (u + 0.4)} fill="#c9963a" strokeWidth={4.5} />)}
    </g>
    <g fill="none" stroke="#ffffff" strokeWidth={6} strokeLinecap="round" opacity={0.7}>
      {Array.from({ length: 9 }, (_, i) => {
        const y = seaY + H * 0.08 + (i % 5) * H * 0.075, x = ((i * 137 + t * 30) % (W + 120)) - 60;
        return <path key={i} d={`M ${x} ${y} q 24 -14 48 0 q 24 14 48 0`} />;
      })}
    </g>
    <path d={`M 0 ${H * 0.9} Q ${W * 0.25} ${H * 0.86 + Math.sin(t * 2) * 6} ${W * 0.5} ${H * 0.9} T ${W} ${H * 0.9} L ${W} ${H} L 0 ${H} Z`} fill={dark ? "#27488a" : "#1f7bbf"} stroke={OUTLINE} strokeWidth={5} />
  </g>);
}

function SceneWarRoom(c) {
  const { W, H, groundY, t, u } = c;
  return (<g>
    <Interior c={c} wall="#6b5238" floor="#4a3624" />
    <g {...O} strokeWidth={5}>
      <rect x={W * 0.06} y={H * 0.12} width={W * 0.2} height={H * 0.22} rx={8} fill="#3a2a1a" />
      <path d={`M ${W * 0.06} ${H * 0.23} L ${W * 0.26} ${H * 0.23}`} stroke="#6b5238" strokeWidth={5} />
    </g>
    <Pennant x={W * 0.8} y={H * 0.1} color="#2b6fd9" w={90} h={120} pole={H * 0.3} t={t} />
    {[0.3, 0.62].map((f) => (
      <g key={f}>
        <path d={`M ${W * f} ${H * 0.02} L ${W * f} ${H * 0.14}`} stroke={OUTLINE} strokeWidth={4} />
        <rect x={W * f - 18} y={H * 0.14} width={36} height={44} rx={8} fill="#c9963a" stroke={OUTLINE} strokeWidth={5} />
        <ellipse cx={W * f} cy={H * 0.145} rx={60 * (u + 0.2)} ry={46 * (u + 0.2)} fill="#ffe98a" opacity={0.24} />
      </g>
    ))}
    {/* map table */}
    <g {...O} strokeWidth={5.5}>
      <polygon points={`${W * 0.12},${groundY + H * 0.03} ${W * 0.88},${groundY + H * 0.03} ${W * 0.96},${groundY + H * 0.1} ${W * 0.04},${groundY + H * 0.1}`} fill="#8a5a2b" />
      <polygon points={`${W * 0.16},${groundY + H * 0.036} ${W * 0.84},${groundY + H * 0.036} ${W * 0.92},${groundY + H * 0.094} ${W * 0.08},${groundY + H * 0.094}`} fill="#f3e3b8" />
      <path d={`M ${W * 0.22} ${groundY + H * 0.075} Q ${W * 0.4} ${groundY + H * 0.045} ${W * 0.6} ${groundY + H * 0.07} T ${W * 0.8} ${groundY + H * 0.06}`} fill="none" stroke="#c0392b" strokeWidth={5} strokeDasharray="10 8" />
      <path d={`M ${W * 0.62} ${groundY + H * 0.05} l 16 14 m 0 -14 l -16 14`} stroke="#c0392b" strokeWidth={7} />
      {[0.3, 0.46, 0.7].map((f, i) => <circle key={f} cx={W * f} cy={groundY + H * (0.055 + (i % 2) * 0.016)} r={9} fill={i === 2 ? "#c0392b" : "#2b6fd9"} strokeWidth={4} />)}
      <rect x={W * 0.08} y={groundY + H * 0.1} width={14} height={H * 0.08} fill="#6b3f22" />
      <rect x={W * 0.9} y={groundY + H * 0.1} width={14} height={H * 0.08} fill="#6b3f22" />
    </g>
  </g>);
}

function SceneTrenches(c) {
  const { W, H, groundY, time, t } = c;
  const dark = time === "night";
  return (<g>
    <Sky c={c} />
    <rect x={0} y={H * 0.5} width={W} height={H - H * 0.5} fill={dark ? "#3a3326" : "#7a6a48"} />
    <g fill={dark ? "#2a2f3a" : "#8a8f99"} opacity={0.5}>
      {[0.2, 0.55, 0.85].map((f, i) => Array.from({ length: 3 }, (_, k) => <circle key={`${i}-${k}`} cx={W * f + Math.sin(t * 0.7 + k + i) * 8} cy={H * 0.44 - k * 30 - ((t * 10) % 16)} r={24 + k * 12} />))}
    </g>
    {/* barbed wire */}
    <g {...O} strokeWidth={4} fill="none">
      {[0.15, 0.4, 0.65, 0.9].map((f, i) => <path key={i} d={`M ${W * f} ${H * 0.62} L ${W * f} ${H * 0.54}`} stroke="#4a3a2a" strokeWidth={7} />)}
      <path d={`M ${W * 0.08} ${H * 0.55} l 18 -10 l 18 10 l 18 -10 l 18 10 l 18 -10 l 18 10 l 18 -10 l 18 10 l 18 -10 l 18 10 l 18 -10 l 18 10 l 18 -10 l 18 10 l 18 -10 l 18 10 l 18 -10 l 18 10 l 18 -10 l 18 10 l 18 -10`} stroke="#3a3a42" strokeWidth={3.5} />
    </g>
    <ellipse cx={W * 0.5} cy={H * 0.7} rx={W * 0.16} ry={H * 0.018} fill={dark ? "#2a2418" : "#5b4d34"} stroke={OUTLINE} strokeWidth={4} />
    {/* trench wall of sandbags */}
    <rect x={0} y={groundY - H * 0.06} width={W} height={H - groundY + H * 0.06} fill={dark ? "#2a2418" : "#5b4d34"} />
    <g {...O} strokeWidth={4.5} fill={dark ? "#7a6e4a" : "#c9b27a"}>
      {Array.from({ length: 2 }, (_, r) => Array.from({ length: 8 }, (_, i) => (
        <rect key={`${r}-${i}`} x={i * (W / 7.2) - (r ? W * 0.07 : 0)} y={groundY - H * (0.085 - r * 0.036)} width={W / 7.6} height={H * 0.042} rx={14} />
      )))}
    </g>
    <g {...O} strokeWidth={4.5}>
      {[0.1, 0.5, 0.88].map((f) => <rect key={f} x={W * f - 7} y={groundY - H * 0.02} width={14} height={H * 0.17} fill="#6b3f22" />)}
      <rect x={0} y={H * 0.93} width={W} height={18} fill="#8a5a2b" />
    </g>
  </g>);
}

function SceneLibrary(c) {
  const { W, H, groundY, time, t, rng } = c;
  const colors = ["#c0392b", "#2b6fd9", "#3d7a5a", "#c9963a", "#7a2f8f", "#e8dcc0", "#8a4f2b"];
  const shelf = (x0, w) => (
    <g {...O} strokeWidth={4}>
      <rect x={x0} y={H * 0.08} width={w} height={groundY - H * 0.08} fill="#5d4630" />
      {Array.from({ length: 5 }, (_, r) => {
        const y = H * 0.1 + r * (groundY - H * 0.12) / 5;
        let x = x0 + 8;
        const books = [];
        while (x < x0 + w - 20) {
          const bw = 14 + rng() * 14, bh = 46 + rng() * 34;
          books.push(<rect key={`${r}-${x}`} x={x} y={y + (groundY - H * 0.12) / 5 - 8 - bh} width={bw} height={bh} fill={colors[Math.floor(rng() * colors.length)]} />);
          x += bw + 2;
        }
        return <g key={r}>{books}<rect x={x0} y={y + (groundY - H * 0.12) / 5 - 8} width={w} height={10} fill="#8a5a2b" /></g>;
      })}
    </g>
  );
  return (<g>
    <Interior c={c} wall="#8a6a45" floor="#5d4630" />
    {shelf(0, W * 0.3)}
    {shelf(W * 0.7, W * 0.3)}
    <Arch x={W * 0.36} y={H * 0.12} w={W * 0.28} h={H * 0.3} fill={time === "night" ? "#22305c" : "#bfe6f7"} />
    {time === "night" && <circle cx={W * 0.55} cy={H * 0.22} r={20} fill="#f7f3d8" stroke={OUTLINE} strokeWidth={4} />}
    <g {...O} strokeWidth={5}>
      <rect x={W * 0.34} y={groundY + H * 0.01} width={W * 0.32} height={H * 0.035} rx={6} fill="#8a5a2b" />
      <rect x={W * 0.38} y={groundY - H * 0.01} width={W * 0.14} height={H * 0.022} rx={4} fill="#f3e3b8" />
      <rect x={W * 0.57} y={groundY - H * 0.06} width={14} height={H * 0.07} fill="#f7f3e8" /><Flame x={W * 0.57 + 7} y={groundY - H * 0.06} s={0.6} t={t} />
    </g>
    <ellipse cx={W * 0.5} cy={H * 0.36} rx={W * 0.3} ry={H * 0.2} fill="#ffe98a" opacity={0.12} />
  </g>);
}

function SceneMarket(c) {
  const { W, H, groundY, time } = c;
  const dark = time === "night";
  const stall = (cx, y, w, col1) => (
    <g key={cx} {...O} strokeWidth={5}>
      <rect x={cx - w / 2 + 8} y={y - H * 0.16} width={10} height={H * 0.16} fill="#6b3f22" />
      <rect x={cx + w / 2 - 18} y={y - H * 0.16} width={10} height={H * 0.16} fill="#6b3f22" />
      <path d={`M ${cx - w / 2 - 10} ${y - H * 0.16} L ${cx + w / 2 + 10} ${y - H * 0.16} L ${cx + w / 2 + 2} ${y - H * 0.2} L ${cx - w / 2 - 2} ${y - H * 0.2} Z`} fill={col1} />
      {Array.from({ length: 5 }, (_, i) => <path key={i} d={`M ${cx - w / 2 - 10 + (i * (w + 20)) / 5} ${y - H * 0.16} q ${(w + 20) / 10} 14 ${(w + 20) / 5} 0`} fill="#f7f3e8" />)}
      <rect x={cx - w / 2} y={y - H * 0.05} width={w} height={H * 0.05} fill="#8a5a2b" />
      {Array.from({ length: 6 }, (_, i) => <circle key={i} cx={cx - w / 2 + 16 + i * ((w - 32) / 5)} cy={y - H * 0.062} r={11} fill={["#e02b2b", "#f2a23d", "#69a84f", "#e02b2b", "#f2c230", "#c95b8f"][i]} strokeWidth={3.5} />)}
    </g>
  );
  return (<g>
    <Sky c={c} />
    <rect x={0} y={H * 0.4} width={W} height={H * 0.4} fill={dark ? "#8a7a5a" : "#e2c48e"} />
    {[0.0, 0.34, 0.68].map((f, i) => (
      <g key={f} {...O} strokeWidth={5}>
        <rect x={W * f} y={H * (0.34 + (i % 2) * 0.04)} width={W * 0.32} height={H * 0.4} fill={dark ? "#a89070" : ["#f0d9aa", "#e8c98e", "#f4e0b8"][i]} />
        <Arch x={W * f + W * 0.09} y={H * (0.5 + (i % 2) * 0.04)} w={W * 0.14} h={H * 0.24 - (i % 2) * H * 0.04} fill="#4a3526" />
        <rect x={W * f + W * 0.02} y={H * (0.4 + (i % 2) * 0.04)} width={W * 0.06} height={H * 0.07} rx={W * 0.03} fill="#4a3526" />
      </g>
    ))}
    <rect x={0} y={groundY - H * 0.02} width={W} height={H - groundY + H * 0.02} fill={dark ? "#7a6a4a" : "#d9b878"} stroke={OUTLINE} strokeWidth={5} />
    {stall(W * 0.2, H * 0.8, W * 0.3, "#c0392b")}
    {stall(W * 0.8, H * 0.82, W * 0.3, "#2b6fd9")}
    <g {...O} strokeWidth={4.5}>
      {[0.46, 0.55].map((f, i) => <path key={f} d={`M ${W * f - 22} ${H * 0.93} Q ${W * f - 30} ${H * 0.88} ${W * f - 12} ${H * 0.87} L ${W * f + 12} ${H * 0.87} Q ${W * f + 30} ${H * 0.88} ${W * f + 22} ${H * 0.93} Z`} fill={i ? "#c95b43" : "#c9963a"} />)}
    </g>
  </g>);
}

const SCENES = {
  pyramids: ScenePyramids,
  temple: SceneTemple,
  colosseum: SceneColosseum,
  castle: SceneCastle,
  "throne-room": SceneThroneRoom,
  village: SceneVillage,
  battlefield: SceneBattlefield,
  ship: SceneShip,
  "war-room": SceneWarRoom,
  trenches: SceneTrenches,
  library: SceneLibrary,
  market: SceneMarket,
  forest: SceneForest,
  riverbank: SceneRiverbank,
};

/**
 * One environment backdrop. kind: one of the 14 ENVIRONMENTS (unknown
 * kinds fall back to village). mood drives storm dressing: night +
 * tense/dark outdoors where weather fits = rain + lightning.
 */
export function Environment({ kind = "village", timeOfDay = "day", seed = 1, shotIndex = 0, t = 0, width = 720, height = 1280, mood = "tense" }) {
  const sceneKind = SCENES[kind] ? kind : "village";
  const c = {
    W: width, H: height, time: timeOfDay, t, mood, seed,
    groundY: height * 0.8, u: height / 1280,
    rng: rngFrom(hashStr(`${seed}:${shotIndex}:${sceneKind}`)),
    gid: `sky-${sceneKind}-${shotIndex}-${width}x${height}`,
  };
  const storm = timeOfDay === "night" && (mood === "tense" || mood === "dark") && STORMY.has(sceneKind);
  const flash = storm ? lightningOpacity(t, seed + shotIndex) : 0;
  return (
    <g>
      {SCENES[sceneKind](c)}
      {timeOfDay === "sunset" && <rect x={0} y={0} width={width} height={height} fill="#ff7a3d" opacity={0.13} />}
      {timeOfDay === "night" && <rect x={0} y={0} width={width} height={height} fill="#101736" opacity={OUTDOOR.has(sceneKind) ? 0.16 : 0.22} />}
      {storm && <RainOverlay t={t} width={width} height={height} seed={seed + shotIndex} />}
      {flash > 0 && (
        <g>
          <rect x={0} y={0} width={width} height={height} fill="#ffffff" opacity={flash * 0.55} />
          <LightningBolt x={width * 0.78} y={height * 0.04} scale={c.u + 0.5} opacity={Math.min(1, flash * 1.8)} />
        </g>
      )}
    </g>
  );
}
