import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Only the hosts the app actually uses. "**" made /_next/image an open image proxy
    // that fetched any website's images on our hosting bill.
    remotePatterns: [
      { protocol: "https", hostname: "i.ibb.co" },              // selfies + profile photos (imgbb uploads)
      { protocol: "https", hostname: "ui-avatars.com" },        // default avatar set at sign-up
      { protocol: "https", hostname: "media2.giphy.com" },      // streak flame on the scan page
      { protocol: "https", hostname: "images.ctfassets.net" },  // blank fallback for meetups without a selfie
    ],
    // ui-avatars.com returns SVG, so SVG stays on, but locked down so an SVG can't run scripts.
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
};

export default nextConfig;
