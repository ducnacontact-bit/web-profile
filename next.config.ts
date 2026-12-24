import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  async rewrites() {
    return [
      {
        source: "/lixi-tet",
        destination: "https://lixi-tet-five.vercel.app/",
      },
      {
        source: "/lixi-tet/:path*",
        destination: "https://lixi-tet-five.vercel.app/:path*",
      },
      { source: "/(.*)", destination: "/api" },
    ];
  },
};

export default nextConfig;
