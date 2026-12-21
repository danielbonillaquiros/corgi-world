import Phaser from 'phaser';
import { IMAGE_KEYS, CORGI_ANIMATIONS } from '@/config/AssetConfig';
import { SaveSystem } from '@/systems/SaveSystem';
import { createButton } from '@/ui/Button';

const FONT = '"Press Start 2P", monospace';

export class MenuScene extends Phaser.Scene {
  private corgiPreview?: Phaser.GameObjects.Sprite;

  constructor() {
    super('Menu');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#8fd7fd');
    this.buildBackdrop();
    this.layout();
    this.scale.on('resize', () => this.layout());
  }

  private buildBackdrop(): void {
    const sky = this.add.image(0, 0, IMAGE_KEYS.skyGradient).setOrigin(0, 0);
    const landscape = this.add.image(0, 0, IMAGE_KEYS.distantLandscape).setOrigin(0.5, 1);
    const forest = this.add.image(0, 0, IMAGE_KEYS.middleForest).setOrigin(0.5, 1);
    this.registerResizable(sky, landscape, forest);

    if (!this.anims.exists('corgi-idle')) {
      this.anims.create({
        key: 'corgi-idle',
        frames: CORGI_ANIMATIONS.idle.frames.map((frame) => ({ key: IMAGE_KEYS.corgi, frame })),
        frameRate: CORGI_ANIMATIONS.idle.frameRate,
        repeat: -1,
      });
    }
    this.corgiPreview = this.add.sprite(0, 0, IMAGE_KEYS.corgi).setOrigin(0.5, 1);
    this.corgiPreview.play('corgi-idle');
  }

  private resizables: Array<{
    img: Phaser.GameObjects.Image;
    kind: 'sky' | 'landscape' | 'forest';
  }> = [];

  private registerResizable(
    sky: Phaser.GameObjects.Image,
    landscape: Phaser.GameObjects.Image,
    forest: Phaser.GameObjects.Image,
  ): void {
    this.resizables = [
      { img: sky, kind: 'sky' },
      { img: landscape, kind: 'landscape' },
      { img: forest, kind: 'forest' },
    ];
  }

  private layout(): void {
    const { width, height } = this.scale;

    for (const { img, kind } of this.resizables) {
      if (kind === 'sky') {
        img.setDisplaySize(width, height);
        img.setPosition(0, 0);
        continue;
      }
      const ratio = kind === 'landscape' ? 0.98 : 0.6;
      const source = this.textures.get(img.texture.key).getSourceImage();
      const displayHeight = height * ratio;
      const scale = displayHeight / source.height;
      img.setDisplaySize(source.width * scale, displayHeight);
      img.setPosition(width / 2, height);
    }

    // Scale with viewport height (not a fixed constant) so the mascot never
    // dwarfs the title/hint text on short viewports (e.g. phones in
    // landscape), and sits anchored to the bottom regardless of size.
    const corgiScale = Phaser.Math.Clamp(height / 320, 1, 3);
    this.corgiPreview?.setScale(corgiScale);
    this.corgiPreview?.setPosition(width / 2, height - 24);

    this.children.getAll('name', 'menu-ui').forEach((c) => c.destroy());
    this.buildUi(width, height);
  }

  private buildUi(width: number, height: number): void {
    this.add
      .text(width / 2, height * 0.2, 'CORGI WORLD', {
        fontFamily: FONT,
        fontSize: `${Math.max(22, Math.min(40, width * 0.06))}px`,
        color: '#ffffff',
        stroke: '#2b1608',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setName('menu-ui');

    const best = SaveSystem.load().bestDistanceMeters;
    this.add
      .text(width / 2, height * 0.32, `Best distance: ${Math.floor(best)} m`, {
        fontFamily: FONT,
        fontSize: '13px',
        color: '#2b1608',
      })
      .setOrigin(0.5)
      .setName('menu-ui');

    createButton(this, width / 2, height * 0.62, 'PLAY', () => {
      this.scene.start('Game');
    }).setName('menu-ui');

    this.add
      .text(width / 2, height * 0.74, 'Space / Tap to jump', {
        fontFamily: FONT,
        fontSize: '10px',
        color: '#fff3c4',
        backgroundColor: '#2b1608',
        padding: { x: 8, y: 5 },
      })
      .setOrigin(0.5)
      .setAlpha(0.85)
      .setName('menu-ui');
  }
}
