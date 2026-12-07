// PPI Bursa logo, from the association's own artwork (web/public/brand).
// lockup-dark / emblem-dark carry a white halo and are for the dark-red surfaces;
// emblem is the plain emblem for light surfaces.
const src = (f: string) => import.meta.env.BASE_URL + "brand/" + f;
const ALT = "PPI Bursa · Perhimpunan Pelajar Indonesia Bursa";

/** Emblem + "PPI BURSA" wordmark, for dark-red bars. */
export function Lockup({ height = 54 }: { height?: number }) {
  return <img className="logo" src={src("lockup-dark.png")} alt={ALT} height={height} width={Math.round(height * 321 / 160)} />;
}

/** Emblem only. `onDark` uses the version with the white halo. */
export function Emblem({ size = 40, onDark = false, decorative = false }: { size?: number; onDark?: boolean; decorative?: boolean }) {
  const [f, w] = onDark ? ["emblem-dark.png", 134 / 160] : ["emblem.png", 225 / 256];
  return <img className="logo" src={src(f)} alt={decorative ? "" : ALT} height={size} width={Math.round(size * w)} />;
}
