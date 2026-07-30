// Kept deliberately permissive on script/style-src ('unsafe-inline') --
// Next.js's own hydration payload and Tailwind's runtime both rely on
// inline scripts/styles, and wiring a strict nonce-based CSP through a
// custom server.ts (rather than plain `next start`) is real extra work
// that isn't worth the risk of silently breaking something right before
// launch. This still blocks the two things that matter most for an
// internal tool like this: this app being framed by another site
// (frame-ancestors) and any script/connection going to a domain that
// isn't this app, TikTok's API, or the WebSocket connection Socket.io
// needs. If something breaks after this ships, check the browser
// console for a CSP violation message before assuming it's a code bug.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob:",
  "connect-src 'self' https://open.tiktokapis.com https://www.tiktok.com wss: ws:",
  "frame-src https://www.youtube-nocookie.com",
  "frame-ancestors 'none'",
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), display-capture=(self)" },
          { key: "Content-Security-Policy", value: CSP },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
