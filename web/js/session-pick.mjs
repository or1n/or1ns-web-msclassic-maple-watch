// Which recording folder a buff uses. The list is fetched once; folders recorded while the page is open are added to it, so a new recording wins.
// Folders followed from the game before this moment may be timed about a minute off (a false "gone" was saved as the buff's end).
// They stay on disk and are not used.
const LIVE_FROM = "20261226-232000";
export const staleLive = (s) => !!s && s.endsWith("-live") && s < LIVE_FROM;

/** @param {() => Promise<string[]>} fetchList */
export function createSessionList(fetchList) {
  const added = new Set(), removed = new Set();
  let listed = null;
  const all = async () => {
    listed ??= await fetchList().catch(() => []);
    return [...new Set([...listed, ...added])].filter((s) => !removed.has(s));
  };
  return {
    add(s) { if (s) { removed.delete(s); added.add(s); } },
    remove(s) { if (s) { added.delete(s); removed.add(s); } },
    /** The newest folder named after the buff (recorded or followed from the game), else the one it already has. */
    async newest(name, current) {
      const slug = (name || "").replace(/[^A-Za-z0-9]+/g, "-");
      return (await all()).filter((x) => (x.endsWith("_" + slug) || x.endsWith("_" + slug + "-live")) && !staleLive(x)).sort().pop() || (staleLive(current) ? null : current) || null;
    },
  };
}
