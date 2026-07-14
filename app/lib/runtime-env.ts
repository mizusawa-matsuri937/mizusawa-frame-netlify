type NetlifyRuntime = {
  env?: { get(name: string): string | undefined };
};

export function runtimeEnv(name: string): string | undefined {
  const netlify = (globalThis as typeof globalThis & { Netlify?: NetlifyRuntime }).Netlify;
  return netlify?.env?.get(name) ?? process.env[name];
}
