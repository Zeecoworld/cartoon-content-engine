// ChibiCharacter.jsx — procedural SVG character rig for the flat 2D cartoon
// history series: big round head, simple glossy eyes, rosy cheeks, small
// body, bold dark outlines, flat colours. Historical roles (rulers,
// pharaohs, soldiers, knights, Vikings, legionaries, generals, scholars,
// merchants, peasants, monks, explorers, nobles, commoners) are told apart
// by costume and headwear. No real-person likeness: every character is a
// generic fictional cartoon figure.
//
// Drawn in a local space with feet at (0, 0), head top around y=-360.
// Pure function of (character, t, phase, seed): identity (skin/hair) is
// seeded by story seed + role, so the same role keeps the same face for
// the whole video while different videos cast differently.
import React from "react";
import { OUTLINE, hashStr, rngFrom, pickSeeded, starPoints } from "./theme.js";

export const SKIN_TONES = ["#ffe3c2", "#ffd3a6", "#f2b183", "#c97e4f", "#8d5524", "#6b3f22"];
export const HAIR_COLORS = ["#2b2118", "#4a2f1d", "#7a4a21", "#c98a3d", "#e8c877", "#22262e", "#8a8f98", "#b5522f"];
export const SKIN_GROUPS = {
  light: ["#ffe3c2", "#ffd3a6"], tan: ["#f2b183", "#e6a070"],
  brown: ["#c97e4f", "#a8683c"], dark: ["#8d5524", "#6b3f22"],
};
const CIVILIAN_COLORS = ["#3fa7a0", "#e2725b", "#7a6fd0", "#e8a13d", "#5b8dd9", "#c95b8f", "#69a84f", "#d95f4b"];

export const ROLE_STYLES = {
  ruler: { torso: "#7a2f8f", pants: "#4d1f5e", accent: "#f2c230", hat: "crown" },
  pharaoh: { torso: "#f4efe0", pants: "#e6dcc2", accent: "#2b6fd9", hat: "nemes" },
  soldier: { torso: "#5d6b4a", pants: "#3f4a33", accent: "#c9b458", hat: "helmet" },
  knight: { torso: "#9aa6b5", pants: "#5d6877", accent: "#c0392b", hat: "bascinet" },
  viking: { torso: "#8a4f2b", pants: "#4a3a2a", accent: "#2b8fd9", hat: "viking-helm" },
  legionary: { torso: "#b5342b", pants: "#7a5a3a", accent: "#d9a441", hat: "galea" },
  general: { torso: "#2f4a7a", pants: "#1f3355", accent: "#f2c230", hat: "bicorne" },
  scholar: { torso: "#e8e0cf", pants: "#c9bfa6", accent: "#3d7a5a", hat: "laurel" },
  merchant: { torso: "#2b7a78", pants: "#4a3a2a", accent: "#f2c230", hat: "merchant-cap" },
  peasant: { torso: "#a88b5a", pants: "#6b5a3a", accent: "#c95b43", hat: "straw" },
  monk: { torso: "#6b4a2e", pants: "#6b4a2e", accent: "#d9c9a0", hat: "hood", hoodColor: "#6b4a2e" },
  explorer: { torso: "#c97d3a", pants: "#4a3a2a", accent: "#f2c230", hat: "tricorn" },
  noble: { torso: "#b5385a", pants: "#4a2a4a", accent: "#f2c230", hat: "feather-cap" },
  commoner: { torso: "#3fa7a0", pants: "#5d4a3a", accent: "#ffd23d", hat: null },
};
const CIVILIAN_ROLES = new Set(["commoner"]);

/* ---------------- face ---------------- */

function Eye({ cx, cy, emotion, blink, lookX }) {
  const closed = emotion === "happy" || emotion === "relieved";
  if (closed) {
    return <path d={`M ${cx - 26} ${cy + 6} Q ${cx} ${cy - 26} ${cx + 26} ${cy + 6}`} fill="none" stroke={OUTLINE} strokeWidth={9} strokeLinecap="round" />;
  }
  const half = emotion === "smug" || emotion === "deadpan" || emotion === "suspicious";
  const wide = emotion === "shocked" || emotion === "scared";
  const pupilR = wide ? 8 : 15;
  const irisR = wide ? 13 : 19;
  const lidY = half ? cy - 8 : cy - 34;
  const gaze = lookX + (emotion === "suspicious" ? 9 : emotion === "scared" ? -8 : 0);
  return (
    <g transform={`translate(${cx} ${cy}) scale(1 ${blink.toFixed(3)}) translate(${-cx} ${-cy})`}>
      <ellipse cx={cx} cy={cy} rx={27} ry={35} fill="#ffffff" stroke={OUTLINE} strokeWidth={6} />
      <ellipse cx={cx + gaze} cy={cy + 4} rx={irisR} ry={irisR + 6} fill="#3a2415" />
      <ellipse cx={cx + gaze} cy={cy + 6} rx={pupilR} ry={pupilR + 4} fill="#14100c" />
      {/* single flat highlight */}
      <circle cx={cx + gaze - 7} cy={cy - 6} r={8} fill="#ffffff" />
      {/* upper lash line / heavy lid */}
      <path d={`M ${cx - 28} ${lidY + 16} Q ${cx} ${lidY - 8} ${cx + 28} ${lidY + 16}`} fill="none" stroke={OUTLINE} strokeWidth={half ? 13 : 9} strokeLinecap="round" />
      {half && <path d={`M ${cx - 27} ${cy - 2} L ${cx + 27} ${cy - 2}`} stroke={OUTLINE} strokeWidth={5} strokeLinecap="round" opacity={0.55} />}
    </g>
  );
}

const BROWS = {
  neutral: ["M -72 -312 Q -44 -322 -16 -312", "M 16 -312 Q 44 -322 72 -312"],
  happy: ["M -72 -318 Q -44 -330 -16 -318", "M 16 -318 Q 44 -330 72 -318"],
  shocked: ["M -72 -330 Q -44 -342 -16 -330", "M 16 -330 Q 44 -342 72 -330"],
  sad: ["M -72 -306 Q -44 -326 -16 -318", "M 16 -318 Q 44 -326 72 -306"],
  angry: ["M -74 -326 L -14 -304", "M 74 -326 L 14 -304"],
  smug: ["M -72 -316 Q -44 -324 -16 -314", "M 16 -322 Q 44 -330 72 -320"],
  scared: ["M -72 -328 Q -44 -340 -16 -324", "M 16 -324 Q 44 -340 72 -328"],
  deadpan: ["M -72 -310 L -16 -310", "M 16 -310 L 72 -310"],
  worried: ["M -72 -304 Q -44 -328 -14 -322", "M 14 -322 Q 44 -328 72 -304"],
  determined: ["M -74 -322 L -14 -308", "M 74 -322 L 14 -308"],
  suspicious: ["M -72 -310 Q -44 -318 -16 -310", "M 16 -330 Q 44 -340 72 -328"],
  relieved: ["M -72 -316 Q -44 -328 -16 -316", "M 16 -316 Q 44 -328 72 -316"],
};

function Mouth({ emotion }) {
  const s = { fill: "none", stroke: OUTLINE, strokeWidth: 7, strokeLinecap: "round" };
  switch (emotion) {
    case "happy":
      return (<g><path d="M -26 -214 Q 0 -182 26 -214 Q 0 -198 -26 -214 Z" fill="#7a2e2e" stroke={OUTLINE} strokeWidth={5} strokeLinejoin="round" />
        <path d="M -14 -196 Q 0 -188 14 -196 Q 0 -182 -14 -196 Z" fill="#ff8fa3" /></g>);
    case "shocked": case "scared":
      return <ellipse cx={0} cy={-202} rx={emotion === "shocked" ? 15 : 12} ry={emotion === "shocked" ? 19 : 15} fill="#7a2e2e" stroke={OUTLINE} strokeWidth={5} />;
    case "sad": return <path d="M -20 -192 Q 0 -210 20 -192" {...s} />;
    case "angry":
      return (<g><rect x={-24} y={-212} width={48} height={18} rx={7} fill="#ffffff" stroke={OUTLINE} strokeWidth={5} />
        <path d="M -24 -203 L 24 -203 M -8 -212 L -8 -194 M 8 -212 L 8 -194" stroke={OUTLINE} strokeWidth={3.5} /></g>);
    case "smug": return <path d="M -18 -206 Q 8 -192 28 -208" {...s} />;
    case "deadpan": case "suspicious": return <path d="M -18 -202 L 18 -202" {...s} />;
    case "worried": return <path d="M -24 -202 Q -12 -212 0 -202 Q 12 -212 24 -202" {...s} strokeWidth={6} />;
    case "determined": return <path d="M -20 -200 Q 0 -206 20 -200" {...s} strokeWidth={8} />;
    case "relieved": return <path d="M -22 -212 Q 0 -190 22 -212" {...s} />;
    default: return <path d="M -18 -210 Q 0 -196 18 -210" {...s} />;
  }
}

function Face({ emotion, t, phase, hair, role, lookX = 0 }) {
  const cycle = (t + phase) % 3.7;
  const blink = cycle < 0.14 ? Math.max(0.08, Math.abs(cycle - 0.07) / 0.07) : 1;
  const brows = BROWS[emotion] || BROWS.neutral;
  const cheekOpacity = emotion === "happy" || emotion === "relieved" ? 0.95 : 0.7;
  return (
    <g>
      <ellipse cx={-70} cy={-220} rx={21} ry={13} fill="#ff9db0" opacity={cheekOpacity} />
      <ellipse cx={70} cy={-220} rx={21} ry={13} fill="#ff9db0" opacity={cheekOpacity} />
        <g>
          <Eye cx={-43} cy={-262} emotion={emotion} blink={blink} lookX={lookX} />
          <Eye cx={43} cy={-262} emotion={emotion} blink={blink} lookX={lookX} />
          {brows.map((d, i) => <path key={i} d={d} fill="none" stroke={hair} strokeWidth={9} strokeLinecap="round" />)}
        </g>
      <path d="M -4 -234 Q 3 -228 -3 -222" fill="none" stroke={OUTLINE} strokeWidth={4.5} strokeLinecap="round" opacity={0.7} />
      <Mouth emotion={emotion} />
      {(emotion === "worried" || emotion === "scared") && (
        <path d="M 92 -318 Q 108 -292 92 -280 Q 76 -292 92 -318 Z" fill="#7fd4e8" stroke={OUTLINE} strokeWidth={4} strokeLinejoin="round" />
      )}
      {emotion === "sad" && (
        <path d="M -66 -226 Q -54 -204 -66 -194 Q -78 -204 -66 -226 Z" fill="#7fd4e8" stroke={OUTLINE} strokeWidth={4} strokeLinejoin="round" />
      )}
      {emotion === "relieved" && (
        <g fill="none" stroke="#9fc6d8" strokeWidth={5} strokeLinecap="round" opacity={0.9}>
          <path d="M 34 -196 Q 58 -188 66 -204" /><path d="M 38 -182 Q 56 -176 62 -188" />
        </g>
      )}
    </g>
  );
}

/* ---------------- hair & hats ---------------- */

function HairBack({ style, color }) {
  if (style === 3) { // long hair behind shoulders
    return <path d="M -100 -300 Q -108 -180 -80 -152 L 80 -152 Q 108 -180 100 -300 Q 58 -356 0 -356 Q -58 -356 -100 -300 Z"
      fill={color} stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" />;
  }
  return null;
}

function HairFront({ style, color, hat }) {
  if (hat === "hood" || hat === "nemes") return null;
  if (hat && hat !== "laurel") style = 4; // fringe only under hats
  const cap = "M -103 -256 Q -110 -358 0 -360 Q 110 -358 103 -256 Q 72 -304 32 -294 Q 2 -322 -36 -296 Q -80 -306 -103 -256 Z";
  if (style === 1) { // bun
    return (<g fill={color} stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round">
      <circle cx={0} cy={-366} r={30} /><path d={cap} /></g>);
  }
  if (style === 2) { // spiky
    return <path d="M -103 -262 L -96 -330 L -64 -306 L -48 -356 L -18 -318 L 4 -362 L 26 -320 L 54 -352 L 66 -310 L 96 -332 L 103 -262 Q 66 -300 30 -292 Q 0 -316 -38 -294 Q -78 -302 -103 -262 Z"
      fill={color} stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" />;
  }
  if (style === 4) { // short fringe
    return <path d="M -102 -282 Q -104 -356 0 -358 Q 104 -356 102 -282 Q 60 -316 0 -312 Q -60 -316 -102 -282 Z"
      fill={color} stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" />;
  }
  return <path d={cap} fill={color} stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" />;
}

function Hat({ role, style, hair }) {
  const o = { stroke: OUTLINE, strokeWidth: 6, strokeLinejoin: "round" };
  switch (style.hat) {
    case "crown":
      return (<g {...o}>
        <path d="M -82 -318 L 82 -318 L 88 -356 L 52 -336 L 28 -384 L 0 -344 L -28 -384 L -52 -336 L -88 -356 Z" fill="#f2c230" />
        <rect x={-84} y={-322} width={168} height={22} rx={6} fill="#d9a21a" />
        <circle cx={0} cy={-311} r={8} fill="#e02b2b" strokeWidth={4} />
        <circle cx={-40} cy={-311} r={6} fill="#2b8fd9" strokeWidth={4} />
        <circle cx={40} cy={-311} r={6} fill="#2b8fd9" strokeWidth={4} />
        <circle cx={28} cy={-384} r={7} fill="#e02b2b" strokeWidth={4} /><circle cx={-28} cy={-384} r={7} fill="#e02b2b" strokeWidth={4} />
      </g>);
    case "nemes":
      return (<g {...o}>
        <path d="M -108 -262 L -134 -138 L -80 -134 L -90 -262 Z" fill="#e8b93a" />
        <path d="M 108 -262 L 134 -138 L 80 -134 L 90 -262 Z" fill="#e8b93a" />
        <path d="M -108 -262 Q -114 -368 0 -372 Q 114 -368 108 -262 Q 70 -312 0 -308 Q -70 -312 -108 -262 Z" fill="#e8b93a" />
        <path d="M -92 -336 Q 0 -358 92 -336 M -100 -312 Q 0 -334 100 -312 M -122 -216 L -86 -212 M -126 -180 L -84 -176 M 122 -216 L 86 -212 M 126 -180 L 84 -176" fill="none" stroke="#2b6fd9" strokeWidth={8} strokeLinecap="round" />
        <path d="M 0 -352 Q -10 -334 0 -318 Q 10 -334 0 -352 Z" fill="#2b6fd9" strokeWidth={4.5} />
      </g>);
    case "helmet":
      return (<g {...o}>
        <path d="M -102 -292 Q -98 -372 0 -374 Q 98 -372 102 -292 L 116 -284 L -116 -284 Z" fill="#7b8794" />
        <path d="M -116 -284 L 116 -284 L 112 -270 L -112 -270 Z" fill="#5d6877" />
        <path d="M -62 -340 Q -36 -362 -8 -360" fill="none" stroke="#dfe7ec" strokeWidth={8} strokeLinecap="round" opacity={0.8} />
      </g>);
    case "bascinet":
      return (<g {...o}>
        <path d="M -108 -226 L -108 -300 Q -100 -380 0 -384 Q 100 -380 108 -300 L 108 -226 L 88 -232 L 88 -296 Q 0 -332 -88 -296 L -88 -232 Z" fill="#aab4c0" />
        <path d="M -88 -296 Q 0 -332 88 -296" fill="none" stroke="#7b8794" strokeWidth={7} />
        <path d="M -108 -250 L -88 -246 M -108 -272 L -88 -268 M 108 -250 L 88 -246 M 108 -272 L 88 -268" stroke="#7b8794" strokeWidth={5} />
        <path d="M 0 -384 Q 40 -430 80 -392 Q 46 -404 12 -378 Z" fill="#c0392b" strokeWidth={5} />
        <path d="M -62 -350 Q -34 -374 -6 -372" fill="none" stroke="#f7f9fb" strokeWidth={8} strokeLinecap="round" opacity={0.75} />
      </g>);
    case "viking-helm":
      return (<g>
        <g {...o}>
          <path d="M -98 -296 Q -92 -380 0 -396 Q 92 -380 98 -296 Z" fill="#8a96a3" />
          <rect x={-104} y={-306} width={208} height={20} rx={8} fill="#c9963a" />
          <rect x={-8} y={-290} width={16} height={58} rx={6} fill="#aab4c0" />
          {[-70, -35, 0, 35, 70].map((x) => <circle key={x} cx={x} cy={-296} r={4.5} fill="#6b3f22" strokeWidth={3} />)}
          <path d="M -50 -346 Q -26 -372 -2 -372" fill="none" stroke="#e5ebf1" strokeWidth={7} strokeLinecap="round" opacity={0.75} />
        </g>
        <path d="M -98 -218 Q -108 -148 0 -104 Q 108 -148 98 -218 Q 62 -174 0 -172 Q -62 -174 -98 -218 Z" fill={hair} stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" />
        <path d="M -44 -150 Q -34 -128 -36 -112 M 0 -140 L 0 -112 M 44 -150 Q 34 -128 36 -112" fill="none" stroke={OUTLINE} strokeWidth={4} opacity={0.5} strokeLinecap="round" />
      </g>);
    case "galea":
      return (<g {...o}>
        <path d="M -70 -376 Q 0 -432 70 -376 L 52 -350 Q 0 -388 -52 -350 Z" fill="#b5342b" />
        <path d="M -102 -288 Q -98 -366 0 -368 Q 98 -366 102 -288 L 108 -278 L -108 -278 Z" fill="#c9963a" />
        <path d="M -108 -290 L -86 -290 L -90 -208 L -110 -226 Z" fill="#b8832a" />
        <path d="M 108 -290 L 86 -290 L 90 -208 L 110 -226 Z" fill="#b8832a" />
        <path d="M -60 -336 Q -34 -358 -6 -356" fill="none" stroke="#f6e3a6" strokeWidth={8} strokeLinecap="round" opacity={0.8} />
      </g>);
    case "bicorne":
      return (<g {...o}>
        <path d="M -134 -304 Q -90 -392 -14 -366 Q 0 -360 14 -366 Q 90 -392 134 -304 Q 66 -336 0 -330 Q -66 -336 -134 -304 Z" fill="#232936" />
        <path d="M -128 -308 Q -66 -340 0 -334 Q 66 -340 128 -308" fill="none" stroke="#f2c230" strokeWidth={7} />
        <circle cx={0} cy={-344} r={13} fill="#e02b2b" strokeWidth={4.5} /><circle cx={0} cy={-344} r={6} fill="#ffffff" stroke="none" />
      </g>);
    case "laurel":
      return (<g {...o}>
        {[-1.3, -1.0, -0.7, -0.4, -0.1, 0.2, 0.5, 0.8, 1.1, 1.35].map((a, i) => (
          <ellipse key={i} cx={Math.sin(a) * 108} cy={-262 - Math.cos(a) * 98} rx={20} ry={9}
            transform={`rotate(${(a * 180) / Math.PI + (i % 2 ? 14 : -14)} ${Math.sin(a) * 108} ${-262 - Math.cos(a) * 98})`}
            fill={i % 2 ? "#4f8f3a" : "#69a84f"} strokeWidth={4.5} />
        ))}
      </g>);
    case "merchant-cap":
      return (<g {...o}>
        <path d="M -98 -294 Q -94 -374 0 -378 Q 94 -374 98 -294 Q 0 -322 -98 -294 Z" fill="#1f5f5d" />
        <path d="M -100 -296 Q 0 -324 100 -296 L 98 -280 Q 0 -306 -98 -280 Z" fill="#f2c230" />
        <circle cx={0} cy={-380} r={9} fill="#f2c230" strokeWidth={4.5} />
      </g>);
    case "straw":
      return (<g {...o}>
        <path d="M -72 -314 Q -68 -384 0 -386 Q 68 -384 72 -314 Z" fill="#ebcd8a" />
        <ellipse cx={0} cy={-312} rx={136} ry={24} fill="#e3c27a" />
        <path d="M -70 -326 Q 0 -308 70 -326" fill="none" stroke="#c95b43" strokeWidth={10} />
        <path d="M -100 -314 Q 0 -296 100 -314 M -118 -310 Q 0 -288 118 -310" fill="none" stroke="#c9a85c" strokeWidth={3.5} opacity={0.8} />
      </g>);
    case "tricorn":
      return (<g {...o}>
        <polygon points="-136,-306 -88,-364 -14,-342 0,-352 14,-342 88,-364 136,-306 70,-296 0,-284 -70,-296" fill="#3a2d20" />
        <path d="M -128 -308 L -88 -358 L -14 -338 M 128 -308 L 88 -358 L 14 -338" fill="none" stroke="#f2c230" strokeWidth={6} strokeLinecap="round" />
        <circle cx={0} cy={-330} r={11} fill="#e02b2b" strokeWidth={4.5} />
      </g>);
    case "feather-cap":
      return (<g {...o}>
        <path d="M -98 -298 Q -104 -374 -10 -378 Q 92 -376 104 -318 Q 40 -294 -98 -298 Z" fill="#35203f" />
        <path d="M -98 -298 Q 20 -286 104 -318" fill="none" stroke="#f2c230" strokeWidth={6} />
        <path d="M 60 -360 Q 112 -424 156 -384 Q 114 -396 76 -346 Z" fill="#f7f3e8" strokeWidth={5} />
      </g>);
    case "hood":
      return <path d="M -112 -210 Q -128 -368 0 -376 Q 128 -368 112 -210 Q 96 -238 92 -300 Q 60 -344 0 -344 Q -60 -344 -92 -300 Q -96 -238 -112 -210 Z"
        fill={style.hoodColor || "#232936"} stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" />;
    default: return null;
  }
}

/* ---------------- props ---------------- */

export function PropDraw({ prop, x, y, t = 0, glow = false, scale = 1 }) {
  const o = { stroke: OUTLINE, strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" };
  let body = null;
  switch (prop) {
    case "sword":
      body = (<g {...o} transform="rotate(16)">
        <rect x={-9} y={-150} width={18} height={132} rx={4} fill="#dfe7ec" />
        <path d="M -9 -150 L 0 -176 L 9 -150 Z" fill="#dfe7ec" />
        <path d="M 0 -146 L 0 -34" stroke="#aab4c0" strokeWidth={4} />
        <rect x={-36} y={-24} width={72} height={14} rx={6} fill="#c9963a" />
        <rect x={-8} y={-12} width={16} height={46} rx={6} fill="#6b3f22" />
        <circle cx={0} cy={40} r={10} fill="#c9963a" />
      </g>); break;
    case "shield":
      body = (<g {...o}>
        <circle cx={0} cy={0} r={60} fill="#c0392b" />
        <circle cx={0} cy={0} r={47} fill="none" stroke="#f2c230" strokeWidth={8} />
        <path d="M 0 -47 L 0 47 M -47 0 L 47 0 M -33 -33 L 33 33 M 33 -33 L -33 33" stroke="#f7f3e8" strokeWidth={5} opacity={0.55} />
        <circle cx={0} cy={0} r={15} fill="#c9963a" strokeWidth={5} />
      </g>); break;
    case "scroll":
      body = (<g {...o} transform="rotate(-10)">
        <rect x={-42} y={-50} width={84} height={100} rx={8} fill="#f3e3b8" />
        <ellipse cx={0} cy={-50} rx={46} ry={12} fill="#e2cd96" />
        <ellipse cx={0} cy={50} rx={46} ry={12} fill="#e2cd96" />
        {[-26, -8, 10, 28].map((yy) => <line key={yy} x1={-26} y1={yy} x2={26} y2={yy} stroke="#8a6a45" strokeWidth={5} />)}
        <circle cx={26} cy={34} r={10} fill="#c0392b" strokeWidth={4} />
      </g>); break;
    case "torch": {
      const fl = 1 + Math.sin(t * 14) * 0.1;
      body = (<g {...o}>
        {glow && <circle cx={0} cy={-62} r={96} fill="#ffe98a" opacity={0.28} stroke="none" />}
        <rect x={-9} y={-12} width={18} height={96} rx={5} fill="#6b3f22" />
        <ellipse cx={0} cy={-14} rx={19} ry={12} fill="#3a2a1a" />
        <g transform={`translate(0 -18) scale(${fl.toFixed(3)} ${fl.toFixed(3)})`}>
          <path d="M 0 -4 Q -34 -42 -6 -88 Q 0 -62 16 -72 Q 36 -40 0 -4 Z" fill="#ff9a2b" />
          <path d="M 0 -8 Q -16 -30 -2 -54 Q 14 -34 0 -8 Z" fill="#ffd23d" strokeWidth={3.5} />
        </g>
      </g>); break;
    }
    case "spear":
      body = (<g {...o}>
        <rect x={-6} y={-236} width={12} height={340} rx={4} fill="#8a5a2b" />
        <polygon points="0,-272 -17,-232 17,-232" fill="#dfe7ec" />
        <rect x={-9} y={-232} width={18} height={12} rx={4} fill="#c9963a" strokeWidth={4} />
      </g>); break;
    case "telescope":
      body = (<g {...o} transform="rotate(-26)">
        <rect x={-70} y={-12} width={52} height={24} rx={6} fill="#6b3f22" />
        <rect x={-22} y={-16} width={58} height={32} rx={6} fill="#c9963a" />
        <rect x={32} y={-21} width={46} height={42} rx={8} fill="#8a5a2b" />
        <ellipse cx={80} cy={0} rx={9} ry={21} fill="#cfeef7" strokeWidth={4.5} />
      </g>); break;
    case "map":
      body = (<g {...o}>
        <path d="M -62 -44 L -22 -56 L 20 -44 L 62 -56 L 62 44 L 20 56 L -22 44 L -62 56 Z" fill="#f3e3b8" />
        <path d="M -22 -56 L -22 44 M 20 -44 L 20 56" fill="none" stroke="#d9c48a" strokeWidth={5} />
        <path d="M -46 34 Q -18 -6 6 8 Q 28 20 42 -22" fill="none" stroke="#c0392b" strokeWidth={6} strokeDasharray="9 8" />
        <path d="M 34 -32 L 52 -14 M 52 -32 L 34 -14" stroke="#c0392b" strokeWidth={8} />
        <circle cx={-46} cy={34} r={7} fill="#2b8fd9" strokeWidth={4} />
      </g>); break;
    case "money-bag":
      body = (<g {...o}>
        <path d="M -12 -52 L 12 -52 L 6 -34 Q 52 -12 46 26 Q 40 60 0 60 Q -40 60 -46 26 Q -52 -12 -6 -34 Z" fill="#9c6b3f" />
        <path d="M -14 -36 L 14 -36" stroke="#c0392b" strokeWidth={10} />
        <circle cx={0} cy={26} r={20} fill="#f2c230" strokeWidth={5} />
        <circle cx={0} cy={26} r={11} fill="none" stroke="#c9963a" strokeWidth={4} />
      </g>); break;
    case "goblet":
      body = (<g {...o}>
        <path d="M -27 -44 L 27 -44 Q 27 4 0 14 Q -27 4 -27 -44 Z" fill="#f2c230" />
        <ellipse cx={0} cy={-44} rx={27} ry={7} fill="#8e2f4f" />
        <rect x={-6} y={12} width={12} height={30} fill="#c9963a" />
        <ellipse cx={0} cy={44} rx={25} ry={8} fill="#c9963a" />
        <circle cx={0} cy={-16} r={5} fill="#e02b2b" strokeWidth={3} />
      </g>); break;
    case "quill":
      body = (<g {...o} transform="rotate(20)">
        <path d="M 0 52 L 8 -34" stroke="#6b3f22" strokeWidth={6} />
        <path d="M 8 -34 Q 54 -96 82 -72 Q 66 -30 14 -26 Z" fill="#f7f3e8" />
        <path d="M 10 -32 Q 44 -58 70 -68" fill="none" stroke="#b9b09a" strokeWidth={4} />
      </g>); break;
    case "banner": {
      const w = Math.sin(t * 4) * 7;
      body = (<g {...o}>
        <rect x={-6} y={-256} width={12} height={348} rx={4} fill="#8a5a2b" />
        <circle cx={0} cy={-262} r={11} fill="#c9963a" strokeWidth={4.5} />
        <path d={`M 6 -246 Q 56 ${-232 + w} 104 -248 L 104 -166 Q 56 ${-150 - w} 6 -164 Z`} fill="#c0392b" />
        <polygon points={starPoints(54, -206, 17)} fill="#f2c230" strokeWidth={4} />
      </g>); break;
    }
    case "key":
      body = (<g {...o} transform="rotate(24)">
        <circle cx={-26} cy={0} r={27} fill="none" stroke="#c9963a" strokeWidth={15} />
        <line x1={0} y1={0} x2={66} y2={0} stroke="#c9963a" strokeWidth={15} />
        <path d="M 44 0 L 44 24 M 64 0 L 64 30" stroke="#c9963a" strokeWidth={13} />
      </g>); break;
    default: return null;
  }
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>{body}</g>;
}

const ROLE_DEFAULT_PROP = { ruler: "goblet", noble: "goblet", knight: "sword", soldier: "spear", legionary: "shield", viking: "shield", general: "map", scholar: "scroll", monk: "scroll", merchant: "money-bag", explorer: "telescope" };

/* ---------------- poses ---------------- */

function poseFor(pose, t, phase) {
  const s = Math.sin(t * 2.2 + phase);
  const base = {
    bodyY: 0, lean: 0, headTilt: s * 1.6, headY: 0, legMode: "stand",
    handL: [-88, -104 + s * 4], handR: [88, -104 - s * 4],
    bobAmp: 4, bobFreq: 2.2, lookX: 0,
  };
  switch (pose) {
    case "point": return { ...base, lean: 4, handR: [138, -196], handL: [-80, -96], headTilt: 3 };
    case "hold": return { ...base, handL: [-36, -132], handR: [36, -132], headTilt: 0 };
    case "climb": {
      const a = Math.sin(t * 3.4 + phase);
      return { ...base, bodyY: -16 + a * 8, legMode: "climb", bobAmp: 2,
        handL: [-86, -330 + a * 34], handR: [86, -330 - a * 34], headTilt: -4, lookX: 0 };
    }
    case "sit": return { ...base, bodyY: 58, legMode: "sit", handL: [-70, -112], handR: [70, -112], bobAmp: 2 };
    case "run": {
      const a = Math.sin(t * 9 + phase);
      return { ...base, lean: 9, legMode: "run", bobAmp: 9, bobFreq: 9,
        handL: [-86, -150 + a * 42], handR: [86, -150 - a * 42], headTilt: 2 };
    }
    case "recoil": return { ...base, lean: -11, bodyY: 6, handL: [-116, -238], handR: [116, -238], headTilt: -6, bobAmp: 2 };
    case "wave": return { ...base, handR: [114 + Math.sin(t * 7 + phase) * 20, -322], handL: [-84, -100], headTilt: 5 };
    case "write": {
      const a = Math.sin(t * 6 + phase);
      return { ...base, bodyY: 34, legMode: "sit", lean: 5, headY: 8, headTilt: 3, bobAmp: 1.5,
        handL: [-46, -100], handR: [50 + a * 8, -106 + a * 4] };
    }
    case "look": return { ...base, handR: [90, -324], handL: [-84, -98], headTilt: -5, lookX: 7 };
    case "search": {
      const sweep = Math.sin(t * 1.9 + phase);
      return { ...base, bodyY: 40, lean: 15, headY: 16, headTilt: sweep * 9, legMode: "crouch", bobAmp: 2.5,
        handR: [104 + sweep * 36, -64], handL: [-78, -70], lookX: sweep * 8 };
    }
    case "cheer": {
      const a = Math.abs(Math.sin(t * 5 + phase));
      return { ...base, bodyY: -a * 14, bobAmp: 2, handL: [-112 - a * 6, -330], handR: [112 + a * 6, -330], headTilt: Math.sin(t * 5 + phase) * 4 };
    }
    default: return base; // stand
  }
}

function Legs({ mode, pants, t, phase, bodyY }) {
  const shoe = "#2b2f3a";
  const leg = (x1, y1, x2, y2, key) => (
    <g key={key}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={pants} strokeWidth={36} strokeLinecap="round" />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={OUTLINE} strokeWidth={36} strokeLinecap="round" opacity={0} />
      <ellipse cx={x2 + 6} cy={y2 + 4} rx={27} ry={14} fill={shoe} stroke={OUTLINE} strokeWidth={5} />
    </g>
  );
  const hipY = -86 + bodyY;
  if (mode === "sit") {
    return (<g>
      <rect x={-88} y={-168} width={176} height={132} rx={20} fill="#a5764a" stroke={OUTLINE} strokeWidth={5} />
      <rect x={-80} y={-42} width={160} height={22} rx={10} fill="#8a6a45" stroke={OUTLINE} strokeWidth={5} />
      <path d="M -64 -20 L -64 0 M 64 -20 L 64 0" stroke="#6e5136" strokeWidth={13} strokeLinecap="round" />
      <path d={`M -32 ${hipY} L -58 -34 L -54 -12`} fill="none" stroke={pants} strokeWidth={34} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M 32 ${hipY} L 58 -34 L 54 -12`} fill="none" stroke={pants} strokeWidth={34} strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx={-46} cy={-6} rx={27} ry={14} fill={shoe} stroke={OUTLINE} strokeWidth={5} />
      <ellipse cx={62} cy={-6} rx={27} ry={14} fill={shoe} stroke={OUTLINE} strokeWidth={5} />
    </g>);
  }
  if (mode === "run") {
    const a = Math.sin(t * 9 + phase);
    return <g>{leg(-26, hipY, -26 + a * 58, -16 - Math.max(0, a) * 26, "l")}{leg(26, hipY, 26 - a * 58, -16 - Math.max(0, -a) * 26, "r")}</g>;
  }
  if (mode === "climb") {
    const a = Math.sin(t * 3.4 + phase);
    return <g>{leg(-28, hipY, -58, -30 + a * 18, "l")}{leg(28, hipY, 58, -30 - a * 18, "r")}</g>;
  }
  if (mode === "crouch") {
    return <g>{leg(-30, hipY, -64, -14, "l")}{leg(30, hipY, 64, -14, "r")}</g>;
  }
  return <g>{leg(-28, hipY, -34, -14, "l")}{leg(28, hipY, 34, -14, "r")}</g>;
}

function Arm({ side, hand, torso, skin, glove, bodyY }) {
  const shoulder = [side * 54, -168 + bodyY];
  const elbow = [(shoulder[0] + hand[0]) / 2 + side * 16, (shoulder[1] + hand[1]) / 2 + 20];
  return (
    <g fill="none" strokeLinecap="round">
      <path d={`M ${shoulder[0]} ${shoulder[1]} Q ${elbow[0]} ${elbow[1]} ${hand[0]} ${hand[1]}`}
        stroke={OUTLINE} strokeWidth={40} />
      <path d={`M ${shoulder[0]} ${shoulder[1]} Q ${elbow[0]} ${elbow[1]} ${hand[0]} ${hand[1]}`}
        stroke={torso} strokeWidth={30} />
      <circle cx={hand[0]} cy={hand[1]} r={19} fill={glove ? "#5bb8d9" : skin} stroke={OUTLINE} strokeWidth={5.5} />
    </g>
  );
}

function TorsoDetails({ role, style }) {
  const o = { stroke: OUTLINE, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" };
  switch (role) {
    case "ruler": return (<g {...o}>
      <path d="M -56 -190 Q 0 -160 56 -190 L 50 -160 Q 0 -134 -50 -160 Z" fill="#f7f3e8" />
      {[-34, -12, 12, 34].map((x, i) => <circle key={x} cx={x} cy={-160 + (i % 2) * 6} r={4} fill="#232936" stroke="none" />)}
      <path d="M -52 -104 L 52 -104 L 52 -84 L -52 -84 Z" fill="#f2c230" />
      <circle cx={0} cy={-94} r={9} fill="#e02b2b" strokeWidth={4} /></g>);
    case "pharaoh": return (<g {...o}>
      <path d="M -52 -190 Q 0 -112 52 -190 Q 0 -166 -52 -190 Z" fill="#e8b93a" />
      <path d="M -40 -184 Q 0 -134 40 -184 M -28 -178 Q 0 -146 28 -178" fill="none" stroke="#2b6fd9" strokeWidth={6} />
      <path d="M -50 -96 L 50 -96 L 50 -78 L -50 -78 Z" fill="#e8b93a" /></g>);
    case "soldier": return (<g {...o}>
      <path d="M -50 -190 L 30 -80 M 50 -190 L -30 -80" fill="none" stroke="#6b4a2e" strokeWidth={9} />
      <rect x={-52} y={-100} width={104} height={18} rx={4} fill="#4a3a2a" />
      <rect x={-12} y={-100} width={24} height={18} rx={3} fill="#c9b458" strokeWidth={4} />
      <rect x={20} y={-150} width={26} height={30} rx={5} fill="#4a5a3c" strokeWidth={4.5} /></g>);
    case "knight": return (<g {...o}>
      <path d="M -50 -188 L 50 -188 L 46 -92 L -46 -92 Z" fill="#f2efe6" />
      <path d="M 0 -188 L 0 -92" stroke="#c0392b" strokeWidth={14} />
      <circle cx={0} cy={-140} r={14} fill="#f2c230" strokeWidth={4.5} />
      <path d="M -50 -104 L 50 -104" stroke="#5d4630" strokeWidth={9} />
      <path d="M -54 -176 Q -40 -166 -54 -156 M 54 -176 Q 40 -166 54 -156" fill="none" stroke="#7b8794" strokeWidth={5} /></g>);
    case "viking": return (<g {...o}>
      <path d="M -58 -190 Q 0 -150 58 -190 L 52 -150 Q 0 -124 -52 -150 Z" fill="#6b5a3a" />
      <path d="M -50 -176 L -42 -156 M -30 -168 L -22 -146 M -8 -164 L 0 -142 M 14 -166 L 22 -144 M 34 -172 L 42 -152" stroke="#4a3a2a" strokeWidth={5} />
      <rect x={-52} y={-104} width={104} height={20} rx={4} fill="#3a2a1a" />
      <circle cx={0} cy={-94} r={8} fill="#c9963a" strokeWidth={4} />
      {[-34, -18, 18, 34].map((x) => <circle key={x} cx={x} cy={-94} r={3} fill="#c9963a" stroke="none" />)}</g>);
    case "legionary": return (<g {...o}>
      {[-176, -152, -128, -106].map((y, i) => <path key={y} d={`M ${-54 + i * 2} ${y} Q 0 ${y + 14} ${54 - i * 2} ${y} L ${52 - i * 2} ${y + 18} Q 0 ${y + 32} ${-52 + i * 2} ${y + 18} Z`} fill="#b8c2cc" strokeWidth={4.5} />)}
      <rect x={-52} y={-86} width={104} height={14} rx={4} fill="#6b3f22" />
      {[-30, -10, 10, 30].map((x) => <path key={x} d={`M ${x} -74 L ${x} -52`} stroke="#6b3f22" strokeWidth={7} />)}</g>);
    case "general": return (<g {...o}>
      <path d="M -52 -190 L -40 -92 L 40 -92 L 52 -190 L 22 -186 L 0 -140 L -22 -186 Z" fill="#f7f3e8" />
      {[-132, -112, -92].map((y) => <circle key={y} cx={-20} cy={y} r={5} fill="#f2c230" strokeWidth={3.5} />)}
      {[-132, -112, -92].map((y) => <circle key={`r${y}`} cx={20} cy={y} r={5} fill="#f2c230" strokeWidth={3.5} />)}
      <path d="M -52 -188 L -34 -150 M 52 -188 L 34 -150" stroke="#f2c230" strokeWidth={11} />
      <path d="M -56 -110 L 56 -146" stroke="#c0392b" strokeWidth={10} opacity={0.9} /></g>);
    case "scholar": return (<g {...o}>
      <path d="M -52 -186 Q 0 -168 40 -112 L 52 -84 L -52 -84 Z" fill="#d6ccb4" />
      <path d="M -30 -182 Q 6 -150 34 -90" fill="none" stroke="#b9ad90" strokeWidth={6} />
      <circle cx={-34} cy={-170} r={10} fill="#f2c230" strokeWidth={4} />
      <path d="M -52 -96 L 52 -96" stroke="#3d7a5a" strokeWidth={9} /></g>);
    case "merchant": return (<g {...o}>
      <path d="M -52 -188 L -34 -90 L 34 -90 L 52 -188 L 24 -184 L 0 -126 L -24 -184 Z" fill="#c9963a" />
      {[-146, -122, -98].map((y) => <circle key={y} cx={0} cy={y} r={5} fill="#f2c230" strokeWidth={3.5} />)}
      <path d="M -52 -104 L 52 -104" stroke="#8e2f4f" strokeWidth={11} />
      <path d="M 28 -100 Q 52 -82 38 -66 Q 20 -62 18 -84 Z" fill="#9c6b3f" strokeWidth={4.5} /></g>);
    case "peasant": return (<g {...o}>
      <rect x={-34} y={-168} width={26} height={24} rx={4} fill="#c9b080" strokeWidth={4} strokeDasharray="6 4" />
      <rect x={14} y={-126} width={24} height={22} rx={4} fill="#8a6a45" strokeWidth={4} strokeDasharray="6 4" />
      <path d="M -52 -100 Q 0 -90 52 -100" fill="none" stroke="#e8d9a8" strokeWidth={11} />
      <path d="M 14 -98 L 20 -66 M 26 -98 L 36 -70" stroke="#e8d9a8" strokeWidth={6} /></g>);
    case "monk": return (<g {...o}>
      <path d="M -30 -188 L 0 -130 L 30 -188" fill="#e8dcc0" />
      <path d="M -52 -102 Q 0 -92 52 -102" fill="none" stroke="#e8dcc0" strokeWidth={9} />
      <path d="M 20 -98 L 26 -64 M 32 -98 L 42 -68" stroke="#e8dcc0" strokeWidth={6} />
      <circle cx={0} cy={-124} r={9} fill="#c9963a" strokeWidth={4} /></g>);
    case "explorer": return (<g {...o}>
      <path d="M -48 -190 L 48 -190 L 44 -92 L -44 -92 Z" fill="#a8602a" />
      <path d="M -46 -180 L 38 -96 M 46 -180 L -38 -96" fill="none" stroke="#4a3a2a" strokeWidth={8} />
      {[-150, -126, -102].map((y) => <circle key={y} cx={0} cy={y} r={5} fill="#f2c230" strokeWidth={3.5} />)}
      <circle cx={30} cy={-118} r={13} fill="#f2c230" strokeWidth={4.5} /><path d="M 30 -127 L 30 -109 M 21 -118 L 39 -118" stroke="#232936" strokeWidth={3} /></g>);
    case "noble": return (<g {...o}>
      <path d="M -56 -188 Q 0 -168 56 -188 L 56 -168 Q 0 -146 -56 -168 Z" fill="#f7f3e8" />
      {[-40, -20, 0, 20, 40].map((x) => <circle key={x} cx={x} cy={-170 + (Math.abs(x) > 30 ? 6 : 0)} r={9} fill="#f7f3e8" strokeWidth={3.5} />)}
      <path d="M 0 -148 L 0 -84" stroke="#f2c230" strokeWidth={7} />
      <path d="M -34 -130 Q -18 -116 0 -130 Q 18 -116 34 -130 M -34 -104 Q -18 -90 0 -104 Q 18 -90 34 -104" fill="none" stroke="#f2c230" strokeWidth={4.5} /></g>);
    default: return (<g {...o}>
      <path d="M -52 -100 L 52 -100" stroke="#ffffff" strokeWidth={10} opacity={0.8} />
      <circle cx={26} cy={-136} r={9} fill="#ffd23d" strokeWidth={4} /></g>);
  }
}

/* ---------------- main character ---------------- */

/**
 * character: { role, emotion, pose, flip, prop } (validated by spec.mjs).
 * t: seconds into the shot; phase: per-character animation offset;
 * seed: story seed (casting); night: torch glow etc.
 */
export function ChibiCharacter({ character = {}, t = 0, phase = 0, seed = 1, night = false }) {
  const role = ROLE_STYLES[character.role] ? character.role : "commoner";
  const style = ROLE_STYLES[role];
  const emotion = character.emotion || "neutral";
  const pose = character.pose || "stand";
  const rng = rngFrom(hashStr(`${seed}:${role}`));
  const skinPick = pickSeeded(rng, SKIN_TONES);
  const skin = SKIN_GROUPS[character.skin] ? pickSeeded(rng, SKIN_GROUPS[character.skin]) : skinPick;
  const hair = role === "scholar" ? "#8a8f98" : pickSeeded(rng, HAIR_COLORS);
  const hairStyle = Math.floor(rng() * 5);
  const torso = CIVILIAN_ROLES.has(role) ? pickSeeded(rng, CIVILIAN_COLORS) : style.torso;
  const p = poseFor(pose, t, phase);
  const bob = Math.sin(t * p.bobFreq + phase) * p.bobAmp;
  const prop = character.prop || ROLE_DEFAULT_PROP[role] || (pose === "search" ? "torch" : pose === "write" ? "quill" : null);
  const propAtHold = pose === "hold" || prop === "map" || prop === "scroll";
  const propPos = propAtHold ? [0, (prop === "money-bag" ? -134 : -120) + p.bodyY] : [p.handR[0] + 14, p.handR[1] + (prop === "money-bag" ? 34 : -6)];
  const glove = false;

  return (
    <g transform={`${character.flip ? "scale(-1 1) " : ""}translate(0 ${bob.toFixed(1)})`}>
      {pose === "run" && (
        <g stroke="#ffffff" strokeWidth={8} strokeLinecap="round" opacity={0.65}>
          <path d="M -128 -210 L -84 -210" /><path d="M -140 -160 L -88 -160" /><path d="M -124 -112 L -84 -112" />
        </g>
      )}
      {pose === "climb" && (
        <path d="M 0 -520 L 0 -120" stroke="#8a6a45" strokeWidth={11} strokeLinecap="round" strokeDasharray="16 10" />
      )}
      <HairBack style={hairStyle} color={hair} />
      {style.hat === "hood" && <Hat role={role} style={style} hair={hair} />}
      <Legs mode={p.legMode} pants={style.pants} t={t} phase={phase} bodyY={p.bodyY} />
      <g transform={`rotate(${p.lean} 0 ${-86 + p.bodyY})`}>
        <Arm side={-1} hand={[p.handL[0], p.handL[1] + p.bodyY]} torso={torso} skin={skin} glove={glove} bodyY={p.bodyY} />
        {/* torso */}
        <path d={`M -58 ${-188 + p.bodyY} Q 0 ${-202 + p.bodyY} 58 ${-188 + p.bodyY} L 50 ${-76 + p.bodyY} Q 0 ${-64 + p.bodyY} -50 ${-76 + p.bodyY} Z`}
          fill={torso} stroke={OUTLINE} strokeWidth={6.5} strokeLinejoin="round" />
        <g transform={`translate(0 ${p.bodyY})`}>
          <TorsoDetails role={role} style={style} />
        </g>
        {/* head */}
        <g transform={`translate(0 ${p.bodyY + p.headY}) rotate(${p.headTilt} 0 -262)`}>
          <circle cx={-102} cy={-250} r={20} fill={skin} stroke={OUTLINE} strokeWidth={6} />
          <circle cx={102} cy={-250} r={20} fill={skin} stroke={OUTLINE} strokeWidth={6} />
          <ellipse cx={0} cy={-262} rx={104} ry={94} fill={skin} stroke={OUTLINE} strokeWidth={6.5} />
          <Face emotion={emotion} t={t} phase={phase} hair={hair} role={role} lookX={p.lookX} />
          <HairFront style={hairStyle} color={hair} hat={style.hat} />
          {style.hat !== "hood" && <Hat role={role} style={style} hair={hair} />}
          {style.hat === "hood" && (
            <path d="M -104 -258 Q -110 -364 0 -366 Q 110 -364 104 -258 Q 86 -324 0 -328 Q -86 -324 -104 -258 Z"
              fill={style.hoodColor || "#232936"} stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" />
          )}
        </g>
        <Arm side={1} hand={[p.handR[0], p.handR[1] + p.bodyY]} torso={torso} skin={skin} glove={glove} bodyY={p.bodyY} />
        {pose === "write" && (
          <g stroke={OUTLINE} strokeWidth={5.5} strokeLinejoin="round">
            <rect x={-92} y={-92 + p.bodyY} width={184} height={30} rx={8} fill="#8a5a2b" />
            <rect x={-44} y={-102 + p.bodyY} width={88} height={14} rx={3} fill="#f3e3b8" strokeWidth={4} />
          </g>
        )}
        {prop && (
          <PropDraw prop={prop} x={propPos[0]} y={propPos[1]} t={t} glow={night || pose === "search"} scale={propAtHold ? 1.05 : 1} />
        )}
        {pose === "search" && (
          <g fill="#ffd23d" stroke={OUTLINE} strokeWidth={3.5}>
            <polygon points={starPoints(150 + Math.sin(t * 1.9 + phase) * 36, -18, 15, 6)} />
            <circle cx={96} cy={-8} r={6} /><circle cx={196} cy={-10} r={5} />
          </g>
        )}
      </g>
    </g>
  );
}
