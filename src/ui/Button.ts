import type Phaser from 'phaser';

export interface ButtonOptions {
  width?: number;
  height?: number;
  fontSize?: string;
  fillColor?: number;
  hoverColor?: number;
  textColor?: string;
}

/**
 * A small pixel-styled rounded button built from Graphics + BitmapText-ish
 * Text (no image assets needed), reused across the menu, HUD and
 * game-over screens for a consistent, minimal UI language.
 */
export function createButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  options: ButtonOptions = {},
): Phaser.GameObjects.Container {
  const width = options.width ?? 220;
  const height = options.height ?? 64;
  const fillColor = options.fillColor ?? 0xff8c3b;
  const hoverColor = options.hoverColor ?? 0xffa75c;
  const textColor = options.textColor ?? '#2b1608';
  const fontSize = options.fontSize ?? '16px';

  const container = scene.add.container(x, y);
  const bg = scene.add.graphics();

  const draw = (color: number): void => {
    bg.clear();
    bg.fillStyle(0x2b1608, 0.9);
    bg.fillRoundedRect(-width / 2, -height / 2 + 4, width, height, 14);
    bg.fillStyle(color, 1);
    bg.fillRoundedRect(-width / 2, -height / 2, width, height, 14);
    bg.lineStyle(3, 0x2b1608, 1);
    bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 14);
  };
  draw(fillColor);

  const text = scene.add
    .text(0, 0, label, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize,
      color: textColor,
      align: 'center',
    })
    .setOrigin(0.5);

  container.add([bg, text]);
  container.setSize(width, height);
  container.setInteractive({ useHandCursor: true });

  container.on('pointerover', () => draw(hoverColor));
  container.on('pointerout', () => draw(fillColor));
  container.on('pointerdown', () => container.setScale(0.96));
  container.on('pointerup', () => {
    container.setScale(1);
    onClick();
  });

  return container;
}
