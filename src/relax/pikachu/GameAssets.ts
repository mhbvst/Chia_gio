import pokemon001 from '../../assets/pikachu/pokemon_001.png?inline';
import pokemon002 from '../../assets/pikachu/pokemon_002.png?inline';
import pokemon003 from '../../assets/pikachu/pokemon_003.png?inline';
import pokemon004 from '../../assets/pikachu/pokemon_004.png?inline';
import pokemon005 from '../../assets/pikachu/pokemon_005.png?inline';
import pokemon006 from '../../assets/pikachu/pokemon_006.png?inline';
import pokemon007 from '../../assets/pikachu/pokemon_007.png?inline';
import pokemon008 from '../../assets/pikachu/pokemon_008.png?inline';
import pokemon009 from '../../assets/pikachu/pokemon_009.png?inline';
import pokemon010 from '../../assets/pikachu/pokemon_010.png?inline';
import pokemon011 from '../../assets/pikachu/pokemon_011.png?inline';
import pokemon012 from '../../assets/pikachu/pokemon_012.png?inline';
import pokemon013 from '../../assets/pikachu/pokemon_013.png?inline';
import pokemon014 from '../../assets/pikachu/pokemon_014.png?inline';
import pokemon015 from '../../assets/pikachu/pokemon_015.png?inline';
import pokemon016 from '../../assets/pikachu/pokemon_016.png?inline';
import pokemon017 from '../../assets/pikachu/pokemon_017.png?inline';
import pokemon018 from '../../assets/pikachu/pokemon_018.png?inline';
import pokemon019 from '../../assets/pikachu/pokemon_019.png?inline';
import pokemon020 from '../../assets/pikachu/pokemon_020.png?inline';
import pokemon021 from '../../assets/pikachu/pokemon_021.png?inline';
import pokemon022 from '../../assets/pikachu/pokemon_022.png?inline';
import pokemon023 from '../../assets/pikachu/pokemon_023.png?inline';
import pokemon024 from '../../assets/pikachu/pokemon_024.png?inline';
import pokemon025 from '../../assets/pikachu/pokemon_025.png?inline';
import pokemon026 from '../../assets/pikachu/pokemon_026.png?inline';
import pokemon027 from '../../assets/pikachu/pokemon_027.png?inline';
import pokemon028 from '../../assets/pikachu/pokemon_028.png?inline';
import pokemon029 from '../../assets/pikachu/pokemon_029.png?inline';
import pokemon030 from '../../assets/pikachu/pokemon_030.png?inline';
import pokemon031 from '../../assets/pikachu/pokemon_031.png?inline';
import pokemon032 from '../../assets/pikachu/pokemon_032.png?inline';
import pokemon033 from '../../assets/pikachu/pokemon_033.png?inline';
import pokemon034 from '../../assets/pikachu/pokemon_034.png?inline';
import pokemon035 from '../../assets/pikachu/pokemon_035.png?inline';
import pokemon036 from '../../assets/pikachu/pokemon_036.png?inline';

export interface PikachuSpriteDef {
  id: string;
  dexNo: number;
  name: string;
  accent: string;
  dataUrl: string;
}

export interface PikachuSpritePack {
  id: string;
  name: string;
  description: string;
  sprites: PikachuSpriteDef[];
}

interface SpriteManifestEntry {
  id: string;
  dexNo: number;
  name: string;
  accent: string;
  src: string;
}

/**
 * Asset Manifest for Classic Onet Pikachu Sprites.
 * Every species has a deterministic, stable ID (pokemon_001 .. pokemon_036)
 * bundled inline via Vite so sprites load reliably across all browsers,
 * subpath deployments (GitHub Pages), shared URLs, and offline contexts.
 */
export const CLASSIC_SPRITE_MANIFEST: readonly SpriteManifestEntry[] = [
  { id: 'pokemon_001', dexNo: 25, name: 'Pikachu', accent: '#FACC15', src: pokemon001 },
  { id: 'pokemon_002', dexNo: 1, name: 'Bulbasaur', accent: '#22C55E', src: pokemon002 },
  { id: 'pokemon_003', dexNo: 4, name: 'Charmander', accent: '#F97316', src: pokemon003 },
  { id: 'pokemon_004', dexNo: 8, name: 'Wartortle', accent: '#3B82F6', src: pokemon004 },
  { id: 'pokemon_005', dexNo: 12, name: 'Butterfree', accent: '#6366F1', src: pokemon005 },
  { id: 'pokemon_006', dexNo: 15, name: 'Beedrill', accent: '#EAB308', src: pokemon006 },
  { id: 'pokemon_007', dexNo: 35, name: 'Clefairy', accent: '#F472B6', src: pokemon007 },
  { id: 'pokemon_008', dexNo: 52, name: 'Meowth', accent: '#D97706', src: pokemon008 },
  { id: 'pokemon_009', dexNo: 54, name: 'Psyduck', accent: '#EAB308', src: pokemon009 },
  { id: 'pokemon_010', dexNo: 59, name: 'Arcanine', accent: '#EA580C', src: pokemon010 },
  { id: 'pokemon_011', dexNo: 61, name: 'Poliwhirl', accent: '#2563EB', src: pokemon011 },
  { id: 'pokemon_012', dexNo: 134, name: 'Vaporeon', accent: '#0EA5E9', src: pokemon012 },
  { id: 'pokemon_013', dexNo: 136, name: 'Flareon', accent: '#F97316', src: pokemon013 },
  { id: 'pokemon_014', dexNo: 151, name: 'Mew', accent: '#EC4899', src: pokemon014 },
  { id: 'pokemon_015', dexNo: 158, name: 'Totodile', accent: '#2563EB', src: pokemon015 },
  { id: 'pokemon_016', dexNo: 152, name: 'Chikorita', accent: '#10B981', src: pokemon016 },
  { id: 'pokemon_017', dexNo: 183, name: 'Marill', accent: '#3B82F6', src: pokemon017 },
  { id: 'pokemon_018', dexNo: 10, name: 'Caterpie', accent: '#22C55E', src: pokemon018 },
  { id: 'pokemon_019', dexNo: 17, name: 'Pidgeotto', accent: '#D97706', src: pokemon019 },
  { id: 'pokemon_020', dexNo: 30, name: 'Nidorina', accent: '#38BDF8', src: pokemon020 },
  { id: 'pokemon_021', dexNo: 116, name: 'Horsea', accent: '#0EA5E9', src: pokemon021 },
  { id: 'pokemon_022', dexNo: 78, name: 'Rapidash', accent: '#F97316', src: pokemon022 },
  { id: 'pokemon_023', dexNo: 87, name: 'Dewgong', accent: '#94A3B8', src: pokemon023 },
  { id: 'pokemon_024', dexNo: 138, name: 'Omanyte', accent: '#60A5FA', src: pokemon024 },
  { id: 'pokemon_025', dexNo: 181, name: 'Ampharos', accent: '#FACC15', src: pokemon025 },
  { id: 'pokemon_026', dexNo: 179, name: 'Mareep', accent: '#FDE047', src: pokemon026 },
  { id: 'pokemon_027', dexNo: 186, name: 'Politoed', accent: '#22C55E', src: pokemon027 },
  { id: 'pokemon_028', dexNo: 190, name: 'Aipom', accent: '#9333EA', src: pokemon028 },
  { id: 'pokemon_029', dexNo: 177, name: 'Natu', accent: '#16A34A', src: pokemon029 },
  { id: 'pokemon_030', dexNo: 165, name: 'Ledyba', accent: '#DC2626', src: pokemon030 },
  { id: 'pokemon_031', dexNo: 225, name: 'Delibird', accent: '#EF4444', src: pokemon031 },
  { id: 'pokemon_032', dexNo: 222, name: 'Corsola', accent: '#F472B6', src: pokemon032 },
  { id: 'pokemon_033', dexNo: 207, name: 'Gligar', accent: '#A855F7', src: pokemon033 },
  { id: 'pokemon_034', dexNo: 241, name: 'Miltank', accent: '#EC4899', src: pokemon034 },
  { id: 'pokemon_035', dexNo: 175, name: 'Togepi', accent: '#F59E0B', src: pokemon035 },
  { id: 'pokemon_036', dexNo: 176, name: 'Togetic', accent: '#E2E8F0', src: pokemon036 },
];

const CLASSIC_PACK: PikachuSpritePack = {
  id: 'kanto-retro',
  name: 'Pikachu Cổ Điển (36 nhân vật)',
  description: 'Bộ sprite 2D nguyên bản với ID ổn định pokemon_001–pokemon_036.',
  sprites: CLASSIC_SPRITE_MANIFEST.map((entry) => ({
    id: entry.id,
    dexNo: entry.dexNo,
    name: entry.name,
    accent: entry.accent,
    dataUrl: entry.src,
  })),
};

export const SPRITE_PACKS: Record<string, PikachuSpritePack> = {
  'kanto-retro': CLASSIC_PACK,
  classic: CLASSIC_PACK,
};

const SPRITE_MAP_CACHE: Record<string, Record<string, PikachuSpriteDef>> = {};
const HD_WEBP_CACHE = new Map<string, string>();
const HD_WEBP_FAILED = new Set<string>();
const HD_WEBP_IN_FLIGHT = new Set<string>();
let cachedWebpSupport: boolean | null = null;

function supportsLosslessWebp(): boolean {
  if (cachedWebpSupport !== null) return cachedWebpSupport;
  if (typeof document === 'undefined') {
    cachedWebpSupport = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    cachedWebpSupport = canvas.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    cachedWebpSupport = false;
  }
  return cachedWebpSupport;
}

export function shouldUseHiDpiSprites(): boolean {
  if (typeof window === 'undefined') return false;
  return (window.devicePixelRatio || 1) > 2 && supportsLosslessWebp();
}

/**
 * Lazily preloads 312x312 WebP variants ONLY for sprite IDs needed on the
 * active board and ONLY on ultra-high-DPR (>2x) displays. Standard displays keep the
 * inline 208x208 PNG assets with zero extra network requests.
 */
export function preloadHiDpiSpritesForIds(
  spriteIds: readonly string[],
  onLoaded?: () => void
): void {
  if (!shouldUseHiDpiSprites() || typeof Image === 'undefined') return;
  for (const id of spriteIds) {
    if (
      !id ||
      HD_WEBP_CACHE.has(id) ||
      HD_WEBP_FAILED.has(id) ||
      HD_WEBP_IN_FLIGHT.has(id)
    ) {
      continue;
    }
    if (!/^pokemon_\d{3}$/.test(id)) continue;
    HD_WEBP_IN_FLIGHT.add(id);
    const hdUrl = `./assets/pikachu/hd/${id}.webp`;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      HD_WEBP_IN_FLIGHT.delete(id);
      if (img.naturalWidth > 0) {
        HD_WEBP_CACHE.set(id, hdUrl);
        onLoaded?.();
      } else {
        HD_WEBP_FAILED.add(id);
      }
    };
    img.onerror = () => {
      HD_WEBP_IN_FLIGHT.delete(id);
      HD_WEBP_FAILED.add(id);
    };
    img.src = hdUrl;
  }
}

export function getSpritePack(packId = 'kanto-retro'): PikachuSpritePack {
  return SPRITE_PACKS[packId] ?? CLASSIC_PACK;
}

export function getSpriteMap(
  packId = 'kanto-retro',
  preferHiDpi = false
): Record<string, PikachuSpriteDef> {
  if (!preferHiDpi || HD_WEBP_CACHE.size === 0) {
    if (!SPRITE_MAP_CACHE[packId]) {
      const pack = getSpritePack(packId);
      const map: Record<string, PikachuSpriteDef> = {};
      for (const s of pack.sprites) {
        map[s.id] = s;
      }
      SPRITE_MAP_CACHE[packId] = map;
    }
    return SPRITE_MAP_CACHE[packId];
  }

  const pack = getSpritePack(packId);
  const map: Record<string, PikachuSpriteDef> = {};
  for (const s of pack.sprites) {
    const hdUrl = HD_WEBP_CACHE.get(s.id);
    map[s.id] = hdUrl ? { ...s, dataUrl: hdUrl } : s;
  }
  return map;
}
