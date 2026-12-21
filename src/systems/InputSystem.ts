import Phaser from 'phaser';

/**
 * Normalizes "jump" input across desktop (Space / W / Up) and mobile (tap
 * anywhere in the gameplay area) into two events: 'jumpdown' and 'jumpup'.
 * Keeping this separate from Corgi means the player entity never needs to
 * know whether a jump came from a keyboard or a touchscreen.
 */
export class InputSystem extends Phaser.Events.EventEmitter {
  private isBlocked: (x: number, y: number) => boolean;

  constructor(scene: Phaser.Scene, isBlocked: (x: number, y: number) => boolean = () => false) {
    super();
    this.isBlocked = isBlocked;

    const keyboard = scene.input.keyboard;
    if (keyboard) {
      const keys = [
        keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
      ];
      for (const key of keys) {
        key.on('down', () => this.emit('jumpdown'));
        key.on('up', () => this.emit('jumpup'));
      }
    }

    scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.isBlocked(pointer.x, pointer.y)) return;
      this.emit('jumpdown');
    });
    scene.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (this.isBlocked(pointer.x, pointer.y)) return;
      this.emit('jumpup');
    });
  }
}
