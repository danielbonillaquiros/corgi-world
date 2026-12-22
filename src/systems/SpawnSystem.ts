import type Phaser from 'phaser';
import { Mango } from '@/entities/Mango';
import { Obstacle } from '@/entities/Obstacle';
import { Decoration } from '@/entities/Decoration';
import { IMAGE_KEYS } from '@/config/AssetConfig';
import { DIFFICULTY, FORMATIONS, SPAWN, TERRAIN } from '@/config/GameConfig';
import { computeJumpProfile } from '@/utils/jumpMath';
import {
  getObstacleTileNames,
  getDecorationTileNames,
  getTerrainTile,
} from '@/systems/TerrainIndex';
import type { Rng } from '@/utils/rng';
import type { DifficultyTier } from '@/types';
import {
  lineFormation,
  clusterFormation,
  fullJumpArcFormation,
  shortHopWaveFormation,
  aboveObstacleFormation,
  type Formation,
} from '@/systems/formations';

const RECYCLE_MARGIN = 160;
const OBSTACLE_VARIANTS = getObstacleTileNames();

function obtain<T extends { isActive: boolean }>(pool: T[], create: () => T): T {
  for (const item of pool) {
    if (!item.isActive) return item;
  }
  const item = create();
  pool.push(item);
  return item;
}

/**
 * Procedurally generates everything on the ground ahead of the player:
 * obstacles, mango formations and decorations. Generation runs a fixed
 * distance ahead of the visible frontier (not "every frame from
 * scratch") and recycles anything that scrolls fully off-screen, keeping
 * memory flat over long sessions.
 *
 * Fairness is enforced structurally: the gap after every pattern is at
 * least as large as the horizontal distance a full jump covers at the
 * current speed (with a safety margin), so no generated sequence can ever
 * demand an impossible jump.
 */
export class SpawnSystem {
  private scene: Phaser.Scene;
  private rng: Rng;
  private groundY = 0;
  private viewportWidth = 0;

  private mangoes: Mango[] = [];
  private obstacles: Obstacle[] = [];
  private decorations: Decoration[] = [];

  private spawnCursorWorld = 0;
  private decorationNames: string[] = [];

  constructor(scene: Phaser.Scene, rng: Rng) {
    this.scene = scene;
    this.rng = rng;
    this.decorationNames = getDecorationTileNames(scene);
  }

  /** @param playerScreenX Corgi's fixed on-screen x — the grace runway is
   * measured from here, not from the left edge of the viewport, since the
   * player sits roughly a third of the way across the screen. */
  reset(groundY: number, viewportWidth: number, playerScreenX: number): void {
    this.groundY = groundY;
    this.viewportWidth = viewportWidth;
    this.spawnCursorWorld = playerScreenX + SPAWN.startGraceDistance;
    for (const m of this.mangoes) m.recycle();
    for (const o of this.obstacles) o.recycle();
    for (const d of this.decorations) d.recycle();
  }

  setViewportWidth(width: number): void {
    this.viewportWidth = width;
  }

  /** Moves every already-spawned object by `deltaY` and updates the ground
   * line, so a viewport resize (e.g. a phone rotating) shifts obstacles and
   * mangoes along with the ground instead of leaving them floating at
   * their old height. */
  setGroundY(groundY: number): void {
    const deltaY = groundY - this.groundY;
    this.groundY = groundY;
    if (deltaY === 0) return;

    for (const m of this.mangoes) {
      if (m.isActive) m.y += deltaY;
    }
    for (const o of this.obstacles) {
      if (o.isActive) o.y += deltaY;
    }
    for (const d of this.decorations) {
      if (d.isActive) d.y += deltaY;
    }
  }

  getMangoes(): Mango[] {
    return this.mangoes;
  }

  getObstacles(): Obstacle[] {
    return this.obstacles;
  }

  update(deltaMs: number, distancePx: number, scrollSpeed: number, tier: DifficultyTier): void {
    this.syncVelocities(scrollSpeed);
    this.moveDecorations(deltaMs, scrollSpeed);
    this.recycleOffscreen();
    this.generateAhead(distancePx, scrollSpeed, tier);
  }

  private syncVelocities(scrollSpeed: number): void {
    for (const m of this.mangoes) {
      if (!m.isActive) continue;
      (m.body as Phaser.Physics.Arcade.Body).setVelocityX(-scrollSpeed);
    }
    for (const o of this.obstacles) {
      if (!o.isActive) continue;
      (o.body as Phaser.Physics.Arcade.Body).setVelocityX(-scrollSpeed);
    }
  }

  private moveDecorations(deltaMs: number, scrollSpeed: number): void {
    const dx = (scrollSpeed * deltaMs) / 1000;
    for (const d of this.decorations) {
      if (!d.isActive) continue;
      d.x -= dx;
    }
  }

  private recycleOffscreen(): void {
    for (const m of this.mangoes) {
      if (m.isActive && m.x < -RECYCLE_MARGIN) m.recycle();
    }
    for (const o of this.obstacles) {
      if (o.isActive && o.x < -RECYCLE_MARGIN) o.recycle();
    }
    for (const d of this.decorations) {
      if (d.isActive && d.x < -RECYCLE_MARGIN) d.recycle();
    }
  }

  private generateAhead(distancePx: number, scrollSpeed: number, tier: DifficultyTier): void {
    const frontier = distancePx + this.viewportWidth + SPAWN.lookaheadPadding;
    let guard = 0;
    while (this.spawnCursorWorld < frontier && guard < 64) {
      guard += 1;
      const screenX = this.spawnCursorWorld - distancePx;
      const width = this.spawnPattern(screenX, scrollSpeed, tier);
      const minGapPx = this.computeMinGapPx(scrollSpeed, tier);
      const extraGap = minGapPx + this.rng.float(0, minGapPx * 0.5);
      this.spawnCursorWorld += width + extraGap;
    }
  }

  private computeMinGapPx(scrollSpeed: number, tier: DifficultyTier): number {
    const jumpClearancePx = scrollSpeed * computeJumpProfile(1).totalAirTimeSec;
    const reactionPx = scrollSpeed * (tier.minGapMs / 1000);
    return Math.max(jumpClearancePx * DIFFICULTY.gapSafetyMultiplier, reactionPx);
  }

  /** Spawns one pattern at `screenX` and returns the horizontal width it occupies. */
  private spawnPattern(screenX: number, scrollSpeed: number, tier: DifficultyTier): number {
    const kind = this.rng.weighted([
      ['mango', SPAWN.mangoFormationWeight],
      ['obstacle', SPAWN.obstacleWeight],
      ['decoration', SPAWN.decorationWeight],
      ['empty', SPAWN.emptyWeight],
    ] as const);

    switch (kind) {
      case 'mango':
        return this.spawnMangoFormation(screenX, scrollSpeed, tier);
      case 'obstacle':
        return this.spawnObstacle(screenX, scrollSpeed, tier);
      case 'decoration':
        return this.spawnDecoration(screenX);
      case 'empty':
      default:
        return this.rng.int(80, 220);
    }
  }

  private spawnMangoFormation(screenX: number, scrollSpeed: number, tier: DifficultyTier): number {
    const choices: Array<() => Formation> = [
      () =>
        lineFormation(
          this.rng.int(FORMATIONS.lineCountMin, FORMATIONS.lineCountMax),
          FORMATIONS.lineSpacing,
        ),
      () => clusterFormation(this.rng),
    ];
    if (tier.allowAerialFormations) {
      choices.push(() => fullJumpArcFormation(scrollSpeed));
      choices.push(() => shortHopWaveFormation(scrollSpeed));
    }
    const formation = this.rng.pick(choices)();
    this.placeMangoes(formation, screenX);
    return formation.width;
  }

  private placeMangoes(formation: Formation, screenX: number): void {
    for (const point of formation.points) {
      const mango = obtain(this.mangoes, () => new Mango(this.scene, 0, 0));
      mango.activate(screenX + point.x, this.groundY - point.height);
    }
  }

  private spawnObstacle(screenX: number, scrollSpeed: number, tier: DifficultyTier): number {
    const spawnOne = (x: number): number => {
      const variant = this.rng.pick(OBSTACLE_VARIANTS);
      const obstacle = obtain(this.obstacles, () => new Obstacle(this.scene, 0, 0));
      obstacle.activate(x, this.groundY, variant);
      return obstacle.displayWidth;
    };

    const firstWidth = spawnOne(screenX);
    let totalWidth = firstWidth;

    if (tier.allowDoubleObstacles && this.rng.bool(0.4)) {
      const secondX = screenX + firstWidth + FORMATIONS.doubleObstacleGap;
      const secondWidth = spawnOne(secondX);
      totalWidth = firstWidth + FORMATIONS.doubleObstacleGap + secondWidth;
    }

    if (this.rng.bool(0.45)) {
      const formation = aboveObstacleFormation(totalWidth, scrollSpeed);
      this.placeMangoes(formation, screenX);
    }

    return totalWidth;
  }

  private spawnDecoration(screenX: number): number {
    const count = this.rng.int(1, 3);
    let cursor = screenX;
    for (let i = 0; i < count; i++) {
      const name = this.rng.pick(this.decorationNames);
      const tile = getTerrainTile(this.scene, name);
      const scale =
        TERRAIN.scale *
        this.rng.float(FORMATIONS.decorationScaleMin, FORMATIONS.decorationScaleMax);
      const decoration = obtain(
        this.decorations,
        () => new Decoration(this.scene, 0, 0, IMAGE_KEYS.terrainTileset, tile.id),
      );
      decoration.activate(cursor, this.groundY, IMAGE_KEYS.terrainTileset, tile.id, scale);
      cursor += this.rng.int(40, 70);
    }
    return cursor - screenX;
  }
}
