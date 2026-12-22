import type Phaser from 'phaser';
import { TERRAIN_INDEX_KEY } from '@/config/AssetConfig';

export interface TerrainTile {
  id: number;
  name: string;
  category: 'terrain' | 'platform' | 'obstacle' | 'decoration';
  row: number;
  column: number;
  widthInTiles: number;
  heightInTiles: number;
  collision: {
    top?: number;
    solid?: boolean;
    oneWay?: boolean;
    /** [left, top, rightExclusive, bottomExclusive], local to the 32x32 cell. */
    bounds?: [number, number, number, number];
  } | null;
}

interface TerrainIndexJson {
  tiles: TerrainTile[];
}

/** Single-tile obstacles only — `wide_boulder`/`wide_log` span two grid
 * cells and would need a composited multi-frame texture, which isn't
 * worth the complexity for two extra variants out of twelve. */
const OBSTACLE_NAMES = [
  'rock_small',
  'rock_small_alt',
  'boulder',
  'boulder_alt',
  'fallen_branch',
  'fallen_branch_alt',
  'stump',
  'stump_alt',
  'arching_root',
  'arching_root_alt',
  'fallen_log',
  'fallen_log_alt',
] as const;

export type ObstacleTileName = (typeof OBSTACLE_NAMES)[number];

/** Parsed once per page load and reused — the JSON itself lives in
 * Phaser's (also page-lifetime) cache, so this just avoids rebuilding the
 * lookup Map on every scene restart. */
let tilesByName: Map<string, TerrainTile> | null = null;

function ensureLoaded(scene: Phaser.Scene): Map<string, TerrainTile> {
  if (tilesByName) return tilesByName;
  const data = scene.cache.json.get(TERRAIN_INDEX_KEY) as TerrainIndexJson;
  tilesByName = new Map(data.tiles.map((tile) => [tile.name, tile]));
  return tilesByName;
}

export function getTerrainTile(scene: Phaser.Scene, name: string): TerrainTile {
  const tile = ensureLoaded(scene).get(name);
  if (!tile)
    throw new Error(`Unknown terrain tile: "${name}" (check mango-forest-tile-index.json)`);
  return tile;
}

export function getObstacleTileNames(): readonly ObstacleTileName[] {
  return OBSTACLE_NAMES;
}

export function getDecorationTileNames(scene: Phaser.Scene): string[] {
  return Array.from(ensureLoaded(scene).values())
    .filter((tile) => tile.category === 'decoration')
    .map((tile) => tile.name);
}
