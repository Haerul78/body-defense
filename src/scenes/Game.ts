import * as Phaser from 'phaser';
import {
  arenaFor,
  BOSS_SHEETS,
  CHARACTER_SPRITES,
  PICKUPS,
  PROJECTILES,
  SPRITES,
  TELEGRAPH,
} from '../assets/manifest';
import { SceneKeys } from '../config/constants';
import { BOSS_TELE_SFX, ENEMY_DIE_SFX, panFor, type SfxKey } from '../core/audioMix';
import { blinkAlpha } from '../core/blink';
import { pickFact } from '../core/codex';
import { BossBrain, type BossEvent } from '../core/boss';
import { currentAt, type CurrentState } from '../core/current';
import { AbilityClock, phagocytosisHeal, phagocytosisTargets } from '../core/abilities';
import { breathAt, radialPush } from '../core/breath';
import { inMucus, mucusFactor } from '../core/mucus';
import { newlyUnlocked } from '../core/characters';
import { worldOf } from '../core/progress';
import { memoryEarned, metaBonuses, type MetaBonus } from '../core/memory';
import {
  auraHits,
  nearestWithin,
  PowerUps,
  PulseClock,
  steerToward,
  type Target,
} from '../core/powerups';
import { shotAngles, UpgradeState, type PlayerStats } from '../core/upgrades';
import { CHARACTERS, GAMEPLAY, STAGES } from '../config/data';
import {
  betterRank,
  ComboScore,
  Health,
  rankFor,
  rollDrop,
  type DamageResult,
} from '../core/combat';
import {
  ENEMY_KINDS,
  PICKUP_KINDS,
  POWERUP_KINDS,
  UPGRADE_IDS,
  type CharacterDef,
  type CharacterId,
  type EnemyKind,
  type PickupKind,
  type PowerUpKind,
  type StageDef,
  type UpgradeId,
} from '../core/data/schema';
import type { RunResult } from '../core/EventBus';
import { eyeFrame, PLAYER_ANIM_MS, selectPlayerAnim, type PlayerAnim } from '../core/playerAnim';
import { mulberry32, type Rng } from '../core/rng';
import { pickSpawnPoint, WaveDirector, type Rect, type WaveEvent } from '../core/waves';
import type { GameDebug } from '../debug';
import { Boss } from '../entities/Boss';
import { Bullet } from '../entities/Bullet';
import { Enemy, type EnemyContext } from '../entities/Enemy';
import { Pickup } from '../entities/Pickup';
import { codexOf, tr } from '../ui/i18n';
import { TextColor, textStyle } from '../ui/theme';
import { animKey } from '../managers/AnimationRegistry';
import { InputManager, type Action, type VirtualInput } from '../managers/InputManager';
import { services } from '../managers/services';
import { createCurrentFx } from '../world/currentFx';
import { createVesselArena, type VesselArena } from '../world/vesselArena';

export interface GameSceneData {
  stageId?: string;
  characterId?: string;
  /** Override seed RNG (test/replay). Default: seed stage. */
  seed?: number;
  /** Lewati wave dan langsung ke boss (playtest/dev). */
  startAtBoss?: boolean;
}

const ARENA_MARGIN = 16;
/** Selisih sudut antar peluru spiral Influenza Prime (radian, ±51 derajat). */
const SPIRAL_STEP_RAD = 0.9;
const END_DELAY_MS = 900;
/** Lebih lama setelah boss kalah agar animasi hancurnya terlihat. */
const BOSS_END_DELAY_MS = 1700;
/** Jeda setelah wave bersih sebelum layar upgrade muncul (lebih pendek dari jeda antar-wave). */
const UPGRADE_DELAY_MS = 700;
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
  /** Sel yang dimainkan (angka dari characters.json). */
  private character: CharacterDef = CHARACTERS.neutrophil;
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
  /** Power-up sementara yang sedang aktif (jam game). */
  private powerUps!: PowerUps;
  private feverPulse!: PulseClock;
  private feverGfx!: Phaser.GameObjects.Graphics;
  private lastPowerHud = '';
  private abilityClock!: AbilityClock;
  private lastAbilityHud = -1;
  private abilityGfx!: Phaser.GameObjects.Graphics;
  private breathElapsed = 0;
  private lastBreathPhase = 'calm';
  private breathRadial = 0;
  private breathGfx!: Phaser.GameObjects.Graphics;
  /** Jumlah tembakan sejak stage dimulai dan alpha terakhir cincin Demam (dibaca test). */
  private shotsFired = 0;
  private feverAlpha = 0;
  /** Penyangga target untuk peluru pelacak dan aura (dipakai ulang, tanpa alokasi per objek). */
  private readonly seekTargets: Target[] = [];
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
  private defeatedKinds = new Set<string>();
  private boss!: Boss;
  private brain: BossBrain | null = null;
  private bossFx!: Phaser.GameObjects.Graphics;
  private startAtBoss = false;
  /** True sejak fase boss dimulai: pengatur wave berhenti. */
  private bossStage = false;
  private arenaView!: VesselArena;
  private currentFx!: ReturnType<typeof createCurrentFx>;
  private currentElapsed = 0;
  private current: CurrentState = { phase: 'calm', vx: 0, intensity: 0 };
  private ended = false;
  private invincible = false;
  private lastDashReady = -1;
  private seedOverride: number | undefined;
  /** Jarak tiap spawn ke pemain saat muncul (debug/regresi; dibatasi 100 entri). */
  private spawnLog: number[] = [];
  private damageTaken = 0;
  /**
   * Jam game (ms), hanya maju saat game berjalan. Jam scene Phaser mengikuti jam global,
   * sehingga melompat setelah jeda: item kedaluwarsa, combo putus, dan i-frame habis.
   */
  private now = 0;
  private upgrades!: UpgradeState;
  /** Nama upgrade dalam bahasa yang sedang dipilih. */
  private readonly upgradeName = (id: UpgradeId): string => tr(this)(`upgrade.${id}.name`);
  /** Bonus permanen Memori Imun, dibaca dari save saat stage dimulai. */
  private meta!: MetaBonus;
  private stats!: PlayerStats;
  /** Aliran acak terpisah agar tawaran upgrade tidak menggeser pola spawn. */
  private upgradeRng!: Rng;
  /** Waktu (jam game) layar upgrade harus dibuka; null bila tidak ada antrean. */
  private upgradeDueAt: number | null = null;

  constructor() {
    super(SceneKeys.Game);
  }

  init(data: GameSceneData): void {
    this.stageId = data.stageId && STAGES[data.stageId] ? data.stageId : '1-1';
    // Sel yang belum tersedia (atau id asing) jatuh ke Neutrofil, bukan membuat game rusak.
    const wanted = CHARACTERS[(data.characterId ?? 'neutrophil') as CharacterId];
    this.character = wanted?.available ? wanted : CHARACTERS.neutrophil;
    this.characterId = this.character.id;
    this.seedOverride = data.seed;
    this.startAtBoss = data.startAtBoss === true;
  }

  create(): void {
    this.stage = STAGES[this.stageId]!;
    this.rng = mulberry32(this.seedOverride ?? this.stage.seed);
    this.now = 0;
    this.upgradeDueAt = null;
    this.upgrades = new UpgradeState(GAMEPLAY.upgrades.list);
    this.meta = metaBonuses(GAMEPLAY.meta.perks, services(this).save.current.perks);
    this.stats = this.upgrades.stats(GAMEPLAY, this.meta, this.character);
    this.upgradeRng = mulberry32((this.seedOverride ?? this.stage.seed) + 7919);
    this.ended = false;
    this.invincible = false;
    this.pendingSpawns = 0;
    this.dashUntil = 0;
    this.dashReadyAt = 0;
    this.nextFireAt = 0;
    this.spawnAnimUntil = PLAYER_ANIM_MS.spawn;
    this.hitAnimUntil = 0;
    this.attackAnimUntil = 0;
    this.lastDashReady = -1;
    this.defeatedKinds.clear();
    this.brain = null;
    this.bossStage = false;
    this.currentElapsed = 0;
    this.current = { phase: 'calm', vx: 0, intensity: 0 };
    this.spawnLog = [];
    this.damageTaken = 0;

    const g = GAMEPLAY;
    const { width, height } = this.scale;
    this.arena = {
      x: ARENA_MARGIN,
      y: ARENA_MARGIN,
      width: width - ARENA_MARGIN * 2,
      height: height - ARENA_MARGIN * 2,
    };
    this.cameras.main.setBackgroundColor(0x2a0d14);
    this.arenaView = createVesselArena(this, arenaFor(worldOf(this.stageId)));
    this.currentFx = createCurrentFx(this);
    this.physics.world.setBounds(this.arena.x, this.arena.y, this.arena.width, this.arena.height);

    this.health = new Health(g.player.maxHp + this.character.maxHpBonus, this.stats.hitInvulnMs);
    this.combo = new ComboScore(g.combo);
    this.director = new WaveDirector(this.stage);
    this.powerUps = new PowerUps(g.powerups.durationMs);
    this.feverPulse = new PulseClock(g.powerups.fever.tickMs);
    this.lastPowerHud = '';
    this.abilityClock = new AbilityClock(this.character.ability?.cooldownMs ?? 0);
    this.lastAbilityHud = -1;
    this.breathElapsed = 0;
    this.lastBreathPhase = 'calm';
    this.breathRadial = 0;
    this.shotsFired = 0;
    this.feverAlpha = 0;

    const look = CHARACTER_SPRITES[this.character.id];
    this.player = this.physics.add.sprite(width / 2, height / 2, look.body, '0').setDepth(3);
    const pb = this.player.body as Phaser.Physics.Arcade.Body;
    const radius = this.character.radius;
    pb.setCircle(radius, this.player.width / 2 - radius, this.player.height / 2 - radius);
    pb.setCollideWorldBounds(true);
    this.playerAnim = 'spawn';
    this.player.play(animKey(look.body, 'spawn'));
    this.eye = this.add
      .image(this.player.x + 5, this.player.y, look.eye, '0')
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

    const bossKey = BOSS_SHEETS[this.stage.boss ?? 'sepsis'];
    this.boss = new Boss(this, -200, -200, bossKey);
    this.add.existing(this.boss);
    this.physics.add.existing(this.boss);
    this.boss.disableBody(true, true);
    this.bossFx = this.add.graphics().setDepth(2.4);
    this.feverGfx = this.add.graphics().setDepth(2.2);
    this.abilityGfx = this.add.graphics().setDepth(2.3);
    this.breathGfx = this.add.graphics().setDepth(0.7);
    this.drawMucus();
    this.physics.add.overlap(this.playerBullets, this.boss, (a, b) =>
      // Urutan argumen overlap grup vs sprite tidak dijamin: ambil yang bertipe Bullet.
      this.onBulletHitsBoss((a instanceof Bullet ? a : b) as Bullet),
    );
    this.physics.add.overlap(this.player, this.boss, () => {
      if (this.brain?.mode === 'fight') this.damagePlayer(this.brain.def.contactDamage);
    });

    this.inputs = new InputManager(this);

    // Nama stage di atas daftar kontrol; keduanya memudar bersama.
    const hint = [
      `${this.stageId} ${tr(this)(`stage.${this.stageId}.name`)}`,
      tr(this)('game.controls'),
    ].map((line, i) =>
      this.add
        .text(width / 2, height - 16 + i * 12, line, textStyle(8, TextColor.body))
        .setOrigin(0.5, 1)
        .setStroke('#2e222f', 3)
        .setDepth(10),
    );
    this.tweens.add({ targets: hint, alpha: 0, delay: HINT_VISIBLE_MS, duration: 600 });
    this.pauseWhenUnfocused();

    const offUpgrade = services(this).events.on('upgrade:chosen', (id) => this.applyUpgrade(id));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, offUpgrade);

    services(this).audio.playMusic('music_world1');
    this.scene.launch(SceneKeys.HUD);
    this.time.delayedCall(0, () => this.pushHud());
    if (this.startAtBoss && this.stage.boss) {
      this.bossStage = true;
      this.time.delayedCall(800, () => this.startBoss());
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scene.stop(SceneKeys.HUD));
  }

  override update(_time: number, delta: number): void {
    if (this.ended) return;
    this.now += delta;
    const now = this.now;
    const g = GAMEPLAY;
    const inp = this.inputs;
    inp.update();

    if (inp.justPressed('pause')) {
      this.openPause();
      return;
    }

    if (this.upgradeDueAt !== null && now >= this.upgradeDueAt) {
      this.upgradeDueAt = null;
      if (this.openUpgradePick()) return;
    }

    if (this.combo.update(now)) this.emitScore();

    const calmFlashes = services(this).save.current.settings.reduceFlashes;

    // Gerak & dash
    const mv = inp.move;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    if (inp.justPressed('dash') && now >= this.dashReadyAt) {
      if (mv.lengthSq() > 0) this.dashDir.copy(mv).normalize();
      else this.dashDir.copy(this.aim);
      this.dashUntil = now + g.player.dash.durationMs;
      this.dashReadyAt = now + this.stats.dashCooldownMs;
      this.health.grantInvulnerability(now, g.player.dash.invulnMs);
      this.sfx('sfx_dash');
    }
    if (now < this.dashUntil) {
      body.setVelocity(this.dashDir.x * g.player.dash.speed, this.dashDir.y * g.player.dash.speed);
      this.player.setAlpha(0.6);
    } else {
      const slow = mucusFactor(
        this.stage.mucus,
        this.player.x,
        this.player.y,
        g.mucus.playerFactor,
      );
      body.setVelocity(mv.x * this.stats.moveSpeed * slow, mv.y * this.stats.moveSpeed * slow);
      this.player.setAlpha(this.health.isInvulnerable(now) ? blinkAlpha(now, calmFlashes) : 1);
    }

    const push = this.updateCurrent(now, delta);
    body.velocity.x += push;
    const breath = this.updateBreath(now, delta);
    if (breath !== 0) {
      const v = radialPush(
        this.player.x,
        this.player.y,
        this.scale.width / 2,
        this.scale.height / 2,
        breath,
      );
      body.velocity.x += v.x;
      body.velocity.y += v.y;
    }

    // Bidik & tembak (tembakan pertama instan; berikutnya mengikuti fireIntervalMs)
    const aim = inp.aimFrom(this.player.x, this.player.y);
    if (aim) this.aim.copy(aim);
    if (inp.fireHeld && now >= this.nextFireAt) {
      this.nextFireAt = now + this.fireIntervalNow(now);
      this.attackAnimUntil = now + PLAYER_ANIM_MS.attack;
      this.fireVolley();
      this.shotsFired++;
      this.sfx('sfx_shoot');
    }

    this.updatePlayerLook(now, mv.lengthSq() > 0);
    if (inp.justPressed('ability')) this.useAbility(now);
    this.emitAbilityHud(now);
    this.updateHoming(now, delta);
    this.updateFever(now, calmFlashes);
    this.emitPowerUps(now);

    // Musuh
    const ctx: EnemyContext = {
      now,
      playerX: this.player.x,
      playerY: this.player.y,
      shoot: (e, dx, dy) => this.enemyShoot(e, dx, dy),
    };
    let alive = 0;
    for (const child of this.enemies.getChildren()) {
      const e = child as Enemy;
      if (!e.active) continue;
      // Musuh berumur terbatas (Spora Jamur): berkedip di 2 detik terakhir lalu layu tanpa skor.
      const left = e.lifeLeftMs(now);
      if (left !== null) {
        if (left <= 0) {
          this.playDeathFx(e);
          e.kill();
          continue;
        }
        e.setAlpha(left < 2000 ? blinkAlpha(now, calmFlashes) : 1);
      }
      alive++;
      e.think(ctx);
      const eb = e.body as Phaser.Physics.Arcade.Body;
      if (push) eb.velocity.x += push * this.stage.current!.enemyFactor;
      if (breath !== 0 && e.def.behavior !== 'turret') {
        const v = radialPush(e.x, e.y, this.scale.width / 2, this.scale.height / 2, breath);
        eb.velocity.x += v.x * this.stage.breath!.enemyFactor;
        eb.velocity.y += v.y * this.stage.breath!.enemyFactor;
      }
      if (e.def.behavior !== 'turret' && inMucus(this.stage.mucus, e.x, e.y)) {
        eb.velocity.scale(g.mucus.enemyFactor);
      }
    }

    // Pickup
    for (const child of this.pickups.getChildren()) {
      const item = child as Pickup;
      const { magnetRadius } = this.stats;
      const { magnetSpeed } = g.pickups;
      item.tick(now, this.player.x, this.player.y, magnetRadius, magnetSpeed, calmFlashes);
      if (push && item.active) {
        (item.body as Phaser.Physics.Arcade.Body).velocity.x +=
          push * this.stage.current!.pickupFactor;
      }
      if (breath !== 0 && item.active) {
        const v = radialPush(item.x, item.y, this.scale.width / 2, this.scale.height / 2, breath);
        const ib = item.body as Phaser.Physics.Arcade.Body;
        ib.velocity.x += v.x * this.stage.breath!.pickupFactor;
        ib.velocity.y += v.y * this.stage.breath!.pickupFactor;
      }
    }

    this.updateBoss(now, delta);
    if (this.ended) return;

    // Wave
    if (!this.bossStage) {
      const tick = this.director.update(delta, alive + this.pendingSpawns);
      for (const kind of tick.spawns) this.telegraphSpawn(kind);
      for (const ev of tick.events) this.onWaveEvent(ev);
    }

    const dashReady = Math.min(1, 1 - (this.dashReadyAt - now) / this.stats.dashCooldownMs);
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
      this.player.play(animKey(CHARACTER_SPRITES[this.character.id].body, next));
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
    if (!e.active || this.ended || !b.claimHit(e)) return;
    const dmg = b.damage;
    b.afterHit();
    this.damageEnemy(e, dmg);
  }

  /** Satu jalur luka untuk musuh (peluru dan aura Demam): bunyi, kilat, dan kematiannya. */
  private damageEnemy(e: Enemy, dmg: number): void {
    if (e.hit(dmg, this.now, services(this).save.current.settings.reduceFlashes)) {
      this.sfx(ENEMY_DIE_SFX[e.kind], e.x);
      this.onEnemyKilled(e);
    } else this.sfx('sfx_hit', e.x);
  }

  // ---------- Kemampuan aktif ----------

  /** Menjalankan kemampuan sel (Q / klik kanan / RB) bila sudah siap. */
  private useAbility(now: number): void {
    const def = this.character.ability;
    if (!def || this.ended || !this.abilityClock.ready(now)) return;
    const enemies = this.enemies.getChildren().filter((c) => c.active) as Enemy[];
    if (def.id === 'net') {
      this.abilityClock.use(now);
      const targets = enemies.map((e) => ({ x: e.x, y: e.y, r: e.def.radius }));
      for (const i of auraHits(this.player.x, this.player.y, def.radius, targets)) {
        enemies[i]!.slow(now, def.durationMs, def.slowFactor);
      }
      this.sfx('sfx_pickup_shield');
      this.playAbilityFx(0x8fd3ff, def.radius, 0);
      return;
    }
    if (def.id === 'perforin') {
      this.abilityClock.use(now);
      this.fireCharged(def);
      return;
    }
    const aim = Math.atan2(this.aim.y, this.aim.x);
    const eatable = enemies.map((e) => ({
      x: e.x,
      y: e.y,
      r: e.def.radius,
      hp: e.hp,
      edible: e.def.behavior !== 'ranged',
    }));
    const picks = phagocytosisTargets(
      this.player.x,
      this.player.y,
      this.aim.x,
      this.aim.y,
      def.range,
      def.arcDeg,
      def.maxEnemyHp,
      def.maxTargets,
      eatable,
    );
    // Tidak ada yang bisa ditelan: kemampuan tidak terpakai (jeda tidak berjalan).
    if (picks.length === 0) return;
    this.abilityClock.use(now);
    this.playAbilityFx(0xfca790, def.range + this.character.radius, aim, def.arcDeg);
    for (const i of picks) {
      const e = enemies[i]!;
      this.sfx(ENEMY_DIE_SFX[e.kind], e.x);
      this.onEnemyKilled(e);
    }
    const heal = phagocytosisHeal(picks.length, def.healAtLeast);
    if (heal > 0 && this.health.heal(heal) > 0) {
      this.sfx('sfx_pickup_heal');
      services(this).events.emit('hud:hp', this.health.hp, this.health.maxHp);
    }
  }

  /** Perforin: satu tembakan terisi yang besar, menembus banyak musuh. */
  private fireCharged(
    def: Extract<NonNullable<CharacterDef['ability']>, { id: 'perforin' }>,
  ): void {
    const g = GAMEPLAY;
    const r = this.character.radius;
    const base = Math.atan2(this.aim.y, this.aim.x);
    const dx = Math.cos(base);
    const dy = Math.sin(base);
    const x = this.player.x + dx * r;
    const y = this.player.y + dy * r;
    const b = this.playerBullets.get(x, y) as Bullet | null;
    b?.fire(x, y, dx, dy, {
      speed: this.stats.bulletSpeed * 1.2,
      radius: g.weapon.bulletRadius * def.radiusFactor,
      damage: this.stats.damage * def.damageFactor,
      range: this.stats.bulletRange * def.rangeFactor,
      pierce: def.pierce,
      scale: def.radiusFactor,
    });
    this.sfx('sfx_boss_ring', this.player.x);
  }

  /** Cincin (NET) atau kipas (fagositosis) yang memudar sekali dalam 350 ms; bukan kedip. */
  private playAbilityFx(color: number, radius: number, angle: number, arcDeg = 360): void {
    const arc = Phaser.Math.DegToRad(arcDeg);
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 350,
      onUpdate: (tw) => {
        const v = tw.getValue() ?? 1;
        const g = this.abilityGfx.clear();
        g.fillStyle(color, 0.28 * (1 - v));
        g.lineStyle(1, color, 0.9 * (1 - v));
        const r = radius * (0.4 + 0.6 * v);
        if (arcDeg >= 360) {
          g.fillCircle(this.player.x, this.player.y, r).strokeCircle(
            this.player.x,
            this.player.y,
            r,
          );
        } else {
          g.slice(this.player.x, this.player.y, r, angle - arc / 2, angle + arc / 2).fillPath();
        }
      },
      onComplete: () => this.abilityGfx.clear(),
    });
  }

  /** Kesiapan kemampuan ke HUD, hanya bila berubah (dibulatkan 1/20). */
  private emitAbilityHud(now: number, force = false): void {
    const id = this.character.ability?.id ?? '';
    const ready = id === '' ? 0 : Math.round(this.abilityClock.fraction(now) * 20) / 20;
    if (!force && ready === this.lastAbilityHud) return;
    this.lastAbilityHud = ready;
    services(this).events.emit('hud:ability', ready, id);
  }

  // ---------- Napas dan lendir (World 2) ----------

  /** Memajukan siklus napas; mengembalikan dorong radial (px/detik, + = ke tengah) untuk frame ini. */
  private updateBreath(now: number, delta: number): number {
    const def = this.stage.breath;
    if (!def) return 0;
    this.breathElapsed += delta;
    const st = breathAt(def, this.breathElapsed);
    if (st.phase === 'warning' && this.lastBreathPhase !== 'warning') {
      services(this).events.emit('hud:banner', tr(this)('banner.breath'));
      this.sfx('sfx_current_warning');
    }
    this.lastBreathPhase = st.phase;
    this.breathRadial = st.radial;
    this.breathGfx.clear();
    if (st.intensity > 0) {
      // Cincin yang bergerak ke tengah (tarik napas) atau keluar (embus); redup dan lambat.
      const sign = st.radial >= 0 ? 1 : -1;
      const cx = this.scale.width / 2;
      const cy = this.scale.height / 2;
      const spacing = 70;
      for (let i = 0; i < 5; i++) {
        const phase =
          (((i * spacing - sign * now * 0.06) % (spacing * 5)) + spacing * 5) % (spacing * 5);
        this.breathGfx.lineStyle(1, 0xfdcbb0, 0.16 * st.intensity).strokeCircle(cx, cy, 30 + phase);
      }
    }
    return st.radial;
  }

  /** Menggambar genangan lendir stage ini (statis). */
  private drawMucus(): void {
    const patches = this.stage.mucus;
    if (!patches) return;
    const g = this.add.graphics().setDepth(0.6);
    for (const p of patches) {
      g.fillStyle(0xa2a947, 0.3).fillCircle(p.x, p.y, p.r);
      g.lineStyle(1, 0xd5e04b, 0.5).strokeCircle(p.x, p.y, p.r);
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7 + p.x;
        g.fillStyle(0xd5e04b, 0.35).fillCircle(
          p.x + Math.cos(a) * p.r * 0.5,
          p.y + Math.sin(a) * p.r * 0.5,
          2 + (i % 2),
        );
      }
    }
  }

  // ---------- Power-up sementara ----------

  /** Jeda tembak saat ini: Vitamin C mempercepatnya. */
  private fireIntervalNow(now: number): number {
    return this.powerUps.isActive('vitaminC', now)
      ? this.stats.fireIntervalMs / GAMEPLAY.powerups.vitaminC.fireRateFactor
      : this.stats.fireIntervalMs;
  }

  /** Mengisi penyangga dengan musuh hidup (lalu boss yang sedang bertarung); mengembalikan jumlahnya. */
  private collectTargets(): number {
    let n = 0;
    const put = (x: number, y: number, r: number): void => {
      const slot = this.seekTargets[n] ?? (this.seekTargets[n] = { x: 0, y: 0, r: 0 });
      slot.x = x;
      slot.y = y;
      slot.r = r;
      n++;
    };
    for (const child of this.enemies.getChildren()) {
      const e = child as Enemy;
      if (e.active) put(e.x, e.y, e.def.radius);
    }
    if (this.brain && this.brain.mode === 'fight') {
      put(this.boss.x, this.boss.y, this.brain.def.radius);
    }
    return n;
  }

  /** Antibodi: peluru pemain yang sedang melayang membelok ke musuh terdekat dalam jangkauan. */
  private updateHoming(now: number, delta: number): void {
    if (!this.powerUps.isActive('antibody', now)) return;
    const { turnRateDegPerSec, seekRange } = GAMEPLAY.powerups.antibody;
    const maxTurn = Phaser.Math.DegToRad(turnRateDegPerSec) * (delta / 1000);
    const n = this.collectTargets();
    if (n === 0) return;
    const targets = this.seekTargets.slice(0, n);
    for (const child of this.playerBullets.getChildren()) {
      const b = child as Bullet;
      if (!b.active) continue;
      const i = nearestWithin(b.x, b.y, targets, seekRange);
      if (i < 0) continue;
      const body = b.body as Phaser.Physics.Arcade.Body;
      const t = targets[i]!;
      const v = steerToward(body.velocity.x, body.velocity.y, b.x, b.y, t.x, t.y, maxTurn);
      b.setVelocity(v.x, v.y);
    }
  }

  /** Demam: aura di sekitar pemain melukai musuh di dalamnya tiap denyut, dan digambar sebagai cincin. */
  private updateFever(now: number, calm: boolean): void {
    const active = this.powerUps.isActive('fever', now);
    this.feverGfx.clear();
    if (!active) {
      this.feverPulse.due(now, false);
      this.feverAlpha = 0;
      return;
    }
    const { radius, damage } = GAMEPLAY.powerups.fever;
    if (this.feverPulse.due(now, true)) {
      const n = this.collectTargets();
      const list = this.seekTargets.slice(0, n);
      const enemies = this.enemies.getChildren().filter((c) => c.active) as Enemy[];
      // Urutan target = musuh hidup lalu boss, sama dengan collectTargets.
      for (const i of auraHits(this.player.x, this.player.y, radius, list)) {
        const e = enemies[i];
        if (e) this.damageEnemy(e, damage);
        else if (this.brain?.mode === 'fight') this.applyBossDamage(damage);
        if (this.ended) break;
      }
    }
    // Denyut lambat (sekitar 1,2 detik); 2 detik terakhir berkedip dengan aturan kedip aman.
    const left = this.powerUps.leftMs('fever', now);
    const base = 0.45 + 0.15 * Math.sin(now / 190);
    const alpha = left < 2000 ? blinkAlpha(now, calm) * 0.6 : base;
    this.feverAlpha = alpha;
    this.feverGfx
      .fillStyle(0xfb6b1d, alpha * 0.18)
      .fillCircle(this.player.x, this.player.y, radius)
      .lineStyle(1, 0xfb6b1d, alpha)
      .strokeCircle(this.player.x, this.player.y, radius);
  }

  private activatePowerUp(kind: PowerUpKind): void {
    this.powerUps.activate(kind, this.now);
    services(this).events.emit('hud:banner', tr(this)(`powerup.${kind}`));
    this.emitPowerUps(this.now, true);
  }

  /** Mengirim daftar power-up aktif ke HUD, hanya bila berubah (sisa waktu dibulatkan 1/20). */
  private emitPowerUps(now: number, force = false): void {
    const list = this.powerUps.active(now).map((a) => ({
      kind: a.kind,
      left: Math.ceil(a.left * 20) / 20,
    }));
    const key = list.map((a) => `${a.kind}:${a.left}`).join(',');
    if (!force && key === this.lastPowerHud) return;
    this.lastPowerHud = key;
    services(this).events.emit('hud:powerups', list);
  }

  private fireVolley(): void {
    const g = GAMEPLAY;
    const r = this.character.radius;
    const spread = Phaser.Math.DegToRad(this.stats.spreadDeg);
    const base = Math.atan2(this.aim.y, this.aim.x);
    for (const offset of shotAngles(this.stats.shots, spread)) {
      const dx = Math.cos(base + offset);
      const dy = Math.sin(base + offset);
      const x = this.player.x + dx * r;
      const y = this.player.y + dy * r;
      const b = this.playerBullets.get(x, y) as Bullet | null;
      b?.fire(x, y, dx, dy, {
        speed: this.stats.bulletSpeed,
        radius: g.weapon.bulletRadius,
        damage: this.stats.damage,
        range: this.stats.bulletRange,
        pierce: this.stats.pierce,
      });
    }
  }

  private onEnemyKilled(e: Enemy, split = true): void {
    const now = this.now;
    this.combo.addKill(e.def.score, now);
    this.defeatedKinds.add(e.kind);
    const drop = rollDrop(this.rng, e.def.drops);
    const { x, y } = e;
    this.playDeathFx(e);
    e.kill();
    if (drop) this.spawnPickup(drop, x, y);
    // Virus pembelah: membelah menjadi beberapa musuh kecil di sekitar titik matinya.
    const splitInto = e.def.splitInto;
    if (split && splitInto && !this.ended) {
      for (let i = 0; i < splitInto.count; i++) {
        const a = (i / splitInto.count) * Math.PI * 2 + this.rng() * 0.8;
        this.spawnEnemy(splitInto.kind, x + Math.cos(a) * 10, y + Math.sin(a) * 10, a);
      }
    }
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

  private enemyShoot(e: Enemy, dx: number, dy: number): void {
    const r = e.def.ranged!;
    this.sfx('sfx_enemy_shoot', e.x);
    const b = this.enemyBullets.get(e.x, e.y) as Bullet | null;
    b?.fire(e.x, e.y, dx, dy, {
      speed: r.bulletSpeed,
      radius: r.bulletRadius,
      damage: r.bulletDamage,
      lifetimeMs: r.bulletLifetimeMs,
    });
  }

  private damagePlayer(amount: number): DamageResult {
    if (this.ended || this.invincible) return 'ignored';
    const result = this.health.damage(amount, this.now);
    if (result === 'ignored') return result;
    const svc = services(this);
    this.director.notePlayerDamaged();
    if (result === 'shielded') {
      this.sfx('sfx_shield_break');
      svc.events.emit('hud:shield', false);
      return result;
    }
    this.damageTaken++;
    this.sfx('sfx_player_hurt');
    this.hitAnimUntil = this.now + PLAYER_ANIM_MS.hit;
    this.combo.breakCombo();
    this.emitScore();
    svc.events.emit('hud:hp', this.health.hp, this.health.maxHp);
    if (svc.save.current.settings.screenShake) this.cameras.main.shake(120, 0.006);
    if (result === 'dead') this.endRun(false);
    return result;
  }

  private spawnPickup(kind: PickupKind, x: number, y: number): void {
    const p = this.pickups.get(x, y) as Pickup | null;
    p?.spawn(kind, x, y, this.now, GAMEPLAY.pickups.lifetimeMs, GAMEPLAY.pickups.radius);
  }

  private collect(p: Pickup): void {
    if (!p.active || this.ended) return;
    const svc = services(this);
    const kind = p.kind;
    if ((POWERUP_KINDS as readonly PickupKind[]).includes(kind)) {
      this.sfx('sfx_upgrade_pick');
      this.activatePowerUp(kind as PowerUpKind);
    } else if (kind === 'sayur') {
      this.sfx('sfx_pickup_heal');
      this.health.heal(1);
      svc.events.emit('hud:hp', this.health.hp, this.health.maxHp);
    } else {
      this.sfx('sfx_pickup_shield');
      this.health.shield = true;
      svc.events.emit('hud:shield', true);
    }
    p.kill();
  }

  // ---------- Arus darah ----------

  /** Memajukan siklus arus; mengembalikan dorongan sumbu X (px/detik) untuk frame ini. */
  private updateCurrent(now: number, delta: number): number {
    const def = this.stage.current;
    if (!def) return 0;
    this.currentElapsed += delta;
    const next = currentAt(def, this.currentElapsed);
    if (next.phase === 'warning' && this.current.phase !== 'warning') {
      const arrows = def.direction === 1 ? '>>>' : '<<<';
      services(this).events.emit('hud:banner', tr(this)('banner.current', { arrows }));
      this.sfx('sfx_current_warning');
    }
    this.current = next;
    this.arenaView.setFlow(next.vx);
    const calm = services(this).save.current.settings.reduceFlashes;
    this.currentFx.update(next, def.direction, now, delta, calm);
    return next.vx;
  }

  // ---------- Boss ----------

  private startBoss(): void {
    const kind = this.stage.boss;
    if (!kind || this.brain || this.ended) return;
    this.bossStage = true;
    const def = GAMEPLAY.bosses[kind];
    this.brain = new BossBrain(def);
    // Muncul di sisi yang berlawanan dengan pemain agar tidak menimpanya.
    const x = this.player.x < this.scale.width / 2 ? 500 : 140;
    this.boss.appear(x, this.scale.height / 2, def.radius);
    this.boss.playAnim('spawn');
    services(this).audio.playMusic('music_boss');
    const events = services(this).events;
    events.emit('hud:wave', -1, this.director.totalWaves);
    events.emit('hud:banner', tr(this)(`boss.${kind}.name`).toUpperCase());
    this.emitBossHud();
  }

  private emitBossHud(): void {
    const b = this.brain;
    services(this).events.emit(
      'hud:boss',
      b && b.mode !== 'dead'
        ? {
            name: tr(this)(`boss.${this.stage.boss!}.name`),
            hp: b.hp,
            maxHp: b.def.hp,
            phaseThresholds: b.def.phaseThresholds,
          }
        : null,
    );
  }

  private updateBoss(now: number, delta: number): void {
    const b = this.brain;
    if (!b || b.mode === 'dead') return;
    this.boss.tickFlash(now);
    const tick = b.update(delta, this.boss, this.player);
    this.boss.setVelocity(tick.vx, tick.vy);
    for (const ev of tick.events) this.onBossEvent(ev, b);
    this.drawBossTelegraph(now, b);
  }

  private onBossEvent(ev: BossEvent, b: BossBrain): void {
    if (ev.type === 'step') {
      const s = ev.step;
      if (s.type === 'telegraph') this.sfx(BOSS_TELE_SFX[s.attack], this.boss.x);
      if (s.type === 'attack' && s.attack === 'dash') this.sfx('sfx_boss_dash', this.boss.x);
      this.boss.playAnim(s.type === 'chase' ? 'move' : s.type === 'rest' ? 'idle' : s.type);
      return;
    }
    if (ev.type === 'ring') {
      this.sfx('sfx_boss_ring', this.boss.x);
      const def = b.def.bullet;
      for (let i = 0; i < ev.count; i++) {
        const a = ev.offset + (i / ev.count) * Math.PI * 2;
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        const x = this.boss.x + dx * b.def.radius * 0.8;
        const y = this.boss.y + dy * b.def.radius * 0.8;
        const bullet = this.enemyBullets.get(x, y) as Bullet | null;
        bullet?.fire(x, y, dx, dy, {
          speed: def.speed,
          radius: def.radius,
          damage: def.damage,
          lifetimeMs: def.lifetimeMs,
        });
      }
      return;
    }
    if (ev.type === 'spiral') {
      this.sfx('sfx_boss_ring', this.boss.x);
      const def = b.def.bullet;
      for (let i = 0; i < ev.count; i++) {
        // Peluru keluar berurutan sepanjang serangan; sudutnya berputar sehingga membentuk spiral.
        this.time.delayedCall((i * ev.durationMs) / ev.count, () => {
          if (this.ended || !this.brain || this.brain.mode !== 'fight') return;
          const a = ev.offset + i * SPIRAL_STEP_RAD;
          const dx = Math.cos(a);
          const dy = Math.sin(a);
          const x = this.boss.x + dx * b.def.radius * 0.8;
          const y = this.boss.y + dy * b.def.radius * 0.8;
          const bullet = this.enemyBullets.get(x, y) as Bullet | null;
          bullet?.fire(x, y, dx, dy, {
            speed: def.speed,
            radius: def.radius,
            damage: def.damage,
            lifetimeMs: def.lifetimeMs,
          });
        });
      }
      return;
    }
    const { enemy, maxAlive } = b.def.summon;
    const alive = this.enemies.countActive(true) + this.pendingSpawns;
    const n = Math.min(ev.count, maxAlive - alive);
    for (let i = 0; i < n; i++) this.telegraphSpawn(enemy);
  }

  /** Peringatan visual sebelum serangan; bentuknya berbeda per serangan. */
  private drawBossTelegraph(now: number, b: BossBrain): void {
    const g = this.bossFx;
    g.clear();
    const s = b.step;
    if (!s || s.type !== 'telegraph') return;
    const calm = services(this).save.current.settings.reduceFlashes;
    // 180 ms per keadaan = 2,8 kedip/detik (batas aman fotosensitif: 3/detik, addendum A.4).
    const alpha = calm || Math.floor(now / 180) % 2 === 0 ? 0.95 : 0.45;
    const { x, y } = this.boss;
    const r = b.def.radius;
    const p = b.stepProgress;
    if (s.attack === 'spiral') {
      // Tiga lengan yang berputar: petunjuk bahwa peluru akan keluar berurutan.
      g.lineStyle(2, 0xa884f3, alpha);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + p * Math.PI * 2;
        g.lineBetween(
          x + Math.cos(a) * (r + 4),
          y + Math.sin(a) * (r + 4),
          x + Math.cos(a) * (r + 26),
          y + Math.sin(a) * (r + 26),
        );
      }
    } else if (s.attack === 'ring') {
      g.lineStyle(2, 0xfb6b1d, alpha).strokeCircle(x, y, r + 26 - p * 18);
    } else if (s.attack === 'dash') {
      const reach = (b.def.dashSpeed * 550) / 1000 + r;
      const { x: dx, y: dy } = b.dashDir;
      g.lineStyle(3, 0xf9c22b, alpha);
      for (let d = r; d < reach; d += 14) {
        g.lineBetween(x + dx * d, y + dy * d, x + dx * (d + 8), y + dy * (d + 8));
      }
    } else {
      g.fillStyle(0xd5e04b, alpha);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + p * Math.PI;
        g.fillCircle(x + Math.cos(a) * (r + 12), y + Math.sin(a) * (r + 12), 3);
      }
    }
  }

  private onBulletHitsBoss(bullet: Bullet): void {
    if (!bullet.active || this.ended || !this.brain || this.brain.mode === 'dead') return;
    const damage = bullet.damage;
    // Satu peluru = satu damage: dimatikan sebelum HP dikurangi (regresi bug versi Java).
    bullet.kill();
    this.applyBossDamage(damage);
  }

  private applyBossDamage(amount: number): string {
    const b = this.brain;
    if (!b) return 'ignored';
    const result = b.damage(amount);
    if (result === 'ignored') return result;
    this.boss.flash(this.now, services(this).save.current.settings.reduceFlashes);
    this.emitBossHud();
    if (result === 'hit') this.sfx('sfx_boss_hit', this.boss.x);
    if (result === 'phase') this.onBossPhase(b);
    if (result === 'dead') this.onBossKilled(b);
    return result;
  }

  private onBossPhase(b: BossBrain): void {
    this.boss.setVelocity(0, 0);
    this.boss.playAnim('transition');
    this.sfx('sfx_boss_phase', this.boss.x);
    this.bossFx.clear();
    this.clearEnemyBullets();
    const svc = services(this);
    svc.events.emit('hud:banner', tr(this)('banner.phase', { phase: b.phase + 1 }));
    if (svc.save.current.settings.screenShake) this.cameras.main.shake(200, 0.008);
  }

  private onBossKilled(b: BossBrain): void {
    this.combo.addKill(b.def.score, this.now);
    this.defeatedKinds.add(this.stage.boss!);
    this.emitScore();
    this.bossFx.clear();
    this.clearEnemyBullets();
    for (const c of this.enemies.getChildren()) {
      const e = c as Enemy;
      if (e.active) {
        this.playDeathFx(e);
        e.kill();
      }
    }
    this.boss.clearTint();
    this.boss.setVelocity(0, 0);
    (this.boss.body as Phaser.Physics.Arcade.Body).enable = false;
    this.boss.playAnim('death');
    this.sfx('sfx_boss_death', this.boss.x);
    this.tweens.add({ targets: this.boss, alpha: 0, delay: 900, duration: 500 });
    this.endRun(true);
  }

  private clearEnemyBullets(): void {
    for (const c of this.enemyBullets.getChildren()) if (c.active) (c as Bullet).kill();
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
    return e?.spawn(kind, GAMEPLAY.enemies[kind], x, y, this.now, phase) ?? null;
  }

  private onWaveEvent(ev: WaveEvent): void {
    const events = services(this).events;
    switch (ev.type) {
      case 'waveStart':
        events.emit('hud:wave', ev.wave, ev.total);
        events.emit('hud:banner', tr(this)('banner.wave', { wave: ev.wave, total: ev.total }));
        this.sfx('sfx_wave_start');
        break;
      case 'waveCleared':
        // Antar-wave, juga sebelum boss; tidak setelah wave terakhir yang menutup stage.
        if (ev.wave < this.director.totalWaves || this.stage.boss) {
          this.upgradeDueAt = this.now + UPGRADE_DELAY_MS;
        }
        if (ev.noHit) {
          this.combo.addBonus(GAMEPLAY.scoring.noHitWaveBonus);
          this.emitScore();
          events.emit(
            'hud:banner',
            tr(this)('banner.noHit', { bonus: GAMEPLAY.scoring.noHitWaveBonus }),
          );
        }
        break;
      case 'stageCleared':
        if (this.stage.boss) this.startBoss();
        else this.endRun(true);
        break;
    }
  }

  // ---------- Alur ----------

  openPause(): void {
    services(this).events.emit('game:pause');
    this.scene.launch(SceneKeys.Pause, {
      stageId: this.stageId,
      characterId: this.characterId,
      upgrades: this.upgrades.summary(this.upgradeName),
    });
    this.scene.pause();
  }

  /** Pindah tab atau jendela di tengah permainan: jeda, supaya pemain tidak diserang tanpa melihat. */
  private pauseWhenUnfocused(): void {
    const pause = (): void => {
      // Scene yang sudah dijeda (jeda, pilih upgrade) atau stage yang sudah selesai dibiarkan.
      if (!this.ended && this.scene.isActive()) this.openPause();
    };
    const events = [Phaser.Core.Events.BLUR, Phaser.Core.Events.HIDDEN];
    for (const e of events) this.game.events.on(e, pause);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const e of events) this.game.events.off(e, pause);
    });
  }

  /** Menjeda game dan menawarkan upgrade; false bila semua upgrade sudah mentok. */
  private openUpgradePick(): boolean {
    const offered = this.upgrades.offer(this.upgradeRng, GAMEPLAY.upgrades.choices);
    if (offered.length === 0) return false;
    this.sfx('sfx_upgrade_open');
    this.scene.launch(SceneKeys.UpgradePick, {
      options: offered.map((d) => ({
        id: d.id,
        name: this.upgradeName(d.id),
        description: tr(this)(`upgrade.${d.id}.desc`),
        level: this.upgrades.count(d.id) + 1,
        maxLevel: d.maxStacks,
      })),
    });
    this.scene.pause();
    return true;
  }

  private applyUpgrade(id: string): void {
    if (!UPGRADE_IDS.includes(id as UpgradeId) || !this.upgrades.take(id as UpgradeId)) return;
    const before = this.stats.bonusHp;
    this.stats = this.upgrades.stats(GAMEPLAY, this.meta);
    const events = services(this).events;
    if (this.stats.bonusHp > before) {
      this.health.raiseMaxHp(this.stats.bonusHp - before);
      events.emit('hud:hp', this.health.hp, this.health.maxHp);
    }
    events.emit('hud:banner', this.upgradeName(id as UpgradeId).toUpperCase());
    this.sfx('sfx_upgrade_pick');
  }

  endRun(win: boolean): void {
    if (this.ended) return;
    this.ended = true;
    this.physics.pause();
    this.player.setAlpha(1);
    this.eye.setAlpha(1);
    if (!win) {
      this.playerAnim = 'death';
      this.player.play(animKey(CHARACTER_SPRITES[this.character.id].body, 'death'));
      this.eye.setVisible(false);
    }
    const svc = services(this);
    svc.audio.stopMusic(400);
    // Kemenangan atas boss: jingle menunggu bunyi hancurnya boss.
    const jingle = win ? 'sfx_win' : 'sfx_lose';
    if (win && this.brain) this.time.delayedCall(900, () => this.sfx(jingle));
    else this.sfx(jingle);
    const score = this.combo.score;
    const rank = win ? rankFor(score, this.stage.ranks) : null;
    const prev = svc.save.current.progress[this.stageId];
    const newBest = win && score > (prev?.bestScore ?? 0);
    const kinds = [...this.defeatedKinds];
    const unlocked = svc.save.current.codex;
    const newEntries = kinds.filter((k) => !unlocked.includes(k));
    const memoryGain = memoryEarned(score, win, win && !prev?.cleared, GAMEPLAY.meta.earn);
    // Sel yang syaratnya terpenuhi berkat kemenangan ini (dihitung dari progres setelah run).
    const progressAfter = {
      ...svc.save.current.progress,
      [this.stageId]: {
        cleared: (prev?.cleared ?? false) || win,
        bestScore: prev?.bestScore ?? 0,
        bestRank: prev?.bestRank ?? null,
      },
    };
    const newCharacters = newlyUnlocked(
      CHARACTERS,
      progressAfter,
      svc.save.current.unlockedCharacters,
    );
    const result: RunResult = {
      stageId: this.stageId,
      win,
      score,
      rank,
      bestCombo: this.combo.bestCombo,
      newBest,
      newEntries,
      fact: pickFact(
        codexOf(this),
        { newIds: newEntries, defeated: kinds, unlocked },
        this.upgradeRng,
      ),
      memory: { earned: memoryGain, total: svc.save.current.immuneMemory + memoryGain },
      newCharacters,
    };
    svc.events.emit('hud:banner', tr(this)(win ? 'result.win' : 'result.lose'));
    svc.events.emit('game:over', result);
    void svc.save
      .update((d) => {
        const p = d.progress[this.stageId] ?? { cleared: false, bestScore: 0, bestRank: null };
        d.progress[this.stageId] = {
          cleared: p.cleared || win,
          bestScore: win ? Math.max(p.bestScore, score) : p.bestScore,
          bestRank: rank ? betterRank(p.bestRank, rank) : p.bestRank,
        };
        d.codex = [...new Set([...d.codex, ...kinds])];
        d.immuneMemory += memoryGain;
        d.unlockedCharacters = [...new Set([...d.unlockedCharacters, ...newCharacters])];
      })
      .then(() =>
        this.time.delayedCall(this.brain && win ? BOSS_END_DELAY_MS : END_DELAY_MS, () =>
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
    this.emitAbilityHud(this.now, true);
    this.emitScore();
  }

  /** Memutar SFX; bila posisi X diberikan, suaranya digeser ke sisi kejadian. */
  private sfx(key: SfxKey, x?: number): void {
    services(this).audio.playSfx(key, x === undefined ? 0 : panFor(x, this.scale.width));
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
      hitInvulnMs: this.health.hitInvulnMs,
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
      dashReady: this.now >= this.dashReadyAt,
      elapsedMs: Math.round(this.now),
      upgrades: this.upgrades.summary(this.upgradeName),
      characterId: this.characterId,
      breath: { phase: this.lastBreathPhase, radial: Math.round(this.breathRadial) },
      inMucus: inMucus(this.stage.mucus, this.player.x, this.player.y),
      meta: { ...this.meta },
      powerups: this.powerUps.active(this.now).map((a) => ({
        kind: a.kind,
        leftMs: Math.round(this.powerUps.leftMs(a.kind, this.now)),
      })),
      fireIntervalNow: this.fireIntervalNow(this.now),
      abilityId: this.character.ability?.id ?? null,
      abilityReady: this.abilityClock.fraction(this.now),
      enemyKinds: this.enemies
        .getChildren()
        .filter((c) => c.active)
        .map((c) => (c as Enemy).kind),
      enemySlowed: this.enemies
        .getChildren()
        .filter((c) => c.active)
        .map((c) => (c as Enemy).isSlowed(this.now)),
      enemySpeeds: this.enemies
        .getChildren()
        .filter((c) => c.active)
        .map((c) =>
          Math.round(((c as Enemy).body as Phaser.Physics.Arcade.Body).velocity.length()),
        ),
      shotsFired: this.shotsFired,
      feverAlpha: this.feverAlpha,
      playerBulletVelocities: this.playerBullets
        .getChildren()
        .filter((c) => c.active)
        .map((c) => {
          const v = (c.body as Phaser.Physics.Arcade.Body).velocity;
          return { x: Math.round(v.x), y: Math.round(v.y) };
        }),
      stats: { ...this.stats },
      damageTaken: this.damageTaken,
      boss: this.brain
        ? {
            x: Math.round(this.boss.x),
            y: Math.round(this.boss.y),
            radius: this.brain.def.radius,
            hp: this.brain.hp,
            maxHp: this.brain.def.hp,
            phase: this.brain.phase + 1,
            mode: this.brain.mode,
            step: this.brain.step?.type ?? null,
          }
        : null,
      current: { phase: this.current.phase, vx: Math.round(this.current.vx) },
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
        this.onEnemyKilled(e, false);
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

  /** Menembakkan satu peluru pemain dari posisi pemain ke arah (dx, dy). */
  debugFireBullet(dx: number, dy: number): void {
    const len = Math.hypot(dx, dy) || 1;
    const b = this.playerBullets.get(this.player.x, this.player.y) as Bullet | null;
    b?.fire(this.player.x, this.player.y, dx / len, dy / len, {
      speed: this.stats.bulletSpeed,
      radius: GAMEPLAY.weapon.bulletRadius,
      damage: this.stats.damage,
      range: this.stats.bulletRange,
    });
  }

  /** Mengaktifkan power-up langsung, tanpa pickup. */
  debugActivatePowerUp(kind: string): void {
    if (!(POWERUP_KINDS as readonly string[]).includes(kind)) {
      throw new Error(`power-up tidak dikenal: ${kind}`);
    }
    this.activatePowerUp(kind as PowerUpKind);
  }

  /** Memunculkan satu musuh tepat di (x, y), tanpa telegraf. */
  debugSpawnAt(kind: string, x: number, y: number): boolean {
    if (!ENEMY_KINDS.includes(kind as EnemyKind)) {
      throw new Error(`jenis musuh tidak dikenal: ${kind}`);
    }
    return this.spawnEnemy(kind as EnemyKind, x, y, 0) !== null;
  }

  debugStartBoss(): void {
    this.bossStage = true;
    this.debugKillAll();
    this.startBoss();
  }

  debugDamageBoss(n: number): string {
    return this.applyBossDamage(n);
  }

  /** Menembakkan satu peluru pemain tepat di posisi boss (uji satu peluru = satu damage). */
  debugShootBoss(): void {
    const b = this.playerBullets.get(this.boss.x, this.boss.y) as Bullet | null;
    b?.fire(this.boss.x, this.boss.y, 1, 0, {
      speed: 1,
      radius: GAMEPLAY.weapon.bulletRadius,
      damage: GAMEPLAY.weapon.damage,
      range: GAMEPLAY.weapon.bulletRange,
    });
  }

  /** Memberi upgrade langsung, tanpa layar pilihan. */
  debugGrantUpgrade(id: string): void {
    this.applyUpgrade(id);
  }

  /** Melompat ke titik tertentu dalam siklus arus. */
  debugSetCurrentTime(ms: number): void {
    this.currentElapsed = ms;
  }

  /** Melompat ke titik tertentu dalam siklus napas. */
  debugSetBreathTime(ms: number): void {
    this.breathElapsed = ms;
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
    if (!PICKUP_KINDS.includes(kind as PickupKind)) {
      throw new Error(`pickup tidak dikenal: ${kind}`);
    }
    this.spawnPickup(kind as PickupKind, this.player.x + 30, this.player.y);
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
