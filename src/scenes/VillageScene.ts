import Phaser from 'phaser';
import { PHYSICS } from '@/config/GameConfig';

const TILE = 32;

/**
 * Development/integration scene for Corgi Village (Phase 2A). Loads the
 * handcrafted tilemap produced by corgi_village/scripts/ directly from its
 * Tiled JSON export, builds real Arcade collision from the map's own
 * per-tile `collisionType` properties (not hand-placed rectangles), and
 * gives the existing corgi a free-roam walk/jump controller so the map's
 * traversal claims can actually be exercised in a browser — this is the
 * "load the runtime map into an integration scene and test camera
 * movement, collisions and traversal" step from the village brief, not a
 * replacement for the endless runner.
 */
export class VillageScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    w: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
  };
  private platformLayers: Phaser.Tilemaps.TilemapLayer[] = [];
  private ladderZones: Phaser.GameObjects.Zone[] = [];
  private onLadder = false;
  private timeSinceGrounded = Infinity;
  private timeSinceJumpPressed = Infinity;
  private debugText!: Phaser.GameObjects.Text;

  constructor() {
    super('Village');
  }

  preload(): void {
    this.load.tilemapTiledJSON('corgi_village', 'village/corgi_village.json');

    // Construction/trees are only ever drawn via Phaser's own tilemap layer
    // system (map.createLayer), which slices them using the tilemap's own
    // tileset metadata regardless of load type — plain images are correct
    // there. Props/buildings/landmark are instead drawn manually as object
    // sprites (gid tile-objects), so *they* must be loaded as spritesheets
    // or every placement would show the entire sheet instead of one frame.
    this.load.image(
      'village_construction',
      'assets/terrain/corgi-village-construction-tileset.png',
    );
    this.load.image('village_trees', 'assets/terrain/corgi-village-giant-mango-tree-tileset.png');
    this.load.spritesheet('village_props', 'assets/terrain/corgi-village-props.png', {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet('village_buildings', 'assets/terrain/corgi-village-buildings.png', {
      frameWidth: 192,
      frameHeight: 192,
    });
    this.load.spritesheet('village_landmark', 'assets/terrain/corgi-world-great-mango-tree.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.image('village_far_bg', 'assets/backgrounds/corgi-village-far-background.png');
    this.load.image('village_mid_bg', 'assets/backgrounds/corgi-village-middle-background.png');
    this.load.image('village_depth_bg', 'assets/backgrounds/corgi-village-depth-gradient.png');

    this.load.spritesheet('village_corgi', 'assets/characters/corgi-spritesheet-aligned.png', {
      frameWidth: 181,
      frameHeight: 181,
    });
    this.load.spritesheet('oscar', 'assets/characters/oscar-spritesheet.png', {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet('npc_merchant', 'assets/characters/corgi-npc-merchant-spritesheet.png', {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet('npc_inventor', 'assets/characters/corgi-npc-inventor-spritesheet.png', {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet(
      'npc_caretaker',
      'assets/characters/corgi-npc-caretaker-spritesheet.png',
      {
        frameWidth: 64,
        frameHeight: 64,
      },
    );
  }

  create(): void {
    const map = this.make.tilemap({ key: 'corgi_village' });

    const worldW = map.widthInPixels;
    const worldH = map.heightInPixels;

    // Background image layers (depth gradient -> far -> mid), drawn once,
    // not scrolling with parallax here since this is a verification pass,
    // not final art direction.
    this.add.tileSprite(0, 0, worldW, worldH, 'village_depth_bg').setOrigin(0, 0).setDepth(-100);
    this.add.tileSprite(0, 0, worldW, 256, 'village_far_bg').setOrigin(0, 0).setDepth(-90);
    this.add
      .tileSprite(0, TILE * 4, worldW, 256, 'village_mid_bg')
      .setOrigin(0, 0)
      .setDepth(-80)
      .setAlpha(0.95);

    const tilesets = [
      map.addTilesetImage('village_construction', 'village_construction')!,
      map.addTilesetImage('village_trees', 'village_trees')!,
      map.addTilesetImage('village_props', 'village_props')!,
      map.addTilesetImage('village_buildings', 'village_buildings')!,
      map.addTilesetImage('village_landmark', 'village_landmark')!,
    ];

    const visualOrder = [
      'tree_trunks',
      'rear_branches',
      'rear_vegetation',
      'structural_supports',
      'walkable_platforms',
      'bridges_stairways',
      'foreground_foliage',
    ];
    const createdLayers: Record<string, Phaser.Tilemaps.TilemapLayer> = {};
    visualOrder.forEach((name, i) => {
      const layer = map.createLayer(name, tilesets, 0, 0);
      if (layer) {
        layer.setDepth(-50 + i * 5);
        createdLayers[name] = layer;
      }
    });

    // Collision: any tile whose custom property collisionType is oneWay or
    // steps becomes a one-way (land-on-top-only) platform; this is derived
    // directly from the map's own per-tile metadata, not hardcoded here.
    for (const name of ['walkable_platforms', 'bridges_stairways']) {
      const layer = createdLayers[name];
      if (!layer) continue;
      layer.setCollisionByProperty({ collisionType: 'oneWay' });
      layer.setCollisionByProperty({ collisionType: 'steps' }, true);
      layer.forEachTile((tile) => {
        if (tile.properties && (tile.properties as Record<string, unknown>).collisionType) {
          tile.collideUp = true;
          tile.collideDown = false;
          tile.collideLeft = false;
          tile.collideRight = false;
        }
      });
      this.platformLayers.push(layer);
    }

    // Buildings + landmark (gid tile-objects) + environmental props. Each
    // gid resolves to (spritesheet key, local frame) — these three sheets
    // are loaded as spritesheets specifically so a single frame can be
    // cropped per placement instead of drawing the whole sheet.
    const buildingsLayer = map.getObjectLayer('buildings');
    buildingsLayer?.objects.forEach((obj) => {
      if (!obj.gid) return;
      const { key, frame } = this.gidToFrame(map, obj.gid);
      this.add.image(obj.x!, obj.y!, key, frame).setOrigin(0, 1);
    });
    const propsLayer = map.getObjectLayer('environmental_props');
    propsLayer?.objects.forEach((obj) => {
      if (!obj.gid) return;
      const { key, frame } = this.gidToFrame(map, obj.gid);
      this.add.image(obj.x!, obj.y!, key, frame).setOrigin(0, 1).setDepth(-10);
    });

    // Climbable zones (ladders) as simple overlap triggers.
    const climbLayer = map.getObjectLayer('climbable_areas');
    climbLayer?.objects.forEach((obj) => {
      const zone = this.add.zone(obj.x!, obj.y!, obj.width!, obj.height!).setOrigin(0, 0);
      this.physics.add.existing(zone, true);
      this.ladderZones.push(zone);
    });

    // Player spawn.
    const spawnLayer = map.getObjectLayer('spawn_points');
    const spawnObj = spawnLayer?.objects[0];
    const spawnX = spawnObj?.x ?? 256;
    const spawnY = spawnObj?.y ?? 600;

    this.ensureAnims();

    this.player = this.physics.add.sprite(spawnX, spawnY, 'village_corgi', 0);
    this.player.setOrigin(0.5, 1);
    this.player.setScale(0.38);
    this.player.setDepth(10);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(92, 90);
    body.setOffset(45, 86);
    body.setGravityY(PHYSICS.gravity);
    body.setMaxVelocityY(PHYSICS.maxFallSpeed);
    this.player.play('village-corgi-idle');

    for (const layer of this.platformLayers) {
      this.physics.add.collider(this.player, layer);
    }

    // NPC placeholders (static, idle) — no dialogue/interaction logic yet,
    // purely visual confirmation that spawn points resolve correctly.
    const npcLayer = map.getObjectLayer('npc_spawns');
    npcLayer?.objects.forEach((obj) => {
      const npcId = obj.properties?.find((p: { name: string }) => p.name === 'npcId')
        ?.value as string;
      this.spawnNpc(npcId, obj.x!, obj.y!);
    });

    // Camera.
    const camBoundsLayer = map.getObjectLayer('camera_boundaries');
    const cb = camBoundsLayer?.objects[0];
    const boundsW = cb?.width ?? worldW;
    const boundsH = cb?.height ?? worldH;
    this.physics.world.setBounds(0, 0, boundsW, boundsH);
    this.cameras.main.setBounds(0, 0, boundsW, boundsH);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setZoom(1.4);

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = {
      w: this.input.keyboard!.addKey('W'),
      a: this.input.keyboard!.addKey('A'),
      s: this.input.keyboard!.addKey('S'),
      d: this.input.keyboard!.addKey('D'),
    };

    this.debugText = this.add
      .text(8, 8, '', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffffff',
        backgroundColor: '#000000aa',
      })
      .setScrollFactor(0)
      .setDepth(1000);
  }

  private gidToFrame(map: Phaser.Tilemaps.Tilemap, gid: number): { key: string; frame: number } {
    const tileset = map.tilesets.find((ts) => gid >= ts.firstgid && gid < ts.firstgid + ts.total);
    if (!tileset) return { key: 'village_props', frame: 0 };
    return { key: tileset.name, frame: gid - tileset.firstgid };
  }

  private ensureAnims(): void {
    const defs: Array<[string, string, number[], number]> = [
      ['village-corgi-idle', 'village_corgi', [0, 1, 2, 3, 4, 5, 6, 7], 6],
      ['oscar-idle', 'oscar', [0, 1, 2, 3, 4, 5], 7],
      ['merchant-idle', 'npc_merchant', [0, 1, 2, 3], 5],
      ['inventor-idle', 'npc_inventor', [0, 1, 2, 3], 5],
      ['caretaker-idle', 'npc_caretaker', [0, 1, 2, 3], 5],
    ];
    for (const [key, sheet, frames, frameRate] of defs) {
      if (this.anims.exists(key)) continue;
      this.anims.create({
        key,
        frames: frames.map((f) => ({ key: sheet, frame: f })),
        frameRate,
        repeat: -1,
      });
    }
  }

  private spawnNpc(npcId: string, x: number, y: number): void {
    const sheetByNpc: Record<string, { sheet: string; anim: string; origin: number }> = {
      merchant: { sheet: 'npc_merchant', anim: 'merchant-idle', origin: 55 / 64 },
      inventor: { sheet: 'npc_inventor', anim: 'inventor-idle', origin: 55 / 64 },
      caretaker: { sheet: 'npc_caretaker', anim: 'caretaker-idle', origin: 55 / 64 },
      oscar: { sheet: 'oscar', anim: 'oscar-idle', origin: 0.875 },
    };
    const cfg = sheetByNpc[npcId];
    if (!cfg) return;
    const sprite = this.add.sprite(x, y, cfg.sheet, 0);
    sprite.setOrigin(0.5, cfg.origin);
    sprite.setDepth(9);
    sprite.play(cfg.anim);
  }

  update(_time: number, delta: number): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const left = this.cursors.left?.isDown || this.wasd.a.isDown;
    const right = this.cursors.right?.isDown || this.wasd.d.isDown;
    const up = this.cursors.up?.isDown || this.wasd.w.isDown;
    const down = this.cursors.down?.isDown || this.wasd.s.isDown;
    const jumpPressed =
      Phaser.Input.Keyboard.JustDown(this.cursors.space!) ||
      Phaser.Input.Keyboard.JustDown(this.wasd.w);
    const jumpHeld = this.cursors.space?.isDown || up;

    const WALK_SPEED = 160;
    const RUN_SPEED = 260;
    const speed = this.cursors.shift?.isDown ? RUN_SPEED : WALK_SPEED;

    this.onLadder = this.ladderZones.some((z) => this.physics.overlap(this.player, z));

    if (left) {
      body.setVelocityX(-speed);
      this.player.setFlipX(true);
    } else if (right) {
      body.setVelocityX(speed);
      this.player.setFlipX(false);
    } else {
      body.setVelocityX(0);
    }

    if (this.onLadder && (up || down)) {
      body.setAllowGravity(false);
      body.setVelocityY((down ? 1 : -1) * 120);
    } else {
      body.setAllowGravity(true);

      const grounded = body.blocked.down || body.touching.down;
      this.timeSinceGrounded = grounded ? 0 : this.timeSinceGrounded + delta;
      this.timeSinceJumpPressed = jumpPressed ? 0 : this.timeSinceJumpPressed + delta;

      body.setAccelerationY(
        body.velocity.y > 0 ? PHYSICS.gravity * (PHYSICS.fallGravityMultiplier - 1) : 0,
      );

      if (
        this.timeSinceGrounded <= PHYSICS.coyoteTimeMs &&
        this.timeSinceJumpPressed <= PHYSICS.jumpBufferMs
      ) {
        body.setVelocityY(PHYSICS.jumpVelocity);
        this.timeSinceGrounded = Infinity;
        this.timeSinceJumpPressed = Infinity;
      } else if (!jumpHeld && body.velocity.y < 0) {
        body.setVelocityY(body.velocity.y * PHYSICS.jumpCutMultiplier);
      }
    }

    this.debugText.setText(
      [
        'Corgi Village — integration scene',
        `pos: ${Math.round(this.player.x)}, ${Math.round(this.player.y)}`,
        `tile: ${Math.floor(this.player.x / TILE)}, ${Math.floor(this.player.y / TILE)}`,
        `grounded: ${body.blocked.down || body.touching.down} | onLadder: ${this.onLadder}`,
        'Arrows/WASD move, Space jump, Shift run',
      ].join('\n'),
    );
  }
}
