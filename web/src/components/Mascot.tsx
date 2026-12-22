import { useEffect, useId, useRef, type CSSProperties } from "react";
import "../styles/mascot.css";

/**
 * Timsa, the PPI Bursa crocodile (timsah = crocodile, the animal of Bursa).
 * PPI Bursa red, cream belly, a merah-putih scarf and a pin with the red-and-white Uludağ of the logo.
 *
 * The drawing is a small rig: tail, body, arms, head, jaw, eyes and pupils are separate groups, and
 * styles/mascot.css moves them per pose. Everything pivots where the force would come from (feet, neck, shoulder).
 */
export type MascotPose = "ask" | "think" | "point" | "help" | "idle";

export function Mascot({ pose, talking = false, watch = false, mirrored = false, className = "", style }: {
  pose: MascotPose; talking?: boolean; className?: string; style?: CSSProperties;
  /** eyes follow the mouse (or the last touch); `mirrored` when CSS flips the drawing left to right */
  watch?: boolean; mirrored?: boolean;
}) {
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!watch) return;
    let frame = 0, x = 0, y = 0;
    const look = () => {
      frame = 0;
      const el = svg.current;
      const eyes = el?.querySelector(":scope > .tm-all .tm-eyes")?.getBoundingClientRect();
      if (!el || !eyes) return;
      const dx = (x - (eyes.left + eyes.width / 2)) * (mirrored ? -1 : 1), dy = y - (eyes.top + eyes.height / 2);
      const far = Math.hypot(dx, dy), reach = Math.min(1, far / 90) * 5.6; // close by, the pupils hardly move
      el.style.setProperty("--look-x", (far ? (dx / far) * reach : 0).toFixed(2) + "px");
      el.style.setProperty("--look-y", (far ? (dy / far) * reach : 0).toFixed(2) + "px");
      el.classList.add("tm-watch");
    };
    const onMove = (e: PointerEvent) => { x = e.clientX; y = e.clientY; frame ||= requestAnimationFrame(look); };
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("pointerdown", onMove, { passive: true });
    return () => { cancelAnimationFrame(frame); removeEventListener("pointermove", onMove); removeEventListener("pointerdown", onMove); };
  }, [watch, mirrored]);

  const id = "tm" + useId().replace(/\W/g, "");
  return (
    <svg ref={svg} className={`tm tm-${pose}${talking ? " tm-talk" : ""} ${className}`} style={style} viewBox="0 0 260 256" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id + "skin"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#EC4146" /><stop offset="1" stopColor="#B9121C" /></linearGradient>
        <linearGradient id={id + "deep"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#C61A22" /><stop offset="1" stopColor="#8E0E1A" /></linearGradient>
        <linearGradient id={id + "belly"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF6EE" /><stop offset="1" stopColor="#F6D9CE" /></linearGradient>
        <clipPath id={id + "pin"}><circle cx="140" cy="154" r="10" /></clipPath>
      </defs>
      <ellipse className="tm-shadow" cx="122" cy="248" rx="74" ry="7" />
      {/* the same rig twice: a white sticker edge underneath, so he stays readable on the red overlay */}
      <g className="tm-edge"><Rig id={id} /></g>
      <Rig id={id} />
    </svg>
  );
}

function Rig({ id }: { id: string }) {
  const skin = `url(#${id}skin)`, deep = `url(#${id}deep)`, belly = `url(#${id}belly)`;
  return (
    <g className="tm-all">
      <g className="tm-tail">
        <path fill="#5A1220" d="M26 160L4 158L15 178ZM15 180L-3 189L15 201ZM19 203L7 219L29 219ZM34 221L30 240L51 232Z" />
        <path fill={deep} d="M108 240C58 246 18 228 12 190C9 164 24 146 37 150C46 153 41 163 40 172C39 192 62 200 100 188Z" />
      </g>

      <g className="tm-arm-far">
        <path fill={deep} d="M150 160C162 152 176 160 178 174L182 196C184 210 164 214 161 201L150 178Z" />
        <path fill="#FFF1E6" d="M164 203l3 8 4-6 5 6 1-8 6 3-2-10z" />
      </g>

      <path fill={deep} d="M130 230h38c14 0 20 6 20 13 0 4-3 6-7 6h-46z" />
      <path fill="#FFF1E6" d="M172 249a6 6 0 0 1 12 0zM184 248a5 5 0 0 1 8-3c1 2 0 4-2 4z" />

      <g className="tm-torso">
        <path fill="#5A1220" d="M80 146L59 146L72 166ZM71 168L49 173L68 188ZM68 190L48 200L70 209Z" />
        <path fill={skin} d="M80 142C62 176 58 240 108 243H140C184 240 184 184 166 142C154 122 92 122 80 142Z" />
        <path fill={belly} d="M118 146C108 176 106 234 138 238C172 234 172 184 160 146C150 134 126 134 118 146Z" />
        <path className="tm-line" stroke="#E4B7AB" d="M113 184Q140 192 168 184M112 202Q140 210 168 202M117 220Q140 227 164 220" />
      </g>

      <path fill={skin} d="M78 229h38c14 0 21 6 21 14 0 4-3 6-7 6H84c-14 0-18-14-6-20z" />
      <path fill="#FFF1E6" d="M112 249a6 6 0 0 1 12 0zM125 249a6 6 0 0 1 12-2c0 1-1 2-2 2z" />

      <g className="tm-head">
        <path fill="#5A1220" d="M76 62L54 60L68 82ZM68 84L46 90L68 104ZM72 106L55 119L80 123Z" />
        <g className="tm-jaw">
          <path fill="#5A0D18" d="M118 92H226L220 110H120Z" />
          <path fill="#FF8E96" d="M150 112C164 100 192 100 206 110Z" />
          <path fill={deep} d="M88 104C120 112 190 112 226 104C232 118 216 126 198 127C168 128 146 134 116 133C98 132 86 120 88 104Z" />
          <path fill="#fff" d="M173 112l5-11 7 11zM204 110l4-10 7 8z" />
        </g>
        <path fill="#fff" d="M154 100l8 17 9-17zM185 100l7 15 9-17zM213 97l6 14 8-15z" />
        <circle fill={skin} cx="140" cy="45" r="21" />
        <path fill={skin} d="M66 92C62 60 82 42 112 44C138 45 146 62 164 66C180 69 192 58 212 59C233 60 242 74 240 88C239 98 232 103 222 103C196 107 168 106 150 107C140 116 122 122 104 121C82 120 68 110 66 92Z" />
        <circle fill={skin} cx="103" cy="45" r="23" />
        <path className="tm-line" stroke="#7A0C18" strokeWidth="3.4" d="M231 100C200 107 172 105 150 107C140 107 133 101 131 93" />
        <path fill="#fff" opacity=".22" d="M172 71C186 72 198 64 214 65C222 66 228 70 230 75C214 70 196 80 174 78Z" />
        <ellipse fill="#7A0C18" cx="224" cy="70" rx="4.4" ry="3" /><ellipse fill="#7A0C18" cx="208" cy="67" rx="3.4" ry="2.4" />
        <ellipse fill="#FF9AA6" opacity=".75" cx="116" cy="96" rx="11" ry="7" />
        <g className="tm-eyes">
          <circle fill="#fff" cx="143" cy="44" r="14" /><circle fill="#fff" cx="106" cy="44" r="16" />
          <g className="tm-pupils">
            <circle fill="#24090F" cx="146" cy="45" r="8" /><circle fill="#24090F" cx="110" cy="45" r="9.4" />
            <circle fill="#fff" cx="149" cy="41.5" r="2.8" /><circle fill="#fff" cx="113.5" cy="41" r="3.4" />
          </g>
        </g>
      </g>

      <g className="tm-scarf">
        <path fill="#fff" d="M136 150L158 146L166 192L142 196Z" />
        <path fill="#D01B24" d="M140 172L162 168L164 179L141 183Z" />
        <path className="tm-line" stroke="#D01B24" strokeWidth="2.4" d="M145 196v6M151 195v6M157 194v6M163 193v6" />
        <path fill="#fff" d="M74 128C98 146 148 146 170 126C176 132 176 144 171 149C148 168 96 168 73 150C68 145 69 133 74 128Z" />
        <path fill="#D01B24" d="M70 137C96 156 150 156 174 135C175 141 174 146 171 149C148 168 96 168 73 150C70 147 69 142 70 137Z" />
        <circle fill="#24090F" cx="140" cy="154" r="12" />
        <g clipPath={`url(#${id}pin)`}><path fill="#D01B24" d="M128 142h24v24h-24z" /><path fill="#fff" d="M128 157l5-6 4 2 4-5 5 5 6 3v12h-24z" /></g>
      </g>

      <g className="tm-arm">
        <path fill={skin} d="M80 158C88 148 106 152 108 166L107 198C106 213 84 213 83 199L78 172Z" />
        <path className="tm-line" stroke="#8E0E1A" strokeWidth="2.6" d="M107 162Q108 164 108 168L107 198C106 213 84 213 83 199L78 170" />
        <path className="tm-paw" fill="#FFF1E6" d="M83 201a4.500 4.500 0 0 0 8 6a4.500 4.500 0 0 0 9 0a4.500 4.500 0 0 0 7-6q-3 6-7 6-4 2-9 0-6 0-8-6z" />
        <path className="tm-finger" fill={skin} stroke="#8E0E1A" strokeWidth="2.6" strokeLinejoin="round" d="M89 204V224C89 232 101 232 101 224V204" />
      </g>
    </g>
  );
}
