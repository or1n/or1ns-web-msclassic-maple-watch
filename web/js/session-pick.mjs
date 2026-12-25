// Which recording folder a buff uses. The list is fetched once; folders recorded while the page is open are added to it, so a new recording wins.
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
      return (await all()).filter((x) => x.endsWith("_" + slug) || x.endsWith("_" + slug + "-live")).sort().pop() || current || null;
    },
  };
}
