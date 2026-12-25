// Whether the shared window is read at all. Sharing shows the picture; buffs, HP / MP / EXP and the map are read only after Play.
import { createPlayGate } from "../../../../../shared/js/play-gate.mjs";

export const reading = createPlayGate("msc.mwatch.reading.v1");
