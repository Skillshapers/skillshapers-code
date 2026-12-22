import klok from "../python/klok.py?raw";
import type { Plugin } from "./types";

/** De Python-bestanden die naast main.py nodig zijn, in de simulator én op de Pico. */
export const programFiles = (p: Plugin): Record<string, string> => ({ "klok.py": klok, [`${p.manifest.python.module}.py`]: p.driver });
