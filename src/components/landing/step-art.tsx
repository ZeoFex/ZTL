import { cn } from "@/lib/utils";

/**
 * Illustrations for the homepage. Each one shows what its words describe:
 * finding a tutor, booking a time and a live class. Plain SVG, so they load
 * instantly, follow the light or dark theme and need no 3D library.
 */

const C = {
  card: "hsl(var(--card))",
  bg: "hsl(var(--background))",
  muted: "hsl(var(--muted))",
  border: "hsl(var(--border))",
  text: "hsl(var(--foreground))",
  soft: "hsl(var(--muted-foreground))",
  blue: "#0071E3",
  sky: "#38bdf8",
  navy: "#0A1628",
  gold: "#f5b301",
  green: "#16a34a",
  red: "#ef4444",
};

const KEYFRAMES = `
@keyframes ztl-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
@keyframes ztl-wave { 0%,100% { transform: rotate(0deg) } 50% { transform: rotate(-16deg) } }
@keyframes ztl-pop { 0%,100% { transform: scale(1) } 50% { transform: scale(1.06) } }
@keyframes ztl-draw { 0% { stroke-dashoffset: 400 } 60%,100% { stroke-dashoffset: 0 } }
@keyframes ztl-blink { 0%,100% { opacity: 1 } 50% { opacity: .35 } }
@media (prefers-reduced-motion: reduce) { .ztl-anim * , .ztl-anim { animation: none !important } }
`;

function Frame({ label, className, children, viewBox = "0 0 400 250" }: {
  label: string;
  className?: string;
  children: React.ReactNode;
  viewBox?: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        "ztl-anim relative overflow-hidden rounded-[28px] ring-1 ring-border",
        "bg-[radial-gradient(circle_at_30%_20%,rgba(0,113,227,0.16),transparent_60%),radial-gradient(circle_at_80%_90%,rgba(56,189,248,0.14),transparent_55%)] bg-muted",
        className
      )}
    >
      <style>{KEYFRAMES}</style>
      <svg viewBox={viewBox} className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid meet">
        {children}
      </svg>
    </div>
  );
}

/** A friendly head-and-shoulders figure. */
function Person({ x, y, r, skin, hair, shirt, bg, hairStyle = "short" }: {
  x: number;
  y: number;
  r: number;
  skin: string;
  hair: string;
  shirt: string;
  bg?: string;
  hairStyle?: "short" | "puff" | "long" | "bald";
}) {
  const head = r * 0.36;
  return (
    <g>
      <clipPath id={`p-${x}-${y}`}>
        <circle cx={x} cy={y} r={r} />
      </clipPath>
      {bg ? <circle cx={x} cy={y} r={r} fill={bg} /> : null}
      <g clipPath={`url(#p-${x}-${y})`}>
        <ellipse cx={x} cy={y + r * 0.95} rx={r * 0.72} ry={r * 0.55} fill={shirt} />
        {hairStyle === "long" ? (
          <ellipse cx={x} cy={y - r * 0.02} rx={head * 1.25} ry={head * 1.5} fill={hair} />
        ) : null}
        <rect x={x - head * 0.32} y={y + head * 0.6} width={head * 0.64} height={head * 0.7} fill={skin} />
        <circle cx={x} cy={y - r * 0.08} r={head} fill={skin} />
        {hairStyle === "short" ? (
          <path
            d={`M ${x - head} ${y - r * 0.1} a ${head} ${head} 0 0 1 ${head * 2} 0 q -${head} -${head * 0.55} -${head * 2} 0 z`}
            fill={hair}
          />
        ) : null}
        {hairStyle === "puff" ? <circle cx={x} cy={y - r * 0.08 - head * 0.75} r={head * 0.85} fill={hair} /> : null}
        {hairStyle === "long" ? (
          <path
            d={`M ${x - head} ${y - r * 0.1} a ${head} ${head} 0 0 1 ${head * 2} 0 q -${head} -${head * 0.4} -${head * 2} 0 z`}
            fill={hair}
          />
        ) : null}
        <circle cx={x - head * 0.35} cy={y - r * 0.08} r={head * 0.09} fill="#1f2937" />
        <circle cx={x + head * 0.35} cy={y - r * 0.08} r={head * 0.09} fill="#1f2937" />
        <path
          d={`M ${x - head * 0.32} ${y + head * 0.2} q ${head * 0.32} ${head * 0.28} ${head * 0.64} 0`}
          stroke="#1f2937"
          strokeWidth={Math.max(1, head * 0.08)}
          fill="none"
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}

function Stars({ x, y, size = 8 }: { x: number; y: number; size?: number }) {
  return (
    <g fill={C.gold}>
      {[0, 1, 2, 3, 4].map((i) => (
        <path
          key={i}
          transform={`translate(${x + i * size * 1.25} ${y}) scale(${size / 24})`}
          d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.6z"
        />
      ))}
    </g>
  );
}

function Check({ x, y, r, color = C.green }: { x: number; y: number; r: number; color?: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={color} />
      <path
        d={`M ${x - r * 0.45} ${y} l ${r * 0.3} ${r * 0.32} l ${r * 0.6} -${r * 0.62}`}
        stroke="#fff"
        strokeWidth={r * 0.28}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

function TutorCard({ x, y, name, subject, skin, hair, shirt, hairStyle, highlight }: {
  x: number;
  y: number;
  name: string;
  subject: string;
  skin: string;
  hair: string;
  shirt: string;
  hairStyle?: "short" | "puff" | "long" | "bald";
  highlight?: boolean;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={150}
        height={128}
        rx={16}
        fill={C.card}
        stroke={highlight ? C.blue : C.border}
        strokeWidth={highlight ? 2.5 : 1.2}
      />
      <Person x={x + 36} y={y + 38} r={22} skin={skin} hair={hair} shirt={shirt} bg="#dbeafe" hairStyle={hairStyle} />
      <Check x={x + 52} y={y + 54} r={7} color={C.blue} />
      <text x={x + 66} y={y + 34} fontSize={12} fontWeight={700} fill={C.text}>
        {name}
      </text>
      <Stars x={x + 66} y={y + 42} size={8} />
      <rect x={x + 14} y={y + 72} width={62} height={20} rx={10} fill="rgba(0,113,227,0.14)" />
      <text x={x + 45} y={y + 86} fontSize={10.5} fontWeight={600} fill={C.blue} textAnchor="middle">
        {subject}
      </text>
      <rect x={x + 14} y={y + 100} width={122} height={7} rx={3.5} fill={C.muted} />
      <rect x={x + 14} y={y + 112} width={84} height={7} rx={3.5} fill={C.muted} />
    </g>
  );
}

export function FindTutorArt({ label, className }: { label: string; className?: string }) {
  return (
    <Frame label={label} className={className}>
      {/* search box */}
      <rect x={60} y={20} width={280} height={36} rx={18} fill={C.card} stroke={C.border} />
      <circle cx={84} cy={37} r={7} stroke={C.soft} strokeWidth={2.4} fill="none" />
      <path d="M89 42 l6 6" stroke={C.soft} strokeWidth={2.4} strokeLinecap="round" />
      <text x={104} y={42} fontSize={13} fill={C.text}>
        Maths tutor near me
      </text>
      <rect x={288} y={26} width={46} height={24} rx={12} fill={C.blue} />
      <text x={311} y={42} fontSize={11} fontWeight={700} fill="#fff" textAnchor="middle">
        Find
      </text>
      <TutorCard x={40} y={84} name="Ama" subject="Maths" skin="#8d5524" hair="#1f1a17" shirt="#0071E3" hairStyle="puff" highlight />
      <TutorCard x={210} y={84} name="Kofi" subject="Physics" skin="#6b3e26" hair="#111" shirt="#16a34a" />
      {/* magnifying glass */}
      <g style={{ animation: "ztl-bob 3.2s ease-in-out infinite", transformBox: "fill-box" }}>
        <circle cx={160} cy={178} r={26} fill="rgba(255,255,255,0.18)" stroke={C.navy} strokeWidth={6} />
        <circle cx={160} cy={178} r={26} fill="none" stroke={C.sky} strokeWidth={2.5} />
        <path d="M179 197 l20 20" stroke={C.navy} strokeWidth={10} strokeLinecap="round" />
      </g>
    </Frame>
  );
}

export function BookTimeArt({ label, className }: { label: string; className?: string }) {
  const days = Array.from({ length: 21 }, (_, i) => i);
  return (
    <Frame label={label} className={className}>
      {/* calendar */}
      <rect x={34} y={26} width={196} height={198} rx={18} fill={C.card} stroke={C.border} />
      <path d="M34 44 a18 18 0 0 1 18 -18 h160 a18 18 0 0 1 18 18 v22 h-196 z" fill={C.blue} />
      <rect x={70} y={16} width={8} height={22} rx={4} fill={C.navy} />
      <rect x={186} y={16} width={8} height={22} rx={4} fill={C.navy} />
      <text x={132} y={58} fontSize={13} fontWeight={700} fill="#fff" textAnchor="middle">
        December
      </text>
      {days.map((day) => {
        const col = day % 7;
        const row = Math.floor(day / 7);
        const x = 48 + col * 25;
        const y = 82 + row * 42;
        const picked = day === 10;
        return (
          <g key={day}>
            <rect
              x={x}
              y={y}
              width={20}
              height={30}
              rx={6}
              fill={picked ? C.blue : C.muted}
              style={picked ? { animation: "ztl-pop 2.4s ease-in-out infinite", transformBox: "fill-box", transformOrigin: "center" } : undefined}
            />
            <text x={x + 10} y={y + 19} fontSize={9} fill={picked ? "#fff" : C.soft} textAnchor="middle" fontWeight={picked ? 700 : 500}>
              {day + 1}
            </text>
          </g>
        );
      })}
      {/* time slots */}
      {[
        { t: "3:00 PM", y: 40, state: "taken" },
        { t: "4:00 PM", y: 84, state: "picked" },
        { t: "5:00 PM", y: 128, state: "open" },
      ].map((slot) => (
        <g key={slot.t}>
          <rect
            x={250}
            y={slot.y}
            width={120}
            height={34}
            rx={17}
            fill={slot.state === "picked" ? C.blue : C.card}
            stroke={slot.state === "picked" ? C.blue : C.border}
            opacity={slot.state === "taken" ? 0.55 : 1}
          />
          <text
            x={310}
            y={slot.y + 22}
            fontSize={12}
            fontWeight={700}
            fill={slot.state === "picked" ? "#fff" : C.text}
            textAnchor="middle"
            textDecoration={slot.state === "taken" ? "line-through" : undefined}
          >
            {slot.t}
          </text>
        </g>
      ))}
      {/* booked badge */}
      <g style={{ animation: "ztl-bob 3s ease-in-out infinite" }}>
        <rect x={252} y={180} width={118} height={38} rx={19} fill={C.green} />
        <Check x={274} y={199} r={10} color="#15803d" />
        <text x={322} y={204} fontSize={13} fontWeight={700} fill="#fff" textAnchor="middle">
          Booked
        </text>
      </g>
      {/* clock */}
      <g transform="translate(214 196)">
        <circle r={22} fill={C.card} stroke={C.navy} strokeWidth={4} />
        <path d="M0 -12 V0 L9 6" stroke={C.blue} strokeWidth={3.5} strokeLinecap="round" fill="none" />
      </g>
    </Frame>
  );
}

function ClassWindow({ compact }: { compact?: boolean }) {
  return (
    <g>
      {/* window */}
      <rect x={20} y={16} width={360} height={218} rx={16} fill={C.card} stroke={C.border} />
      <circle cx={38} cy={32} r={4} fill={C.red} />
      <circle cx={52} cy={32} r={4} fill={C.gold} />
      <circle cx={66} cy={32} r={4} fill={C.green} />
      <g style={{ animation: "ztl-blink 1.6s ease-in-out infinite" }}>
        <rect x={318} y={24} width={50} height={17} rx={8.5} fill={C.red} />
        <text x={343} y={36} fontSize={9.5} fontWeight={800} fill="#fff" textAnchor="middle">
          ● LIVE
        </text>
      </g>
      {/* tutor video */}
      <rect x={32} y={50} width={118} height={100} rx={12} fill="#1e293b" />
      <Person x={91} y={98} r={44} skin="#7a4a2a" hair="#111" shirt="#0071E3" hairStyle="short" />
      <rect x={38} y={134} width={44} height={12} rx={6} fill="rgba(0,0,0,0.55)" />
      <text x={60} y={143} fontSize={8} fill="#fff" textAnchor="middle">
        Tutor
      </text>
      {/* whiteboard */}
      <rect x={160} y={50} width={208} height={128} rx={12} fill="#ffffff" stroke={C.border} />
      <text x={174} y={78} fontSize={18} fontFamily="'Comic Sans MS', 'Segoe Print', cursive" fill="#1d4ed8">
        x² + 3x = 10
      </text>
      <path
        d="M180 160 L 230 100 L 280 160 Z"
        fill="none"
        stroke="#dc2626"
        strokeWidth={3}
        strokeLinejoin="round"
        strokeDasharray="400"
        style={{ animation: "ztl-draw 5s ease-in-out infinite" }}
      />
      <path
        d="M290 165 Q 320 80 350 165"
        fill="none"
        stroke="#16a34a"
        strokeWidth={3}
        strokeLinecap="round"
        strokeDasharray="400"
        style={{ animation: "ztl-draw 5s ease-in-out 1s infinite" }}
      />
      <text x={332} y={104} fontSize={18}>
        ⭐
      </text>
      {/* students */}
      {[
        { x: 54, skin: "#a0673f", hair: "#1a1a1a", shirt: "#f97316", style: "puff" as const, hand: true },
        { x: 122, skin: "#5a3420", hair: "#0f0f0f", shirt: "#a855f7", style: "short" as const },
        { x: 190, skin: "#c68642", hair: "#3b2416", shirt: "#16a34a", style: "long" as const },
        { x: 258, skin: "#8d5524", hair: "#111", shirt: "#ec4899", style: "short" as const },
      ].slice(0, compact ? 3 : 4).map((s) => (
        <g key={s.x}>
          <rect x={s.x - 26} y={186} width={56} height={40} rx={9} fill="#334155" />
          <Person x={s.x + 2} y={208} r={17} skin={s.skin} hair={s.hair} shirt={s.shirt} hairStyle={s.style} />
          {s.hand ? (
            <text
              x={s.x + 16}
              y={202}
              fontSize={15}
              style={{ animation: "ztl-wave 1.2s ease-in-out infinite", transformBox: "fill-box", transformOrigin: "bottom" }}
            >
              ✋
            </text>
          ) : null}
        </g>
      ))}
      {/* chat bubble */}
      <g style={{ animation: "ztl-bob 3.4s ease-in-out infinite" }}>
        <rect x={compact ? 236 : 300} y={186} width={compact ? 132 : 70} height={36} rx={12} fill={C.blue} />
        <text x={compact ? 302 : 335} y={208} fontSize={11} fontWeight={600} fill="#fff" textAnchor="middle">
          {compact ? "Got it, thanks! 👍" : "Got it! 👍"}
        </text>
      </g>
    </g>
  );
}

export function JoinClassArt({ label, className }: { label: string; className?: string }) {
  return (
    <Frame label={label} className={className}>
      <ClassWindow compact />
    </Frame>
  );
}

/** The homepage's main picture: a live lesson with video, whiteboard, a quiz and stars. */
export function HeroClassArt({ label, className }: { label: string; className?: string }) {
  return (
    <Frame label={label} className={className} viewBox="0 0 400 270">
      <g transform="translate(0 4)">
        <ClassWindow />
      </g>
      {/* quiz card */}
      <g style={{ animation: "ztl-bob 3.8s ease-in-out infinite" }}>
        <rect x={250} y={236} width={140} height={30} rx={12} fill={C.card} stroke={C.border} />
        <text x={262} y={255} fontSize={10.5} fontWeight={700} fill={C.text}>
          Quiz: 7 is prime?
        </text>
        <Check x={374} y={251} r={9} />
      </g>
      <g style={{ animation: "ztl-pop 2.6s ease-in-out infinite", transformBox: "fill-box", transformOrigin: "center" }}>
        <rect x={10} y={236} width={84} height={30} rx={15} fill={C.gold} />
        <text x={52} y={255} fontSize={11} fontWeight={800} fill={C.navy} textAnchor="middle">
          ⭐ +1 star
        </text>
      </g>
    </Frame>
  );
}
