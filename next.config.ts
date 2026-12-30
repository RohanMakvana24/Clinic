import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  async redirects() {
    return [
      { source: "/appointment", destination: "/", permanent: false },
      {
        source: "/admin/appointments/new",
        destination: "/admin/patients",
        permanent: false,
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: [
    "ais-dev-aytdkp6dkyb7xyyf5ltpni-259834806717.asia-southeast1.run.app",
  ],
  turbopack: {
    root: path.resolve(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
