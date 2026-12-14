/** @type {import('next').NextConfig} */
const nextConfig = {
  // optional: `NEXT_DIST_DIR=.next-perf next build` keeps measurement builds away from a running `next dev`
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  images: {
    formats: ['image/webp'],
    // sources are already WebP ≤1280px; keep the optimizer's width ladder small so phones never request huge variants
    deviceSizes: [360, 414, 640, 828, 1080, 1280],
    imageSizes: [64, 128, 256, 384],
    minimumCacheTTL: 31536000,
  },
};

module.exports = nextConfig;
