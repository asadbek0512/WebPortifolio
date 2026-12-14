import { ImageResponse } from 'next/og';
import { ACCENT_COLOR, JOB_TITLE, LOCALITY, OG_IMAGE_SIZE, SITE_NAME, THEME_COLOR } from '@/lib/siteConfig';

export const alt = `${SITE_NAME} — ${JOB_TITLE}`;
export const size = OG_IMAGE_SIZE;
export const contentType = 'image/png';

const PAGE_PADDING_PX = 80;
const NAME_FONT_PX = 120;
const ROLE_FONT_PX = 40;
const META_FONT_PX = 28;
const GLOW_SIZE_PX = 640;

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: PAGE_PADDING_PX,
          background: THEME_COLOR,
          color: '#F2F5F0',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            right: -GLOW_SIZE_PX / 4,
            top: -GLOW_SIZE_PX / 3,
            width: GLOW_SIZE_PX,
            height: GLOW_SIZE_PX,
            borderRadius: GLOW_SIZE_PX,
            background: 'radial-gradient(circle, rgba(198,255,61,0.35), rgba(198,255,61,0) 70%)',
          }}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: META_FONT_PX, color: ACCENT_COLOR }}>
          <div style={{ width: 16, height: 16, borderRadius: 16, background: ACCENT_COLOR }} />
          {`${LOCALITY} · South Korea`}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ fontSize: NAME_FONT_PX, fontWeight: 700, lineHeight: 1, letterSpacing: -4 }}>
            {SITE_NAME}
          </div>
          <div style={{ fontSize: ROLE_FONT_PX, color: ACCENT_COLOR }}>{JOB_TITLE}</div>
        </div>
        <div style={{ display: 'flex', height: 6, width: 160, background: ACCENT_COLOR, borderRadius: 3 }} />
      </div>
    ),
    size,
  );
}
