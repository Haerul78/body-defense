import * as Phaser from 'phaser';
import { PICKUPS, PLAYER, PROJECTILES, SPRITES, TELEGRAPH, VESSEL_ARENA } from '../assets/manifest';
import { SceneKeys } from '../config/constants';
import { GAMEPLAY, STAGES } from '../config/data';
import {
  betterRank,
  ComboScore,
  Health,
  rankFor,
  rollDrop,
  type DamageResult,
} from '../core/combat';
import { ENEMY_KINDS, type EnemyKind, type PickupKind, type StageDef } from '../core/data/schema';
import type { RunResult } from '../core/EventBus';
import { eyeFrame, PLAYER_ANIM_MS, selectPlayerAnim, type PlayerAnim } from '../core/playerAnim';
import { mulberry32, type Rng } from '../core/rng';
import { pickSpawnPoint, WaveDirector, type Rect, type WaveEvent } from '../core/waves';
import type { GameDebug } from '../debug';
import { Bullet } from '../entities/Bullet';
import { Enemy, type EnemyContext } from '../entities/Enemy';
import { Pickup } from '../entities/Pickup';
import { TextColor, textStyle } from '../ui/theme';
import { animKey } from '../managers/AnimationRegistry';
import { InputManager, type Action, type VirtualInput } from '../managers/InputManager';
import { services } from '../managers/services';
import { createVesselArena } from '../world/vesselArena';

export interface GameSceneData {
  stageId?: string;
  characterId?: string;
  /** Override seed RNG (test/replay). Default: seed stage. */
  seed?: number;
}

const ARENA_MARGIN = 16;
const END_DELAY_MS = 900;
/** Petunjuk kontrol di bawah layar memudar agar tidak menimpa dinding sepanjang permainan. */
const HINT_VISIBLE_MS = 6000;

type Group = Phaser.Physics.Arcade.Group;

/**
 * Stage yang bisa dimainkan.
 * Aturan yang memperbaiki bug versi Java (docs/11-phase-a-report.md, regresi):
 * satu jalur damage per peluru · semua loop berhenti saat stage selesai (physics.pause + flag `ended`)
 * · spawn dari tepi dengan jarak aman + telegraf · kontak musuh memakai i-frame & perisai
 * · tembakan pertama instan · gerak ternormalisasi & berbasis delta.
 */
export class GameScene extends Phaser.Scene implements GameDebug {
  private stageId = '1-1';
  private characterId = 'neutrophil';
  private stage!: StageDef;
  private rng!: Rng;

  private inputs!: InputManager;
  private player!: Phaser.Physics.Arcade.Sprite;
  private eye!: Phaser.GameObjects.Image;
  private playerAnim: PlayerAnim | 'death' = 'spawn';
  private spawnAnimUntil = 0;
  private hitAnimUntil = 0;
  private attackAnimUntil = 0;
  private health!: Health;
  private combo!: ComboScore;
  private director!: WaveDirector;

  private playerBullets!: Group;
  private enemyBullets!: Group;
  private enemies!: Group;
  private pickups!: Group;
  private telegraphs!: Phaser.GameObjects.Group;
  /** Sprite efek kematian ter-pool (musuh langsung kembali ke pool; animasinya diputar di sini). */
  private deathFx!: Phaser.GameObjects.Group;

  private arena!: Rect;
  private aim = new Phaser.Math.Vector2(1, 0);
  private dashDir = new Phaser.Math.Vector2();
  private dashUntil = 0;
  private dashReadyAt = 0;
  private nextFireAt = 0;
  private pendingSpawns = 0;
  private defeatedKinds = new Set<EnemyKind>();
  private ended = false;
  private invincible = false;
  private lastDashReady = -1;
  private seedOverride: number | undefined;
  /** Jarak tiap spawn ke pemain saat muncul (debug/regresi; dibatasi 100 entri). */
  private spawnLog: number[] = [];
  private startedAt = 0;
  private damageTaken = 0;

  constructor() {
    super(SceneKeys.Game);
  }

  init(data: GameSceneData): void {
    this.stageId = data.stageId && STAGES[data.stageId] ? data.stageId : '1-1';
    this.characterId = data.characterId ?? 'neutrophil';
    this.seedOverride = data.seed;
  }

  create(): void {
    this.stage = STAGES[this.stageId]!;
    this.rng = mulberry32(this.seedOverride ?? this.stage.seed);
    this.ended = false;
    this.invincible = false;
    this.pendingSpawns = 0;
    this.dashUntil = 0;
    this.dashReadyAt = 0;
    this.nextFireAt = 0;
    this.spawnAnimUntil = this.time.now + PLAYER_ANIM_MS.spawn;
    this.hitAnimUntil = 0;
    this.attackAnimUntil = 0;
    this.lastDashReady = -1;
    this.defeatedKinds.clear();
    this.spawnLog = [];
    this.damageTaken = 0;
    this.startedAt = this.time.now;

    const g = GAMEPLAY;
    const { width, height } = this.scale;
    this.arena = {
      x: ARENA_MARGIN,
      y: ARENA_MARGIN,
      width: width - ARENA_MARGIN * 2,
      height: height - ARENA_MARGIN * 2,
    };
    this.cameras.main.setBackgroundColor(0x2a0d14);
    createVesselArena(this, VESSEL_ARENA);
    this.physics.world.setBounds(this.arena.x, this.arena.y, this.arena.width, this.arena.height);

    this.health = new Health(g.player.maxHp, g.player.hitInvulnMs);
    this.combo = new ComboScore(g.combo);
    this.director = new WaveDirector(this.stage);

    this.player = this.physics.add.sprite(width / 2, height / 2, PLAYER.body, '0').setDepth(3);
    const pb = this.player.body as Phaser.Physics.Arcade.Body;
    pb.setCircle(
      g.player.radius,
      this.player.width / 2 - g.player.radius,
      this.player.height / 2 - g.player.radius,
    );
    pb.setCollideWorldBounds(true);
    this.playerAnim = 'spawn';
    this.player.play(animKey(PLAYER.body, 'spawn'));
    this.eye = this.add
      .image(this.player.x + 5, this.player.y, PLAYER.eye, '0')
      .setDepth(4)
      .setVisible(false);

    this.playerBullets = this.physics.add.group({
      classType: Bullet,
      defaultKey: PROJECTILES.player,
      defaultFrame: '0',
      maxSize: g.pools.playerBullets,
      runChildUpdate: true,
    });
    this.enemyBullets = this.physics.add.group({
      classType: Bullet,
      defaultKey: PROJECTILES.enemy,
      defaultFrame: '0',
      maxSize: g.pools.enemyBullets,
      runChildUpdate: true,
    });
    this.enemies = this.physics.add.group({
      classType: Enemy,
      defaultKey: SPRITES.bacil,
      defaultFrame: '0',
      maxSize: g.pools.enemies,
    });
    this.pickups = this.physics.add.group({
      classType: Pickup,
      defaultKey: PICKUPS.sayur,
      defaultFrame: '0',
      maxSize: g.pools.pickups,
    });
    this.telegraphs = this.add.group({
      classType: Phaser.GameObjects.Sprite,
      defaultKey: TELEGRAPH,
      defaultFrame: '0',
      maxSize: 64,
    });
    this.deathFx = this.add.group({
      classType: Phaser.GameObjects.Sprite,
      defaultKey: SPRITES.bacil,
      defaultFrame: '0',
      maxSize: 48,
    });

    this.physics.add.overlap(this.playerBullets, this.enemies, (b, e) =>
      this.onBulletHitsEnemy(b as Bullet, e as Enemy),
    );
    this.physics.add.overlap(this.player, this.enemies, (_p, e) =>
      this.damagePlayer((e as Enemy).def.contactDamage),
    );
    this.physics.add.overlap(this.player, this.enemyBullets, (_p, b) => {
      const bullet = b as Bullet;
      if (!bullet.active) return;
      if (this.damagePlayer(bullet.damage) !== 'ignored') bullet.kill();
    });
    this.physics.add.overlap(this.player, this.pickups, (_p, it) => this.collect(it as Pickup));
    this.physics.add.collider(this.enemies, this.enemies);

    this.inputs = new InputManager(this);

    const hint = this.add
      .text(
        width / 2,
        height - 4,
        `${this.stageId} ${this.stage.name} | WASD mouse Space Esc`,
        textStyle(8, TextColor.body),
      )
      .setOrigin(0.5, 1)
      .setStroke('#2e222f', 3)
      .setDepth(10);
    this.tweens.add({ targets: hint, alpha: 0, delay: HINT_VISIBLE_MS, duration: 600 });

    this.scene.launch(SceneKeys.HUD);
    this.time.delayedCall(0, () => this.pushHud());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scene.stop(SceneKeys.HUD));
  }

  override update(_time: number, delta: number): void {
    if (this.ended) return;
    const now = this.time.now;
    const g = GAMEPLAY;
    const inp = this.inputs;
    inp.update();

    if (inp.justPressed('pause')) {
      this.openPause();
      return;
    }

    if (this.combo.update(now)) this.emitScore();

    // Gerak & dash
    const mv = inp.move;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    if (inp.justPressed('dash') && now >= this.dashReadyAt) {
      if (mv.lengthSq() > 0) this.dashDir.copy(mv).normalize();
      else this.dashDir.copy(this.aim);
      this.dashUntil = now + g.player.dash.durationMs;
      this.dashReadyAt = now + g.player.dash.cooldownMs;
      this.health.grantInvulnerability(now, g.player.dash.invulnMs);
    }
    if (now < this.dashUntil) {
      body.setVelocity(this.dashDir.x * g.player.dash.speed, this.dashDir.y * g.player.dash.speed);
      this.player.setAlpha(0.6);
    } else {
      body.setVelocity(mv.x * g.player.speed, mv.y * g.player.speed);
      const blinking = this.health.isInvulnerable(now) && Math.floor(now / 80) % 2 === 0;
      this.player.setAlpha(blinking ? 0.35 : 1);
    }

    // Bidik & tembak (tembakan pertama instan; berikutnya mengikuti fireIntervalMs)
    const aim = inp.aimFrom(this.player.x, this.player.y);
    if (aim) this.aim.copy(aim);
    if (inp.fireHeld && now >= this.nextFireAt) {
      this.nextFireAt = now + g.weapon.fireIntervalMs;
      this.attackAnimUntil = now + PLAYER_ANIM_MS.attack;
      const r = g.player.radius;
      const b = this.playerBullets.get(
        this.player.x + this.aim.x * r,
        this.player.y + this.aim.y * r,
      ) as Bullet | null;
      b?.fire(b.x, b.y, this.aim.x, this.aim.y, {
        speed: g.weapon.bulletSpeed,
        radius: g.weapon.bulletRadius,
        damage: g.weapon.damage,
        range: g.weapon.bulletRange,
        now,
      });
    }

    this.updatePlayerLook(now, mv.lengthSq() > 0);

    // Musuh
    const ctx: EnemyContext = {
      now,
      playerX: this.player.x,
      playerY: this.player.y,
      shoot: (e, dx, dy) => this.enemyShoot(e, dx, dy, now),
    };
    let alive = 0;
    for (const child of this.enemies.getChildren()) {
      const e = child as Enemy;
      if (!e.active) continue;
      alive++;
      e.think(ctx);
    }

    // Pickup
    for (const child of this.pickups.getChildren()) {
      (child as Pickup).tick(
        now,
        this.player.x,
        this.player.y,
        g.pickups.magnetRadius,
        g.pickups.magnetSpeed,
      );
    }

    // Wave
    const tick = this.director.update(delta, alive + this.pendingSpawns);
    for (const kind of tick.spawns) this.telegraphSpawn(kind);
    for (const ev of tick.events) this.onWaveEvent(ev);

    const dashReady = Math.min(1, 1 - (this.dashReadyAt - now) / g.player.dash.cooldownMs);
    const rounded = Math.round(Math.max(0, dashReady) * 20) / 20;
    if (rounded !== this.lastDashReady) {
      this.lastDashReady = rounded;
      services(this).events.emit('hud:dash', rounded);
    }
  }

  // ---------- Tampilan pemain ----------

  private updatePlayerLook(now: number, moving: boolean): void {
    const next = selectPlayerAnim({
      now,
      moving,
      spawnUntil: this.spawnAnimUntil,
      hitUntil: this.hitAnimUntil,
      dashUntil: this.dashUntil,
      attackUntil: this.attackAnimUntil,
    });
    if (next !== this.playerAnim) {
      this.playerAnim = next;
      this.player.play(animKey(PLAYER.body, next));
    }
    this.eye
      .setFrame(String(eyeFrame(this.aim.x, this.aim.y)))
      .setPosition(this.player.x + this.aim.x * 5, this.player.y + this.aim.y * 5)
      .setAlpha(this.player.alpha)
      .setVisible(next !== 'spawn');
  }

  // ---------- Combat ----------

  private onBulletHitsEnemy(b: Bullet, e: Enemy): void {
    // Satu jalur damage: peluru dimatikan sebelum damage, sehingga tidak bisa mengenai dua kali.
    if (!b.active || !e.active || this.ended) return;
    const dmg = b.damage;
    b.kill();
    if (e.hit(dmg, this.time.now)) this.onEnemyKilled(e);
  }

  private onEnemyKilled(e: Enemy): void {
    const now = this.time.now;
    this.combo.addKill(e.def.score, now);
    this.defeatedKinds.add(e.kind);
    const drop = rollDrop(this.rng, e.def.drops);
    const { x, y } = e;
    this.playDeathFx(e);
    e.kill();
    if (drop) this.spawnPickup(drop, x, y);
    this.emitScore();
  }

  private playDeathFx(e: Enemy): void {
    const fx = this.deathFx.get(e.x, e.y) as Phaser.GameObjects.Sprite | null;
    if (!fx) return;
    const tex = SPRITES[e.kind];
    fx.setTexture(tex, '0').setActive(true).setVisible(true).setDepth(2).setFlipX(e.flipX);
    fx.play(animKey(tex, 'death'));
    fx.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () =>
      fx.setActive(false).setVisible(false),
    );
  }

  private enemyShoot(e: Enemy, dx: number, dy: number, now: number): void {
    const r = e.def.ranged!;
    const b = this.enemyBullets.get(e.x, e.y) as Bullet | null;
    b?.fire(e.x, e.y, dx, dy, {
      speed: r.bulletSpeed,
      radius: r.bulletRadius,
      damage: r.bulletDamage,
      lifetimeMs: r.bulletLifetimeMs,
      now,
    });
  }

  private damagePlayer(amount: number): DamageResult {
    if (this.ended || this.invincible) return 'ignored';
    const result = this.health.damage(amount, this.time.now);
    if (result === 'ignored') return result;
    const svc = services(this);
    this.director.notePlayerDamaged();
    if (result === 'shielded') {
      svc.events.emit('hud:shield', false);
      return result;
    }
    this.damageTaken++;
    this.hitAnimUntil = this.time.now + PLAYER_ANIM_MS.hit;
    this.combo.breakCombo();
    this.emitScore();
    svc.events.emit('hud:hp', this.health.hp, this.health.maxHp);
    if (svc.save.current.settings.screenShake) this.cameras.main.shake(120, 0.006);
    if (result === 'dead') this.endRun(false);
    return result;
  }

  private spawnPickup(kind: PickupKind, x: number, y: number): void {
    const p = this.pickups.get(x, y) as Pickup | null;
    p?.spawn(kind, x, y, this.time.now, GAMEPLAY.pickups.lifetimeMs, GAMEPLAY.pickups.radius);
  }

  private collect(p: Pickup): void {
    if (!p.active || this.ended) return;
    const svc = services(this);
    if (p.kind === 'sayur') {
      this.health.heal(1);
      svc.events.emit('hud:hp', this.health.hp, this.health.maxHp);
    } else {
      this.health.shield = true;
      svc.events.emit('hud:shield', true);
    }
    p.kill();
  }

  // ---------- Spawn & wave ----------

  private telegraphSpawn(kind: EnemyKind): void {
    const g = GAMEPLAY;
    const p = pickSpawnPoint(
      this.rng,
      this.arena,
      this.player,
      g.spawn.safeRadius,
      g.spawn.edgeMargin,
    );
    const phase = this.rng() * Math.PI * 2;
    this.pendingSpawns++;
    const ring = this.telegraphs.get(p.x, p.y) as Phaser.GameObjects.Sprite | null;
    if (ring) {
      ring.setActive(true).setVisible(true).setDepth(1).setAlpha(0.35);
      ring.play(animKey(TELEGRAPH, 'pulse'));
      this.tweens.add({ targets: ring, alpha: 1, duration: g.spawn.telegraphMs / 2 });
    }
    this.time.delayedCall(g.spawn.telegraphMs, () => {
      this.pendingSpawns--;
      ring?.setActive(false).setVisible(false);
      if (this.ended) return;
      if (this.spawnEnemy(kind, p.x, p.y, phase)) {
        this.spawnLog.push(Math.round(Math.hypot(p.x - this.player.x, p.y - this.player.y)));
        if (this.spawnLog.length > 100) this.spawnLog.shift();
      }
    });
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number, phase: number): Enemy | null {
    const e = this.enemies.get(x, y) as Enemy | null;
    return e?.spawn(kind, GAMEPLAY.enemies[kind], x, y, this.time.now, phase) ?? null;
  }

  private onWaveEvent(ev: WaveEvent): void {
    const events = services(this).events;
    switch (ev.type) {
      case 'waveStart':
        events.emit('hud:wave', ev.wave, ev.total);
        events.emit('hud:banner', `WAVE ${ev.wave}/${ev.total}`);
        break;
      case 'waveCleared':
        if (ev.noHit) {
          this.combo.addBonus(GAMEPLAY.scoring.noHitWaveBonus);
          this.emitScore();
          events.emit('hud:banner', `TANPA LUKA +${GAMEPLAY.scoring.noHitWaveBonus}`);
        }
        break;
      case 'stageCleared':
        this.endRun(true);
        break;
    }
  }

  // ---------- Alur ----------

  openPause(): void {
    services(this).events.emit('game:pause');
    this.scene.launch(SceneKeys.Pause, { stageId: this.stageId, characterId: this.characterId });
    this.scene.pause();
  }

  endRun(win: boolean): void {
    if (this.ended) return;
    this.ended = true;
    this.physics.pause();
    this.player.setAlpha(1);
    this.eye.setAlpha(1);
    if (!win) {
      this.playerAnim = 'death';
      this.player.play(animKey(PLAYER.body, 'death'));
      this.eye.setVisible(false);
    }
    const svc = services(this);
    const score = this.combo.score;
    const rank = win ? rankFor(score, this.stage.ranks) : null;
    const prev = svc.save.current.progress[this.stageId];
    const newBest = win && score > (prev?.bestScore ?? 0);
    const result: RunResult = {
      stageId: this.stageId,
      win,
      score,
      rank,
      bestCombo: this.combo.bestCombo,
      newBest,
    };
    svc.events.emit('hud:banner', win ? 'ORGAN PULIH!' : 'INFEKSI MENYEBAR');
    svc.events.emit('game:over', result);
    const kinds = [...this.defeatedKinds];
    void svc.save
      .update((d) => {
        const p = d.progress[this.stageId] ?? { cleared: false, bestScore: 0, bestRank: null };
        d.progress[this.stageId] = {
          cleared: p.cleared || win,
          bestScore: win ? Math.max(p.bestScore, score) : p.bestScore,
          bestRank: rank ? betterRank(p.bestRank, rank) : p.bestRank,
        };
        d.codex = [...new Set([...d.codex, ...kinds])];
      })
      .then(() =>
        this.time.delayedCall(END_DELAY_MS, () =>
          this.scene.start(SceneKeys.Result, { result, characterId: this.characterId }),
        ),
      );
  }

  private emitScore(): void {
    services(this).events.emit(
      'hud:score',
      this.combo.score,
      this.combo.combo,
      this.combo.multiplier,
    );
  }

  private pushHud(): void {
    const ev = services(this).events;
    ev.emit('hud:hp', this.health.hp, this.health.maxHp);
    ev.emit('hud:shield', this.health.shield);
    ev.emit('hud:wave', 0, this.director.totalWaves);
    ev.emit('hud:dash', 1);
    this.emitScore();
  }

  // ---------- Debug API (window.__BD__.play()) ----------

  private firstActiveTexture(group: Group): string | null {
    const c = group.getChildren().find((x) => x.active) as Phaser.GameObjects.Sprite | undefined;
    return c?.texture.key ?? null;
  }

  debugState(): Record<string, unknown> {
    const count = (grp: Group) => grp.countActive(true);
    return {
      stageId: this.stageId,
      hp: this.health.hp,
      maxHp: this.health.maxHp,
      shield: this.health.shield,
      score: this.combo.score,
      combo: this.combo.combo,
      multiplier: this.combo.multiplier,
      wave: this.director.currentWave,
      totalWaves: this.director.totalWaves,
      enemies: count(this.enemies),
      pending: this.pendingSpawns,
      playerBullets: count(this.playerBullets),
      enemyBullets: count(this.enemyBullets),
      pickups: count(this.pickups),
      player: { x: Math.round(this.player.x), y: Math.round(this.player.y) },
      enemyPositions: this.enemies
        .getChildren()
        .filter((c) => c.active)
        .map((c) => ({ x: Math.round((c as Enemy).x), y: Math.round((c as Enemy).y) })),
      ended: this.ended,
      spawnDistances: [...this.spawnLog],
      enemyBulletPositions: this.enemyBullets
        .getChildren()
        .filter((c) => c.active)
        .map((c) => ({ x: Math.round((c as Bullet).x), y: Math.round((c as Bullet).y) })),
      pickupPositions: this.pickups
        .getChildren()
        .filter((c) => c.active)
        .map((c) => ({
          x: Math.round((c as Pickup).x),
          y: Math.round((c as Pickup).y),
          kind: (c as Pickup).kind,
        })),
      dashReady: this.time.now >= this.dashReadyAt,
      elapsedMs: Math.round(this.time.now - this.startedAt),
      damageTaken: this.damageTaken,
      playerAnim: this.playerAnim,
      playerPlaying: this.player.anims.currentAnim?.key ?? null,
      eyeFrame: Number(this.eye.frame.name),
      textures: {
        player: this.player.texture.key,
        eye: this.eye.texture.key,
        playerBullet: this.firstActiveTexture(this.playerBullets),
        enemyBullet: this.firstActiveTexture(this.enemyBullets),
        pickup: this.firstActiveTexture(this.pickups),
      },
      fps: Math.round(this.game.loop.actualFps),
    };
  }

  debugKillAll(): number {
    let n = 0;
    for (const c of [...this.enemies.getChildren()]) {
      const e = c as Enemy;
      if (e.active) {
        this.onEnemyKilled(e);
        n++;
      }
    }
    return n;
  }

  debugSpawn(kind: string, count: number): number {
    if (!ENEMY_KINDS.includes(kind as EnemyKind))
      throw new Error(`jenis musuh tidak dikenal: ${kind}`);
    let n = 0;
    for (let i = 0; i < count; i++) {
      const p = pickSpawnPoint(
        this.rng,
        this.arena,
        this.player,
        GAMEPLAY.spawn.safeRadius,
        GAMEPLAY.spawn.edgeMargin,
      );
      if (this.spawnEnemy(kind as EnemyKind, p.x, p.y, this.rng() * Math.PI * 2)) n++;
    }
    return n;
  }

  debugSetInvincible(v: boolean): void {
    this.invincible = v;
  }

  debugSkipWave(): void {
    this.director.skipSpawns();
    this.debugKillAll();
  }

  debugDamagePlayer(n: number): string {
    return this.damagePlayer(n);
  }

  debugSpawnPickup(kind: string): void {
    if (kind !== 'sayur' && kind !== 'barbel') throw new Error(`pickup tidak dikenal: ${kind}`);
    this.spawnPickup(kind, this.player.x + 30, this.player.y);
  }

  debugTeleportPlayer(x: number, y: number): void {
    this.player.setPosition(x, y);
  }

  debugSetVirtualInput(v: VirtualInput | null): void {
    this.inputs.setVirtual(v);
  }

  debugPress(action: string): void {
    if (action !== 'dash' && action !== 'ability' && action !== 'pause') {
      throw new Error(`aksi tidak dikenal: ${action}`);
    }
    this.inputs.press(action as Action);
  }
}
