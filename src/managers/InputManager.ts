import * as Phaser from 'phaser';

export type Action = 'dash' | 'ability' | 'pause';

/**
 * Sumber input virtual (bot playtest, kontrol sentuh P3). Bila diset, menggantikan
 * gerak/bidik/tembak dari perangkat; aksi sekali-tekan memakai `press()`.
 */
export interface VirtualInput {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  fire: boolean;
}

/**
 * Memetakan perangkat (keyboard + mouse + gamepad) ke aksi abstrak.
 * Entity tidak pernah membaca tombol secara langsung — hanya lewat kelas ini.
 */
export class InputManager {
  private readonly keys: Record<
    | 'W'
    | 'A'
    | 'S'
    | 'D'
    | 'UP'
    | 'DOWN'
    | 'LEFT'
    | 'RIGHT'
    | 'SPACE'
    | 'SHIFT'
    | 'Q'
    | 'ESC'
    | 'P',
    Phaser.Input.Keyboard.Key
  >;
  private readonly moveVec = new Phaser.Math.Vector2();
  private readonly aimVec = new Phaser.Math.Vector2();
  private padPrev: Record<Action, boolean> = { dash: false, ability: false, pause: false };
  private padNow: Record<Action, boolean> = { dash: false, ability: false, pause: false };
  /**
   * Tekanan tombol dicatat lewat event keydown lalu di-latch per frame. Polling
   * `Keyboard.JustDown` kehilangan tap yang turun-naik di dalam satu frame (terverifikasi
   * di Phaser 4.2.1 lewat test e2e), padahal tap cepat umum untuk dash.
   */
  private pending: Record<Action, boolean> = { dash: false, ability: false, pause: false };
  private latched: Record<Action, boolean> = { dash: false, ability: false, pause: false };
  private virtual: VirtualInput | null = null;
  private static readonly STICK_DEADZONE = 0.2;
  private static readonly ACTION_KEYS: Record<string, Action> = {
    SPACE: 'dash',
    SHIFT: 'dash',
    Q: 'ability',
    ESC: 'pause',
    P: 'pause',
  };

  constructor(private readonly scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (!kb) throw new Error('Keyboard plugin tidak aktif');
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = kb.addKeys({
      W: K.W,
      A: K.A,
      S: K.S,
      D: K.D,
      UP: K.UP,
      DOWN: K.DOWN,
      LEFT: K.LEFT,
      RIGHT: K.RIGHT,
      SPACE: K.SPACE,
      SHIFT: K.SHIFT,
      Q: K.Q,
      ESC: K.ESC,
      P: K.P,
    }) as InputManager['keys'];
    scene.input.mouse?.disableContextMenu();

    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.repeat) return;
      const name = Object.entries(K).find(([, code]) => code === e.keyCode)?.[0];
      const action = name ? InputManager.ACTION_KEYS[name] : undefined;
      if (action) this.pending[action] = true;
    };
    const onPointerDown = (p: Phaser.Input.Pointer): void => {
      if (p.rightButtonDown()) this.pending.ability = true;
    };
    kb.on('keydown', onKeyDown);
    scene.input.on('pointerdown', onPointerDown);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb.off('keydown', onKeyDown);
      scene.input.off('pointerdown', onPointerDown);
    });
  }

  setVirtual(v: VirtualInput | null): void {
    this.virtual = v;
  }

  /** Menekan aksi secara virtual; terbaca oleh `justPressed` pada frame berikutnya. */
  press(action: Action): void {
    this.pending[action] = true;
  }

  private get pad(): Phaser.Input.Gamepad.Gamepad | undefined {
    return this.scene.input.gamepad?.pad1 ?? undefined;
  }

  /** Panggil sekali per frame, sebelum membaca aksi. */
  update(): void {
    this.latched = this.pending;
    this.pending = { dash: false, ability: false, pause: false };
    this.padPrev = this.padNow;
    const pad = this.pad;
    this.padNow = {
      dash: !!pad && (pad.A || pad.L2 > 0.5),
      ability: !!pad && pad.R1 > 0.5,
      pause: !!pad && (pad.buttons[9]?.pressed ?? false),
    };
  }

  /** Vektor gerak ternormalisasi (panjang 0..1). Diagonal tidak lebih cepat. */
  get move(): Phaser.Math.Vector2 {
    if (this.virtual) {
      this.moveVec.set(this.virtual.moveX, this.virtual.moveY);
      if (this.moveVec.lengthSq() > 1) this.moveVec.normalize();
      return this.moveVec;
    }
    const k = this.keys;
    let x = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    let y = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    const pad = this.pad;
    if (pad && x === 0 && y === 0) {
      const sx = pad.leftStick.x;
      const sy = pad.leftStick.y;
      if (Math.hypot(sx, sy) > InputManager.STICK_DEADZONE) {
        x = sx;
        y = sy;
      }
    }
    this.moveVec.set(x, y);
    if (this.moveVec.lengthSq() > 1) this.moveVec.normalize();
    return this.moveVec;
  }

  /** Arah bidik ternormalisasi dari titik (x, y) dunia; null bila tidak ada input bidik. */
  aimFrom(x: number, y: number): Phaser.Math.Vector2 | null {
    const v = this.virtual;
    if (v) return v.aimX === 0 && v.aimY === 0 ? null : this.aimVec.set(v.aimX, v.aimY).normalize();
    const pad = this.pad;
    if (pad && Math.hypot(pad.rightStick.x, pad.rightStick.y) > InputManager.STICK_DEADZONE) {
      return this.aimVec.set(pad.rightStick.x, pad.rightStick.y).normalize();
    }
    const p = this.scene.input.activePointer;
    const dx = p.worldX - x;
    const dy = p.worldY - y;
    if (dx === 0 && dy === 0) return null;
    return this.aimVec.set(dx, dy).normalize();
  }

  get fireHeld(): boolean {
    if (this.virtual) return this.virtual.fire;
    const pad = this.pad;
    return this.scene.input.activePointer.leftButtonDown() || (!!pad && pad.R2 > 0.5);
  }

  /** True hanya pada frame setelah tombol aksi ditekan (keyboard, klik kanan, atau gamepad). */
  justPressed(action: Action): boolean {
    const padEdge = this.padNow[action] && !this.padPrev[action];
    return this.latched[action] || padEdge;
  }
}
