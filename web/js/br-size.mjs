// A buff's stored icon size can be wrong (set by one bad search or click): when nothing is found at that size, the size its own
// recording was made at is tried as well, so a wrong size never sticks. Pure.
const RETRY_MS = 3000;

/** The other size to try now, or null. found = an icon was matched at the stored size; fits = the watched area's smaller side. */
export function otherSize({ found, tplW, recW, fits, triedAt = 0, now }) {
  if (found || !recW || !tplW || recW === tplW || recW > fits || now - triedAt < RETRY_MS) return null;
  return recW;
}
