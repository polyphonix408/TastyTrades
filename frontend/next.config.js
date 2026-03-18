/** @type {import('next').NextConfig} */
const nextConfig = {
  // TODO: Configure rewrites to proxy /api/* to FastAPI backend in development
  // async rewrites() {
  //   return [
  //     {
  //       source: '/api/segment',
  //       destination: `${process.env.NEXT_PUBLIC_API_URL}/api/segment`,
  //     },
  //     {
  //       source: '/api/composite',
  //       destination: `${process.env.NEXT_PUBLIC_API_URL}/api/composite`,
  //     },
  //     {
  //       source: '/api/depth',
  //       destination: `${process.env.NEXT_PUBLIC_API_URL}/api/depth`,
  //     },
  //   ];
  // },
};

module.exports = nextConfig;
