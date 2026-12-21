import type Phaser from 'phaser';
import { IMAGE_KEYS } from '@/config/AssetConfig';

const FONT = '"Press Start 2P", monospace';

/**
 * Gameplay HUD: mango counter, distance readout, pause and mute buttons.
 * Plain Phaser Text/Graphics (no DOM) so it shares the same pixel-perfect
 * rendering pipeline as the rest of the game.
 */
export class Hud {
  private scene: Phaser.Scene;
  private mangoIcon: Phaser.GameObjects.Image;
  private mangoText: Phaser.GameObjects.Text;
  private distanceText: Phaser.GameObjects.Text;
  private pauseButton: Phaser.GameObjects.Container;
  private muteButton: Phaser.GameObjects.Container;
  private muteIcon: Phaser.GameObjects.Text;
  private panel: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    callbacks: { onPause: () => void; onToggleMute: () => boolean | void },
    initiallyMuted: boolean,
  ) {
    this.scene = scene;

    this.panel = scene.add.graphics().setDepth(200);

    this.mangoIcon = this.scene.add.image(0, 0, IMAGE_KEYS.mango).setScale(1.4).setDepth(201);
    this.mangoText = scene.add
      .text(0, 0, '0', { fontFamily: FONT, fontSize: '18px', color: '#fff3c4' })
      .setOrigin(0, 0.5)
      .setDepth(201);

    this.distanceText = scene.add
      .text(0, 0, '0 m', { fontFamily: FONT, fontSize: '14px', color: '#ffffff' })
      .setOrigin(0, 0.5)
      .setDepth(201);

    this.pauseButton = this.createIconButton('II', () => callbacks.onPause());
    this.muteIcon = scene.add
      .text(0, 0, initiallyMuted ? 'MUTE' : 'SND', {
        fontFamily: FONT,
        fontSize: '10px',
        color: '#2b1608',
      })
      .setOrigin(0.5)
      .setDepth(203);
    this.muteButton = this.createIconButton('', () => {
      const muted = callbacks.onToggleMute();
      this.muteIcon.setText(muted ? 'MUTE' : 'SND');
    });
    this.muteButton.add(this.muteIcon);
  }

  private createIconButton(label: string, onClick: () => void): Phaser.GameObjects.Container {
    const container = this.scene.add.container(0, 0).setDepth(202);
    const bg = this.scene.add.graphics();
    bg.fillStyle(0xfff3c4, 0.95);
    bg.fillRoundedRect(-24, -24, 48, 48, 10);
    bg.lineStyle(2, 0x2b1608, 0.8);
    bg.strokeRoundedRect(-24, -24, 48, 48, 10);
    container.add(bg);

    if (label) {
      const text = this.scene.add
        .text(0, 0, label, { fontFamily: FONT, fontSize: '14px', color: '#2b1608' })
        .setOrigin(0.5);
      container.add(text);
    }

    container.setSize(48, 48);
    container.setInteractive({ useHandCursor: true });
    container.on('pointerdown', () => container.setScale(0.92));
    container.on('pointerup', () => {
      container.setScale(1);
      onClick();
    });
    return container;
  }

  /** Bounding boxes (in screen space) that should NOT register as a jump tap. */
  getBlockedZones(): Phaser.Geom.Rectangle[] {
    return [this.pauseButton.getBounds(), this.muteButton.getBounds()];
  }

  layout(viewportWidth: number): void {
    const margin = 20;
    this.panel.clear();
    this.panel.fillStyle(0x000000, 0.28);
    this.panel.fillRoundedRect(margin - 12, margin - 10, 230, 76, 12);

    this.mangoIcon.setPosition(margin + 14, margin + 16);
    this.mangoText.setPosition(margin + 44, margin + 16);
    this.distanceText.setPosition(margin + 4, margin + 46);
    this.pauseButton.setPosition(viewportWidth - margin - 24, margin + 24);
    this.muteButton.setPosition(viewportWidth - margin - 84, margin + 24);
  }

  setMangoCount(count: number): void {
    this.mangoText.setText(String(count));
  }

  setDistanceMeters(meters: number): void {
    this.distanceText.setText(`${Math.floor(meters)} m`);
  }

  setPauseIcon(paused: boolean): void {
    const text = this.pauseButton.getAt(1) as Phaser.GameObjects.Text | undefined;
    text?.setText(paused ? '>' : 'II');
  }

  destroy(): void {
    this.panel.destroy();
    this.mangoIcon.destroy();
    this.mangoText.destroy();
    this.distanceText.destroy();
    this.pauseButton.destroy();
    this.muteButton.destroy();
  }
}
