import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export", // static files in out/, which the Android app bundles for offline use
  experimental: { agentFeedback: true },
};

export default nextConfig;
