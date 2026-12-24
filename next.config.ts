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
      { source: "/lixi-tet", destination: "https://lixi-tet-five.vercel.app/" },
      {
        source: "/lixi-tet/:path*",
        destination: "https://lixi-tet-five.vercel.app/:path*",
      },
      // Ví dụ nếu lixi-tet dùng các thư mục này ở root:
      {
        source: "/assets/:path*",
        destination: "https://lixi-tet-five.vercel.app/assets/:path*",
      },
      {
        source: "/public/:path*",
        destination: "https://lixi-tet-five.vercel.app/public/:path*",
      },
    ];
  },
};

export default nextConfig;
