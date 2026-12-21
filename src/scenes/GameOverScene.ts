import Phaser from 'phaser';
import { createButton } from '@/ui/Button';

const FONT = '"Press Start 2P", monospace';

export interface GameOverData {
  mangoes: number;
  distanceMeters: number;
  bestDistanceMeters: number;
  isNewBestDistance: boolean;
}

/**
 * Overlay shown on top of a frozen GameScene when a run ends. Launched
 * (not started) so the scene underneath stays visible but paused.
 */
export class GameOverScene extends Phaser.Scene {
  private payload!: GameOverData;

  constructor() {
    super('GameOver');
  }

  init(payload: GameOverData): void {
    this.payload = payload;
  }

  create(): void {
    this.buildUi();
    this.scale.on('resize', () => {
      this.children.removeAll(true);
      this.buildUi();
    });
  }

  private buildUi(): void {
    const { width, height } = this.scale;

    const dim = this.add.graphics();
    dim.fillStyle(0x0c1a2b, 0.55);
    dim.fillRect(0, 0, width, height);

    const panelWidth = Math.min(420, width * 0.86);
    const panelHeight = Math.min(360, height * 0.8);
    const panel = this.add.graphics();
    panel.fillStyle(0xfff3c4, 0.97);
    panel.fillRoundedRect(
      width / 2 - panelWidth / 2,
      height / 2 - panelHeight / 2,
      panelWidth,
      panelHeight,
      18,
    );
    panel.lineStyle(4, 0x2b1608, 1);
    panel.strokeRoundedRect(
      width / 2 - panelWidth / 2,
      height / 2 - panelHeight / 2,
      panelWidth,
      panelHeight,
      18,
    );

    const top = height / 2 - panelHeight / 2;

    this.add
      .text(width / 2, top + 36, this.payload.isNewBestDistance ? 'NEW BEST!' : 'RUN OVER', {
        fontFamily: FONT,
        fontSize: '18px',
        color: this.payload.isNewBestDistance ? '#e8512b' : '#2b1608',
      })
      .setOrigin(0.5);

    const lines = [
      `Mangoes collected: ${this.payload.mangoes}`,
      `Distance: ${Math.floor(this.payload.distanceMeters)} m`,
      `Best distance: ${Math.floor(this.payload.bestDistanceMeters)} m`,
    ];
    lines.forEach((line, i) => {
      this.add
        .text(width / 2, top + 92 + i * 30, line, {
          fontFamily: FONT,
          fontSize: '12px',
          color: '#2b1608',
        })
        .setOrigin(0.5);
    });

    createButton(this, width / 2, top + panelHeight - 60, 'PLAY AGAIN', () => {
      this.scene.stop('Game');
      this.scene.stop('GameOver');
      this.scene.start('Game');
    });
  }
}
