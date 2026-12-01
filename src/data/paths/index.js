/**
 * The Paths of Growth library: every Path, in one list.
 *
 * Each Path is a content module in the shared format (utils/pathSpec.js), and
 * the screens read them all the same way. The library is ordered by area of
 * life (framework AREAS), never by preference: no Path is the default, none is
 * featured, and none is preselected. Adding a Path is adding its module here.
 */
import { AREAS } from './framework.js';
import calmMind from './calmMind.js';
import recovery from './recovery.js';
import wisdom from './wisdom.js';

const ALL = [calmMind, recovery, wisdom];
const areaIndex = (p) => {
  const i = AREAS.findIndex(a => a.id === p.area);
  return i < 0 ? AREAS.length : i;
};

/** Every Path in the library, by area, then by name. */
export const PATHS = [...ALL].sort((a, b) => (areaIndex(a) - areaIndex(b)) || a.name.localeCompare(b.name));

/** The Paths someone can start in this build. */
export const AVAILABLE_PATHS = PATHS.filter(p => p.available !== false);

export const getPathSpec = (id) => PATHS.find(p => p.id === id) || null;

/** The library's areas that have at least one Path to start. */
export const LIBRARY_AREAS = AREAS.filter(a => AVAILABLE_PATHS.some(p => p.area === a.id));
