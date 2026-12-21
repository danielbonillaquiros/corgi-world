/**
 * Checks which optional audio paths actually resolve to an audio file
 * before Phaser ever tries to load them. This matters because dev servers
 * (and some static hosts) answer a request for a missing path with a 200
 * + an HTML fallback page rather than a clean 404 — which would otherwise
 * make Phaser's loader attempt to decode HTML as audio and throw an
 * unhandled rejection in the browser. Checking content-type up front
 * keeps "no audio assets yet" silent and graceful in every environment.
 */
export async function probeAvailableAudio(
  paths: Partial<Record<string, string>>,
): Promise<string[]> {
  const entries = Object.entries(paths).filter((entry): entry is [string, string] =>
    Boolean(entry[1]),
  );

  const results = await Promise.all(
    entries.map(async ([name, path]) => {
      try {
        const response = await fetch(path, { method: 'HEAD' });
        const type = response.headers.get('content-type') ?? '';
        return response.ok && type.startsWith('audio') ? name : null;
      } catch {
        return null;
      }
    }),
  );

  return results.filter((name): name is string => name !== null);
}
