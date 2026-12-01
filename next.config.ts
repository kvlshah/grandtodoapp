import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // MapLibre shares one worker pool per page; Strict Mode's double mount tears it
  // down between the two mounts and leaves the second map without workers.
  reactStrictMode: false,
  // The badge sits on top of the category rail; errors still show without it.
  devIndicators: false,
};

export default nextConfig;
