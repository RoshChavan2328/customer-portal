/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  },
  // Enable strict mode for better error detection
  reactStrictMode: true,
};

module.exports = nextConfig;
