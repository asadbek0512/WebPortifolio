import Image from 'next/image';
import { TECH_BRANDS, getTechIconSrc } from '@/data/techStack';

const ICON_SIZE_PX = 16;
const COPY_COUNT = 3;

interface TechPillProps {
  name: string;
  accent: string;
}

function TechPill({ name, accent }: TechPillProps) {
  const brand = TECH_BRANDS[name];
  return (
    <li className="flex h-9 shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] pl-2.5 pr-3.5 text-[12px] font-medium tracking-wide text-ink/85">
      {brand ? (
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-md ${brand.plate === 'light' ? 'bg-white' : ''}`}
        >
          <Image
            src={getTechIconSrc(name)}
            alt=""
            width={ICON_SIZE_PX}
            height={ICON_SIZE_PX}
            unoptimized
            className="h-4 w-4 object-contain"
          />
        </span>
      ) : (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full"
          style={{ background: accent, boxShadow: `0 0 8px ${accent}` }}
        />
      )}
      {name}
    </li>
  );
}

interface TechMarqueeProps {
  technologies: readonly string[];
  label: string;
  accent: string;
  /** Drift only while the scene is in front. */
  running: boolean;
  /** Reduced motion: wrap statically instead of drifting. */
  still: boolean;
}

/** Tech tags as drifting pills with brand icons; the duplicate copy is hidden from assistive tech. */
export default function TechMarquee({ technologies, label, accent, running, still }: TechMarqueeProps) {
  if (still) {
    return (
      <ul aria-label={label} className="flex flex-wrap gap-2">
        {technologies.map((tech) => (
          <TechPill key={tech} name={tech} accent={accent} />
        ))}
      </ul>
    );
  }
  return (
    <div className="pj-marquee relative -mx-5 overflow-hidden" data-running={running}>
      <div className="pj-marquee-track flex w-max">
        {Array.from({ length: COPY_COUNT }, (_, copy) => (
          <ul
            // eslint-disable-next-line react/no-array-index-key
            key={copy}
            aria-label={copy === 0 ? label : undefined}
            aria-hidden={copy === 0 ? undefined : true}
            className="flex shrink-0 gap-2 pr-2"
          >
            {technologies.map((tech) => (
              <TechPill key={tech} name={tech} accent={accent} />
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
