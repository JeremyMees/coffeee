export function deploymentOrigin(env: Record<string, string | undefined>) {
  return env.VERCEL_URL ? `https://${env.VERCEL_URL}` : ''
}
