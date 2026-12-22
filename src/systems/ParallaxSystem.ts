import type Phaser from 'phaser';
import { IMAGE_KEYS } from '@/config/AssetConfig';
import { PARALLAX, TERRAIN } from '@/config/GameConfig';

type AnchorMode = 'bottom' | 'top-fill';

interface LayerSpec {
  key: string;
  scrollFactor: number;
  depth: number;
  anchor: AnchorMode;
  /** 'bottom' anchor: target display height as a fraction of viewport height. */
  heightRatio?: number;
  /** Extra offset in px applied after anchoring (positive = further down). */
  anchorOffset?: number;
  /** 'top-fill' anchor only: fixed horizontal zoom for the repeating tile,
   * independent of viewport height (the band's height is stretched to
   * exactly fill the ground area instead). */
  pixelScaleX?: number;
  tint?: number;
  /** Source art isn't pixel-perfect seamless; alternate flipped copies to
   * hide the seam instead of risking a visible hard edge every loop. */
  mirrorTile?: boolean;
}

/**
 * One horizontally-tiling background band. Manages a strip of Image game
 * objects wide enough to always cover the viewport (plus one spare tile),
 * recycling tiles from the trailing edge to the leading edge as they
 * scroll off-screen. This avoids relying on native texture-wrap tiling
 * (TileSprite), which would expose the seam in art that wasn't authored
 * as a perfect loop.
 */
class ParallaxLayer {
  private scene: Phaser.Scene;
  private spec: LayerSpec;
  private tiles: Phaser.GameObjects.Image[] = [];
  private tileDisplayWidth = 0;
  private tileDisplayHeight = 0;

  constructor(scene: Phaser.Scene, spec: LayerSpec) {
    this.scene = scene;
    this.spec = spec;
  }

  resize(viewportWidth: number, viewportHeight: number, groundY: number): void {
    const source = this.scene.textures.get(this.spec.key).getSourceImage();
    const srcW = source.width;
    const srcH = source.height;

    let anchorY: number;
    const originY = this.spec.anchor === 'bottom' ? 1 : 0;

    if (this.spec.anchor === 'bottom') {
      this.tileDisplayHeight = viewportHeight * (this.spec.heightRatio ?? 1);
      const scale = this.tileDisplayHeight / srcH;
      this.tileDisplayWidth = srcW * scale;
      anchorY = groundY + (this.spec.anchorOffset ?? 0);
    } else {
      // top-fill: stretch vertically to exactly cover ground-to-bottom,
      // keep horizontal zoom independent so the tile pattern stays legible.
      const overlap = this.spec.anchorOffset ?? 0;
      this.tileDisplayHeight = viewportHeight - groundY + overlap;
      this.tileDisplayWidth = srcW * (this.spec.pixelScaleX ?? 1);
      anchorY = groundY - overlap;
    }

    const tilesNeeded = Math.max(1, Math.ceil(viewportWidth / this.tileDisplayWidth) + 2);

    while (this.tiles.length < tilesNeeded) {
      const img = this.scene.add.image(0, 0, this.spec.key);
      img.setOrigin(0, originY);
      img.setDepth(this.spec.depth);
      if (this.spec.tint !== undefined) img.setTint(this.spec.tint);
      this.tiles.push(img);
    }
    while (this.tiles.length > tilesNeeded) {
      this.tiles.pop()?.destroy();
    }

    this.tiles.forEach((tile, i) => {
      tile.setDisplaySize(this.tileDisplayWidth, this.tileDisplayHeight);
      tile.setPosition(i * this.tileDisplayWidth, anchorY);
      tile.setFlipX(this.spec.mirrorTile ? i % 2 === 1 : false);
    });
  }

  update(scrollDeltaPx: number): void {
    if (this.tiles.length === 0) return;
    const move = scrollDeltaPx * this.spec.scrollFactor;
    if (move === 0) return;

    for (const tile of this.tiles) {
      tile.x -= move;
    }

    let rightmost = this.tiles[0];
    for (const tile of this.tiles) {
      if (tile.x > rightmost.x) rightmost = tile;
    }
    for (const tile of this.tiles) {
      if (tile.x + this.tileDisplayWidth < 0) {
        tile.x = rightmost.x + this.tileDisplayWidth;
        rightmost = tile;
      }
    }
  }

  destroy(): void {
    this.tiles.forEach((t) => t.destroy());
    this.tiles = [];
  }
}

/**
 * Owns every background band and the static sky backdrop, and drives them
 * all from a single scroll delta per frame. Relative speeds come from
 * PARALLAX.layers so the whole look can be retuned without touching this
 * class. "Distant forest" has no dedicated art of its own; it reuses the
 * mango-forest mid-layer texture at a cooler tint, smaller scale and
 * slower factor to read as a hazier, further-back silhouette (a standard
 * parallax trick) until a bespoke asset exists.
 */
export class ParallaxSystem {
  private sky: Phaser.GameObjects.Image;
  private layers: ParallaxLayer[];

  constructor(scene: Phaser.Scene) {
    this.sky = scene.add.image(0, 0, IMAGE_KEYS.skyGradient);
    this.sky.setOrigin(0, 0);
    this.sky.setDepth(-100);

    this.layers = [
      new ParallaxLayer(scene, {
        key: IMAGE_KEYS.distantLandscape,
        scrollFactor: PARALLAX.layers.distantLandscape,
        depth: -90,
        anchor: 'bottom',
        heightRatio: 0.98,
        anchorOffset: 46,
      }),
      new ParallaxLayer(scene, {
        key: IMAGE_KEYS.middleForest,
        scrollFactor: PARALLAX.layers.distantForest,
        depth: -80,
        anchor: 'bottom',
        heightRatio: 0.56,
        anchorOffset: 30,
        tint: 0x9fc6c2,
        mirrorTile: true,
      }),
      new ParallaxLayer(scene, {
        key: IMAGE_KEYS.middleForest,
        scrollFactor: PARALLAX.layers.middleForest,
        depth: -70,
        anchor: 'bottom',
        heightRatio: 0.66,
        anchorOffset: 18,
        mirrorTile: true,
      }),
      new ParallaxLayer(scene, {
        key: IMAGE_KEYS.foregroundVegetation,
        scrollFactor: PARALLAX.layers.foregroundVegetation,
        depth: -40,
        anchor: 'bottom',
        heightRatio: 0.34,
        anchorOffset: 10,
        mirrorTile: true,
      }),
      new ParallaxLayer(scene, {
        key: IMAGE_KEYS.groundTile,
        scrollFactor: PARALLAX.layers.ground,
        depth: -35,
        anchor: 'top-fill',
        anchorOffset: 4,
        // Same scale as obstacles/decorations so the tile-based world
        // reads as one consistent "zoom level" rather than a chunky
        // ground under more finely-detailed props.
        pixelScaleX: TERRAIN.scale,
      }),
    ];
  }

  resize(viewportWidth: number, viewportHeight: number, groundY: number): void {
    this.sky.setDisplaySize(viewportWidth, viewportHeight);
    for (const layer of this.layers) {
      layer.resize(viewportWidth, viewportHeight, groundY);
    }
  }

  /** @param scrollDeltaPx World-space pixels the run has advanced this frame. */
  update(scrollDeltaPx: number): void {
    for (const layer of this.layers) {
      layer.update(scrollDeltaPx);
    }
  }

  destroy(): void {
    this.sky.destroy();
    for (const layer of this.layers) layer.destroy();
    this.layers = [];
  }
}
