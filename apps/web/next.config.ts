import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: ["127.0.0.1"],
  async rewrites() {
    return process.env.VERCEL
      ? []
      : [
          {
            source: "/api/v1/:path*",
            destination: "http://127.0.0.1:4000/api/v1/:path*",
          },
        ];
  },
};
export default config;
