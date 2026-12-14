const CUBE_FACES: readonly string[] = [
  'translateZ(var(--half))',
  'rotateY(180deg) translateZ(var(--half))',
  'rotateY(90deg) translateZ(var(--half))',
  'rotateY(-90deg) translateZ(var(--half))',
  'rotateX(90deg) translateZ(var(--half))',
  'rotateX(-90deg) translateZ(var(--half))',
];

/**
 * CSS-3D stand-in for the WebGL hero shapes (no WebGL / in-app browsers / reduced motion):
 * a glass cube and two orbit rings on pure GPU transforms. Phones only.
 */
export default function HeroCssShapes() {
  return (
    <div
      aria-hidden="true"
      className="css-shapes pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+5.25rem)] -z-10 flex h-40 items-center justify-center md:hidden [@media(max-height:700px)]:hidden"
    >
      <div className="css-shapes-stage">
        <div className="css-ring css-ring-a" />
        <div className="css-ring css-ring-b" />
        <div className="css-cube">
          {CUBE_FACES.map((transform) => (
            <i key={transform} style={{ transform }} />
          ))}
        </div>
      </div>
    </div>
  );
}
