import type { NextConfig } from 'next'

/**
 * The two backend values are inlined into the browser bundle at build time, the
 * way the Amplify Gen 3 recipe does it. The publishable key only grants the
 * `anon` role and the signed-in user's own rows, so it is safe to ship; the
 * service-role path never reaches the client.
 */
const nextConfig: NextConfig = {
  env: {
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL,
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
  },
  poweredByHeader: false,
}

export default nextConfig
