/**
 * Tipe & validasi data gameplay (src/data/*.json). Validasi dijalankan saat Boot dan di unit test,
 * sehingga data rusak gagal cepat dengan pesan berisi path field — bukan NaN diam-diam di tengah game.
 */
import type { Rank } from '../save/SaveData';

export const ENEMY_KINDS = ['bacil', 'coccus', 'influenza', 'spore', 'splitter'] as const;
export type EnemyKind = (typeof ENEMY_KINDS)[number];

export const PICKUP_KINDS = ['sayur', 'barbel', 'vitaminC', 'antibody', 'fever'] as const;
export type PickupKind = (typeof PICKUP_KINDS)[number];

/** Power-up sementara (GDD §3.10); sayur dan barbel efeknya langsung dan tetap. */
export const POWERUP_KINDS = ['vitaminC', 'antibody', 'fever'] as const;
export type PowerUpKind = (typeof POWERUP_KINDS)[number];

export interface PowerUpsData {
  /** Lama tiap power-up aktif; mengambil yang sama lagi menyegarkan, tidak menumpuk. */
  durationMs: number;
  /** Vitamin C: laju tembak dikali faktor ini. */
  vitaminC: { fireRateFactor: number };
  /** Antibodi: peluru pemain membelok ke musuh terdekat dalam jangkauan. */
  antibody: { turnRateDegPerSec: number; seekRange: number };
  /** Demam: aura di sekitar pemain melukai musuh tiap `tickMs`. */
  fever: { radius: number; damage: number; tickMs: number };
}

/** `turret` = diam di tempat dan menembak (spora jamur); memakai `ranged` untuk pola tembaknya. */
export type EnemyBehavior = 'chase' | 'swarm' | 'ranged' | 'turret';

export interface DropEntry {
  item: PickupKind;
  chance: number;
}

export interface RangedDef {
  preferredDistance: number;
  fireIntervalMs: number;
  bulletSpeed: number;
  bulletRadius: number;
  bulletDamage: number;
  bulletLifetimeMs: number;
}

export interface EnemyDef {
  behavior: EnemyBehavior;
  hp: number;
  speed: number;
  radius: number;
  score: number;
  contactDamage: number;
  drops: DropEntry[];
  ranged?: RangedDef;
  /** Layu sendiri setelah sekian ms (tanpa skor/drop); mencegah turret menahan wave tanpa akhir. */
  lifetimeMs?: number;
  /** Saat mati, musuh ini membelah menjadi beberapa musuh lain (virus pembelah). */
  splitInto?: { kind: EnemyKind; count: number };
}

/** Entri Ensiklopedia: satu per jenis musuh dan boss. */
export type CodexId = EnemyKind | BossKind;

export interface CodexSource {
  /** Lembaga, mis. "CDC". */
  name: string;
  title: string;
  url: string;
  /** Tanggal terbit/pembaruan halaman sumber (YYYY-MM-DD). */
  pageDate: string;
}

export interface CodexFact {
  text: string;
  source: CodexSource;
}

export interface CodexEntry {
  id: CodexId;
  name: string;
  kind: string;
  /** Perilaku di dalam game (bukan klaim medis). */
  inGame: string;
  facts: CodexFact[];
}

export interface CodexData {
  /** Kapan fakta-fakta ini terakhir dicocokkan dengan sumbernya (YYYY-MM-DD). */
  checkedAt: string;
  disclaimer: string;
  entries: CodexEntry[];
}

export const UPGRADE_IDS = [
  'fireRate',
  'damage',
  'pierce',
  'multishot',
  'bulletSpeed',
  'moveSpeed',
  'magnet',
  'maxHp',
  'dashCooldown',
] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];

export interface UpgradeDef {
  id: UpgradeId;
  /** Besar bonus per tingkat; artinya bergantung pada `id` (lihat core/upgrades.ts). */
  amount: number;
  maxStacks: number;
}

export interface UpgradesData {
  /** Jumlah pilihan yang ditawarkan antar-wave. */
  choices: number;
  multishotSpreadDeg: number;
  list: UpgradeDef[];
}

/** Peningkatan permanen yang dibeli dengan Memori Imun (GDD §3.11). */
export const META_PERK_IDS = [
  'fireRate',
  'moveSpeed',
  'dashCooldown',
  'magnet',
  'hitInvuln',
] as const;
export type MetaPerkId = (typeof META_PERK_IDS)[number];

/** Batas total bonus permanen per stat (GDD §3.11: maks +15%). */
export const META_CAP = 0.15;

export interface MetaPerkDef {
  id: MetaPerkId;
  /** Bonus per tingkat sebagai pecahan (0.03 = 3%). */
  amount: number;
  maxLevel: number;
  /** Harga tingkat pertama; tingkat ke-n berharga `baseCost * n`. */
  baseCost: number;
}

export interface MetaData {
  earn: {
    /** Skor per 1 Memori Imun. */
    perScore: number;
    /** Faktor skor bila kalah (0..1). */
    lossFactor: number;
    /** Bonus sekali per stage, saat pertama kali dimenangkan. */
    firstClearBonus: number;
  };
  perks: MetaPerkDef[];
}

export interface GameplayData {
  /** Lendir paru-paru: pengali kecepatan di dalam genangan. */
  mucus: { playerFactor: number; enemyFactor: number };
  meta: MetaData;
  powerups: PowerUpsData;
  player: {
    speed: number;
    radius: number;
    maxHp: number;
    hitInvulnMs: number;
    dash: { speed: number; durationMs: number; cooldownMs: number; invulnMs: number };
  };
  weapon: {
    fireIntervalMs: number;
    bulletSpeed: number;
    bulletRange: number;
    bulletRadius: number;
    damage: number;
  };
  enemies: Record<EnemyKind, EnemyDef>;
  pickups: { lifetimeMs: number; radius: number; magnetRadius: number; magnetSpeed: number };
  combo: { windowMs: number; killsPerStep: number; maxMultiplier: number };
  spawn: { safeRadius: number; telegraphMs: number; edgeMargin: number };
  scoring: { noHitWaveBonus: number };
  pools: { playerBullets: number; enemyBullets: number; enemies: number; pickups: number };
  bosses: Record<BossKind, BossDef>;
  upgrades: UpgradesData;
}

export const BOSS_KINDS = ['sepsis', 'influenzaPrime'] as const;
export type BossKind = (typeof BOSS_KINDS)[number];

export const BOSS_ATTACKS = ['ring', 'dash', 'summon', 'spiral'] as const;
export type BossAttack = (typeof BOSS_ATTACKS)[number];

/** Telegraf minimum sebelum serangan boss (GDD §3.7). */
export const MIN_TELEGRAPH_MS = 500;

export type BossStep =
  | { type: 'chase'; ms: number }
  | { type: 'rest'; ms: number }
  | { type: 'telegraph'; attack: BossAttack; ms: number }
  | { type: 'attack'; attack: BossAttack; ms: number; count: number };

export interface BossDef {
  hp: number;
  radius: number;
  score: number;
  contactDamage: number;
  introMs: number;
  transitionMs: number;
  /** Fraksi HP (menurun) tempat fase berikutnya dimulai. */
  phaseThresholds: number[];
  dashSpeed: number;
  bullet: { speed: number; radius: number; damage: number; lifetimeMs: number };
  summon: { enemy: EnemyKind; maxAlive: number };
  phases: { speed: number; steps: BossStep[] }[];
}

export interface CurrentDef {
  direction: 1 | -1;
  strength: number;
  calmMs: number;
  warningMs: number;
  surgeMs: number;
  rampMs: number;
  enemyFactor: number;
  pickupFactor: number;
}

export interface SpawnGroup {
  enemy: EnemyKind;
  count: number;
  intervalMs: number;
  delayMs: number;
}

export interface WaveDef {
  maxDurationMs: number;
  spawns: SpawnGroup[];
}

/** Napas paru-paru (GDD §3.8): menarik ke tengah (tarik napas) lalu mendorong keluar (embus). */
export interface BreathDef {
  calmMs: number;
  warningMs: number;
  inhaleMs: number;
  exhaleMs: number;
  rampMs: number;
  /** Kecepatan dorong radial dasar (px/detik). */
  strength: number;
  enemyFactor: number;
  pickupFactor: number;
}

/** Genangan lendir yang memperlambat (koordinat arena logis 640x360). */
export interface MucusPatch {
  x: number;
  y: number;
  r: number;
}

export interface StageDef {
  seed: number;
  ranks: Record<Exclude<Rank, 'C'>, number>;
  waveBreakMs: number;
  advanceWhenRemainingFraction: number;
  waves: WaveDef[];
  /** Boss yang muncul setelah wave terakhir. */
  boss?: BossKind;
  current?: CurrentDef;
  breath?: BreathDef;
  mucus?: MucusPatch[];
}

export type StagesData = Record<string, StageDef>;

/** Sel imun yang bisa dimainkan (GDD §3.5). Neutrofil adalah dasar; yang lain mengubahnya lewat angka ini. */
export const CHARACTER_IDS = ['neutrophil', 'macrophage', 'tcell'] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

/** Kemampuan aktif (tombol Q / klik kanan / RB). */
export type AbilityDef =
  | {
      id: 'net';
      cooldownMs: number;
      /** Musuh dalam radius ini diperlambat. */
      radius: number;
      /** Pengali kecepatan musuh yang terkena (0..1). */
      slowFactor: number;
      durationMs: number;
    }
  | {
      id: 'perforin';
      cooldownMs: number;
      /** Pengali damage tembakan terisi (dari damage senjata). */
      damageFactor: number;
      /** Jumlah musuh tambahan yang ditembus. */
      pierce: number;
      rangeFactor: number;
      /** Pengali jari-jari peluru. */
      radiusFactor: number;
    }
  | {
      id: 'phagocytosis';
      cooldownMs: number;
      range: number;
      /** Lebar busur di depan arah bidik (derajat). */
      arcDeg: number;
      /** Hanya musuh dengan HP sampai segini yang bisa ditelan. */
      maxEnemyHp: number;
      maxTargets: number;
      /** Hati pulih 1 bila yang ditelan sedikitnya segini. */
      healAtLeast: number;
    };

export interface CharacterDef {
  id: CharacterId;
  /** false = belum bisa dimainkan sama sekali (belum ada sprite/senjatanya). */
  available: boolean;
  /** Stage yang harus dimenangkan untuk membuka; null = terbuka sejak awal. */
  unlockStage: string | null;
  /** Tambahan hati maksimum di atas `player.maxHp`. */
  maxHpBonus: number;
  /** Jari-jari tubuh (hitbox) dalam piksel. */
  radius: number;
  /** Kemampuan aktif; null = belum punya. */
  ability: AbilityDef | null;
  moveSpeedFactor: number;
  /** Pengali jeda tembak: >1 = lebih lambat. */
  fireIntervalFactor: number;
  weapon: {
    /** Granula tiap tembakan sebelum upgrade Tembakan Ganda. */
    shots: number;
    /** Sudut antar granula (derajat); kosong = `upgrades.multishotSpreadDeg`. */
    spreadDeg?: number;
    /** Pengali jarak tembak (`weapon.bulletRange`). */
    rangeFactor: number;
    /** Musuh tambahan yang ditembus tiap granula (di atas upgrade Granula Tembus). */
    pierce: number;
    damageFactor: number;
  };
}

export type CharactersData = Record<CharacterId, CharacterDef>;

export class DataError extends Error {}

type Obj = Record<string, unknown>;

function obj(v: unknown, path: string): Obj {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new DataError(`${path}: harus objek`);
  }
  return v as Obj;
}

function num(
  v: unknown,
  path: string,
  opts: { min?: number; max?: number; int?: boolean } = {},
): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new DataError(`${path}: harus angka`);
  if (opts.int && !Number.isInteger(v)) throw new DataError(`${path}: harus bilangan bulat`);
  if (opts.min !== undefined && v < opts.min) throw new DataError(`${path}: minimal ${opts.min}`);
  if (opts.max !== undefined && v > opts.max) throw new DataError(`${path}: maksimal ${opts.max}`);
  return v;
}

function arr(v: unknown, path: string): unknown[] {
  if (!Array.isArray(v)) throw new DataError(`${path}: harus array`);
  return v;
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[], path: string): T {
  if (typeof v !== 'string' || !allowed.includes(v as T)) {
    throw new DataError(`${path}: harus salah satu dari ${allowed.join(', ')}`);
  }
  return v as T;
}

const pos = { min: 0.0001 };
const nonNeg = { min: 0 };

/** Upgrade yang bonusnya harus bilangan bulat (jumlah, bukan persentase). */
const COUNT_UPGRADES: readonly UpgradeId[] = ['pierce', 'multishot', 'maxHp'];

function text(v: unknown, path: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new DataError(`${path}: harus teks`);
  return v;
}

/** Teks fakta harus muat di layar (±3 baris) dan tidak panjang berlebihan. */
const MAX_FACT_CHARS = 190;
/** Jumlah huruf semua fakta satu entri; layar detail hanya muat ±11 baris. */
const MAX_ENTRY_CHARS = 360;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function validateCodex(raw: unknown): CodexData {
  const o = obj(raw, 'codex');
  const checkedAt = text(o.checkedAt, 'codex.checkedAt');
  if (!ISO_DATE.test(checkedAt)) throw new DataError('codex.checkedAt: harus YYYY-MM-DD');
  const entries = arr(o.entries, 'codex.entries').map((v, i): CodexEntry => {
    const path = `codex.entries[${i}]`;
    const e = obj(v, path);
    const facts = arr(e.facts, `${path}.facts`).map((fv, fi): CodexFact => {
      const fp = `${path}.facts[${fi}]`;
      const f = obj(fv, fp);
      const t = text(f.text, `${fp}.text`);
      if (t.length > MAX_FACT_CHARS) {
        throw new DataError(`${fp}.text: maksimal ${MAX_FACT_CHARS} karakter (ada ${t.length})`);
      }
      const s = obj(f.source, `${fp}.source`);
      const url = text(s.url, `${fp}.source.url`);
      const pageDate = text(s.pageDate, `${fp}.source.pageDate`);
      if (!url.startsWith('https://')) throw new DataError(`${fp}.source.url: harus https://`);
      if (!ISO_DATE.test(pageDate)) throw new DataError(`${fp}.source.pageDate: harus YYYY-MM-DD`);
      return {
        text: t,
        source: {
          name: text(s.name, `${fp}.source.name`),
          title: text(s.title, `${fp}.source.title`),
          url,
          pageDate,
        },
      };
    });
    const total = facts.reduce((n, f) => n + f.text.length, 0);
    if (total > MAX_ENTRY_CHARS) {
      throw new DataError(
        `${path}.facts: total maksimal ${MAX_ENTRY_CHARS} karakter (ada ${total})`,
      );
    }
    if (facts.length < 2 || facts.length > 4) {
      throw new DataError(`${path}.facts: harus 2-4 fakta (ada ${facts.length})`);
    }
    return {
      id: oneOf(e.id, [...ENEMY_KINDS, ...BOSS_KINDS], `${path}.id`),
      name: text(e.name, `${path}.name`),
      kind: text(e.kind, `${path}.kind`),
      inGame: text(e.inGame, `${path}.inGame`),
      facts,
    };
  });
  const ids = entries.map((e) => e.id);
  if (new Set(ids).size !== ids.length) throw new DataError('codex.entries: id tidak boleh ganda');
  for (const k of [...ENEMY_KINDS, ...BOSS_KINDS]) {
    if (!ids.includes(k)) throw new DataError(`codex.entries: entri "${k}" belum ada`);
  }
  return { checkedAt, disclaimer: text(o.disclaimer, 'codex.disclaimer'), entries };
}

function validateUpgrades(raw: unknown): UpgradesData {
  const o = obj(raw, 'upgrades');
  const list = arr(o.list, 'upgrades.list').map((v, i): UpgradeDef => {
    const path = `upgrades.list[${i}]`;
    const u = obj(v, path);
    const id = oneOf(u.id, UPGRADE_IDS, `${path}.id`);
    const def = {
      id,
      amount: num(u.amount, `${path}.amount`, {
        ...pos,
        int: COUNT_UPGRADES.includes(id),
      }),
      maxStacks: num(u.maxStacks, `${path}.maxStacks`, { min: 1, int: true }),
    };
    // Jeda dash adalah pengurangan: total bonus harus < 100%.
    if (id === 'dashCooldown' && def.amount * def.maxStacks >= 1) {
      throw new DataError(`${path}: total pengurangan jeda dash harus < 1`);
    }
    return def;
  });
  if (new Set(list.map((d) => d.id)).size !== list.length) {
    throw new DataError('upgrades.list: id tidak boleh ganda');
  }
  return {
    choices: num(o.choices, 'upgrades.choices', { min: 1, max: 3, int: true }),
    multishotSpreadDeg: num(o.multishotSpreadDeg, 'upgrades.multishotSpreadDeg', pos),
    list,
  };
}

function validateMeta(raw: unknown, upgrades: UpgradesData): MetaData {
  const o = obj(raw, 'meta');
  const e = obj(o.earn, 'meta.earn');
  const perks = arr(o.perks, 'meta.perks').map((v, i): MetaPerkDef => {
    const path = `meta.perks[${i}]`;
    const p = obj(v, path);
    const def: MetaPerkDef = {
      id: oneOf(p.id, META_PERK_IDS, `${path}.id`),
      amount: num(p.amount, `${path}.amount`, pos),
      maxLevel: num(p.maxLevel, `${path}.maxLevel`, { min: 1, int: true }),
      baseCost: num(p.baseCost, `${path}.baseCost`, { min: 1, int: true }),
    };
    // 1e-9: selisih pembulatan desimal (0.03 x 5 = 0.15000000000000002).
    if (def.amount * def.maxLevel > META_CAP + 1e-9) {
      throw new DataError(`${path}: total bonus maksimal ${META_CAP * 100}%`);
    }
    return def;
  });
  const ids = perks.map((p) => p.id);
  if (new Set(ids).size !== ids.length) throw new DataError('meta.perks: id tidak boleh ganda');
  for (const k of META_PERK_IDS) {
    if (!ids.includes(k)) throw new DataError(`meta.perks: peningkatan "${k}" belum ada`);
  }
  // Jeda dash memotong sebagian; gabungan upgrade antar-wave dan permanen harus < 100%.
  const dash = upgrades.list.find((d) => d.id === 'dashCooldown');
  const metaDash = perks.find((p) => p.id === 'dashCooldown')!;
  if (dash && dash.amount * dash.maxStacks + metaDash.amount * metaDash.maxLevel >= 1) {
    throw new DataError('meta.perks: gabungan pengurangan jeda dash harus < 1');
  }
  return {
    earn: {
      perScore: num(e.perScore, 'meta.earn.perScore', { min: 1, int: true }),
      lossFactor: num(e.lossFactor, 'meta.earn.lossFactor', { min: 0, max: 1 }),
      firstClearBonus: num(e.firstClearBonus, 'meta.earn.firstClearBonus', { min: 0, int: true }),
    },
    perks,
  };
}

function validatePowerUps(raw: unknown): PowerUpsData {
  const o = obj(raw, 'powerups');
  const vit = obj(o.vitaminC, 'powerups.vitaminC');
  const ab = obj(o.antibody, 'powerups.antibody');
  const fv = obj(o.fever, 'powerups.fever');
  return {
    durationMs: num(o.durationMs, 'powerups.durationMs', { min: 1000 }),
    vitaminC: {
      fireRateFactor: num(vit.fireRateFactor, 'powerups.vitaminC.fireRateFactor', {
        min: 1,
        max: 3,
      }),
    },
    antibody: {
      turnRateDegPerSec: num(ab.turnRateDegPerSec, 'powerups.antibody.turnRateDegPerSec', pos),
      seekRange: num(ab.seekRange, 'powerups.antibody.seekRange', pos),
    },
    fever: {
      radius: num(fv.radius, 'powerups.fever.radius', pos),
      damage: num(fv.damage, 'powerups.fever.damage', { min: 1, int: true }),
      tickMs: num(fv.tickMs, 'powerups.fever.tickMs', { min: 100 }),
    },
  };
}

function validateEnemy(raw: unknown, path: string): EnemyDef {
  const o = obj(raw, path);
  const behavior = oneOf(
    o.behavior,
    ['chase', 'swarm', 'ranged', 'turret'] as const,
    `${path}.behavior`,
  );
  const drops = arr(o.drops, `${path}.drops`).map((d, i) => {
    const dd = obj(d, `${path}.drops[${i}]`);
    return {
      item: oneOf(dd.item, PICKUP_KINDS, `${path}.drops[${i}].item`),
      chance: num(dd.chance, `${path}.drops[${i}].chance`, { min: 0, max: 1 }),
    };
  });
  const total = drops.reduce((s, d) => s + d.chance, 0);
  if (total > 1) throw new DataError(`${path}.drops: total peluang ${total} > 1`);
  const def: EnemyDef = {
    behavior,
    hp: num(o.hp, `${path}.hp`, { min: 1, int: true }),
    speed: num(o.speed, `${path}.speed`, nonNeg),
    radius: num(o.radius, `${path}.radius`, pos),
    score: num(o.score, `${path}.score`, { min: 0, int: true }),
    contactDamage: num(o.contactDamage, `${path}.contactDamage`, { min: 0, int: true }),
    drops,
  };
  if (behavior === 'ranged' || behavior === 'turret') {
    const r = obj(o.ranged, `${path}.ranged`);
    def.ranged = {
      preferredDistance: num(r.preferredDistance, `${path}.ranged.preferredDistance`, pos),
      fireIntervalMs: num(r.fireIntervalMs, `${path}.ranged.fireIntervalMs`, pos),
      bulletSpeed: num(r.bulletSpeed, `${path}.ranged.bulletSpeed`, pos),
      bulletRadius: num(r.bulletRadius, `${path}.ranged.bulletRadius`, pos),
      bulletDamage: num(r.bulletDamage, `${path}.ranged.bulletDamage`, { min: 1, int: true }),
      bulletLifetimeMs: num(r.bulletLifetimeMs, `${path}.ranged.bulletLifetimeMs`, pos),
    };
  }
  if (o.lifetimeMs !== undefined) {
    def.lifetimeMs = num(o.lifetimeMs, `${path}.lifetimeMs`, { min: 3000 });
  }
  if (o.splitInto !== undefined) {
    const sp = obj(o.splitInto, `${path}.splitInto`);
    def.splitInto = {
      kind: oneOf(sp.kind, ENEMY_KINDS, `${path}.splitInto.kind`),
      count: num(sp.count, `${path}.splitInto.count`, { min: 2, max: 4, int: true }),
    };
  }
  return def;
}

function validateBoss(raw: unknown, path: string): BossDef {
  const o = obj(raw, path);
  const b = obj(o.bullet, `${path}.bullet`);
  const sm = obj(o.summon, `${path}.summon`);
  const phases = arr(o.phases, `${path}.phases`).map((pv, pi) => {
    const pp = `${path}.phases[${pi}]`;
    const po = obj(pv, pp);
    const steps = arr(po.steps, `${pp}.steps`).map((sv, si): BossStep => {
      const sp = `${pp}.steps[${si}]`;
      const so = obj(sv, sp);
      const type = oneOf(so.type, ['chase', 'rest', 'telegraph', 'attack'] as const, `${sp}.type`);
      const ms = num(so.ms, `${sp}.ms`, pos);
      if (type === 'chase' || type === 'rest') return { type, ms };
      const attack = oneOf(so.attack, BOSS_ATTACKS, `${sp}.attack`);
      if (type === 'telegraph') {
        if (ms < MIN_TELEGRAPH_MS) {
          throw new DataError(`${sp}.ms: telegraf minimal ${MIN_TELEGRAPH_MS}`);
        }
        return { type, attack, ms };
      }
      const count = attack === 'dash' ? 1 : num(so.count, `${sp}.count`, { min: 1, int: true });
      return { type, attack, ms, count };
    });
    steps.forEach((s, i) => {
      if (s.type !== 'attack') return;
      const before = steps[i - 1];
      if (before?.type !== 'telegraph' || before.attack !== s.attack) {
        throw new DataError(
          `${pp}.steps[${i}]: serangan '${s.attack}' harus didahului telegrafnya`,
        );
      }
    });
    if (!steps.some((s) => s.type === 'rest')) {
      throw new DataError(`${pp}.steps: setiap fase butuh jeda rentan ('rest')`);
    }
    return { speed: num(po.speed, `${pp}.speed`, nonNeg), steps };
  });
  const thresholds = arr(o.phaseThresholds, `${path}.phaseThresholds`).map((t, i) =>
    num(t, `${path}.phaseThresholds[${i}]`, { min: 0.01, max: 0.99 }),
  );
  if (thresholds.length !== phases.length - 1) {
    throw new DataError(`${path}.phaseThresholds: harus ${phases.length - 1} nilai`);
  }
  if (thresholds.some((t, i) => i > 0 && t >= thresholds[i - 1]!)) {
    throw new DataError(`${path}.phaseThresholds: harus menurun`);
  }
  return {
    hp: num(o.hp, `${path}.hp`, { min: 1, int: true }),
    radius: num(o.radius, `${path}.radius`, pos),
    score: num(o.score, `${path}.score`, { min: 0, int: true }),
    contactDamage: num(o.contactDamage, `${path}.contactDamage`, { min: 1, int: true }),
    introMs: num(o.introMs, `${path}.introMs`, nonNeg),
    transitionMs: num(o.transitionMs, `${path}.transitionMs`, nonNeg),
    phaseThresholds: thresholds,
    dashSpeed: num(o.dashSpeed, `${path}.dashSpeed`, pos),
    bullet: {
      speed: num(b.speed, `${path}.bullet.speed`, pos),
      radius: num(b.radius, `${path}.bullet.radius`, pos),
      damage: num(b.damage, `${path}.bullet.damage`, { min: 1, int: true }),
      lifetimeMs: num(b.lifetimeMs, `${path}.bullet.lifetimeMs`, pos),
    },
    summon: {
      enemy: oneOf(sm.enemy, ENEMY_KINDS, `${path}.summon.enemy`),
      maxAlive: num(sm.maxAlive, `${path}.summon.maxAlive`, { min: 1, int: true }),
    },
    phases,
  };
}

function validateBreath(raw: unknown, path: string): BreathDef {
  const o = obj(raw, path);
  const inhaleMs = num(o.inhaleMs, `${path}.inhaleMs`, pos);
  const exhaleMs = num(o.exhaleMs, `${path}.exhaleMs`, pos);
  return {
    calmMs: num(o.calmMs, `${path}.calmMs`, pos),
    warningMs: num(o.warningMs, `${path}.warningMs`, { min: MIN_TELEGRAPH_MS }),
    inhaleMs,
    exhaleMs,
    rampMs: num(o.rampMs, `${path}.rampMs`, { min: 1, max: Math.min(inhaleMs, exhaleMs) / 2 }),
    strength: num(o.strength, `${path}.strength`, pos),
    enemyFactor: num(o.enemyFactor, `${path}.enemyFactor`, { min: 0, max: 2 }),
    pickupFactor: num(o.pickupFactor, `${path}.pickupFactor`, { min: 0, max: 2 }),
  };
}

function validateMucus(raw: unknown, path: string): MucusPatch[] {
  return arr(raw, path).map((v, i) => {
    const m = obj(v, `${path}[${i}]`);
    return {
      x: num(m.x, `${path}[${i}].x`, { min: 0, max: 640 }),
      y: num(m.y, `${path}[${i}].y`, { min: 0, max: 360 }),
      r: num(m.r, `${path}[${i}].r`, { min: 8, max: 120 }),
    };
  });
}

function validateCurrent(raw: unknown, path: string): CurrentDef {
  const o = obj(raw, path);
  const direction = num(o.direction, `${path}.direction`);
  if (direction !== 1 && direction !== -1) {
    throw new DataError(`${path}.direction: harus 1 atau -1`);
  }
  const surgeMs = num(o.surgeMs, `${path}.surgeMs`, pos);
  return {
    direction,
    strength: num(o.strength, `${path}.strength`, pos),
    calmMs: num(o.calmMs, `${path}.calmMs`, pos),
    warningMs: num(o.warningMs, `${path}.warningMs`, { min: MIN_TELEGRAPH_MS }),
    surgeMs,
    rampMs: num(o.rampMs, `${path}.rampMs`, { min: 1, max: surgeMs / 2 }),
    enemyFactor: num(o.enemyFactor, `${path}.enemyFactor`, { min: 0, max: 2 }),
    pickupFactor: num(o.pickupFactor, `${path}.pickupFactor`, { min: 0, max: 2 }),
  };
}

export function validateGameplay(raw: unknown): GameplayData {
  const o = obj(raw, 'gameplay');
  const p = obj(o.player, 'player');
  const d = obj(p.dash, 'player.dash');
  const w = obj(o.weapon, 'weapon');
  const e = obj(o.enemies, 'enemies');
  const pk = obj(o.pickups, 'pickups');
  const c = obj(o.combo, 'combo');
  const s = obj(o.spawn, 'spawn');
  const sc = obj(o.scoring, 'scoring');
  const pl = obj(o.pools, 'pools');
  const enemies = {} as Record<EnemyKind, EnemyDef>;
  for (const k of ENEMY_KINDS) enemies[k] = validateEnemy(e[k], `enemies.${k}`);
  for (const k of Object.keys(e)) {
    if (!ENEMY_KINDS.includes(k as EnemyKind))
      throw new DataError(`enemies.${k}: jenis musuh tidak dikenal`);
  }
  const bo = obj(o.bosses, 'bosses');
  const bosses = {} as Record<BossKind, BossDef>;
  for (const k of BOSS_KINDS) bosses[k] = validateBoss(bo[k], `bosses.${k}`);
  const upgrades = validateUpgrades(o.upgrades);
  return {
    bosses,
    upgrades,
    meta: validateMeta(o.meta, upgrades),
    mucus: {
      playerFactor: num(obj(o.mucus, 'mucus').playerFactor, 'mucus.playerFactor', {
        min: 0.1,
        max: 1,
      }),
      enemyFactor: num(obj(o.mucus, 'mucus').enemyFactor, 'mucus.enemyFactor', {
        min: 0.1,
        max: 1,
      }),
    },
    powerups: validatePowerUps(o.powerups),
    player: {
      speed: num(p.speed, 'player.speed', pos),
      radius: num(p.radius, 'player.radius', pos),
      maxHp: num(p.maxHp, 'player.maxHp', { min: 1, int: true }),
      hitInvulnMs: num(p.hitInvulnMs, 'player.hitInvulnMs', nonNeg),
      dash: {
        speed: num(d.speed, 'player.dash.speed', pos),
        durationMs: num(d.durationMs, 'player.dash.durationMs', pos),
        cooldownMs: num(d.cooldownMs, 'player.dash.cooldownMs', nonNeg),
        invulnMs: num(d.invulnMs, 'player.dash.invulnMs', nonNeg),
      },
    },
    weapon: {
      fireIntervalMs: num(w.fireIntervalMs, 'weapon.fireIntervalMs', pos),
      bulletSpeed: num(w.bulletSpeed, 'weapon.bulletSpeed', pos),
      bulletRange: num(w.bulletRange, 'weapon.bulletRange', pos),
      bulletRadius: num(w.bulletRadius, 'weapon.bulletRadius', pos),
      damage: num(w.damage, 'weapon.damage', { min: 1, int: true }),
    },
    enemies,
    pickups: {
      lifetimeMs: num(pk.lifetimeMs, 'pickups.lifetimeMs', pos),
      radius: num(pk.radius, 'pickups.radius', pos),
      magnetRadius: num(pk.magnetRadius, 'pickups.magnetRadius', nonNeg),
      magnetSpeed: num(pk.magnetSpeed, 'pickups.magnetSpeed', nonNeg),
    },
    combo: {
      windowMs: num(c.windowMs, 'combo.windowMs', pos),
      killsPerStep: num(c.killsPerStep, 'combo.killsPerStep', { min: 1, int: true }),
      maxMultiplier: num(c.maxMultiplier, 'combo.maxMultiplier', { min: 1, int: true }),
    },
    spawn: {
      safeRadius: num(s.safeRadius, 'spawn.safeRadius', nonNeg),
      telegraphMs: num(s.telegraphMs, 'spawn.telegraphMs', nonNeg),
      edgeMargin: num(s.edgeMargin, 'spawn.edgeMargin', nonNeg),
    },
    scoring: {
      noHitWaveBonus: num(sc.noHitWaveBonus, 'scoring.noHitWaveBonus', { min: 0, int: true }),
    },
    pools: {
      playerBullets: num(pl.playerBullets, 'pools.playerBullets', { min: 1, int: true }),
      enemyBullets: num(pl.enemyBullets, 'pools.enemyBullets', { min: 1, int: true }),
      enemies: num(pl.enemies, 'pools.enemies', { min: 1, int: true }),
      pickups: num(pl.pickups, 'pools.pickups', { min: 1, int: true }),
    },
  };
}

function validateAbility(raw: unknown, path: string): AbilityDef | null {
  if (raw === null) return null;
  const a = obj(raw, path);
  const id = oneOf(a.id, ['net', 'phagocytosis', 'perforin'] as const, `${path}.id`);
  const cooldownMs = num(a.cooldownMs, `${path}.cooldownMs`, { min: 1000 });
  if (id === 'net') {
    return {
      id,
      cooldownMs,
      radius: num(a.radius, `${path}.radius`, { min: 10, max: 200 }),
      slowFactor: num(a.slowFactor, `${path}.slowFactor`, { min: 0.05, max: 0.95 }),
      durationMs: num(a.durationMs, `${path}.durationMs`, { min: 500, max: 10_000 }),
    };
  }
  if (id === 'perforin') {
    return {
      id,
      cooldownMs,
      damageFactor: num(a.damageFactor, `${path}.damageFactor`, { min: 1, max: 10 }),
      pierce: num(a.pierce, `${path}.pierce`, { min: 1, max: 20, int: true }),
      rangeFactor: num(a.rangeFactor, `${path}.rangeFactor`, { min: 1, max: 3 }),
      radiusFactor: num(a.radiusFactor, `${path}.radiusFactor`, { min: 1, max: 5 }),
    };
  }
  return {
    id,
    cooldownMs,
    range: num(a.range, `${path}.range`, { min: 10, max: 150 }),
    arcDeg: num(a.arcDeg, `${path}.arcDeg`, { min: 30, max: 360 }),
    maxEnemyHp: num(a.maxEnemyHp, `${path}.maxEnemyHp`, { min: 1, int: true }),
    maxTargets: num(a.maxTargets, `${path}.maxTargets`, { min: 1, max: 10, int: true }),
    healAtLeast: num(a.healAtLeast, `${path}.healAtLeast`, { min: 1, int: true }),
  };
}

export function validateCharacters(raw: unknown): CharactersData {
  const o = obj(raw, 'characters');
  const out = {} as CharactersData;
  for (const id of CHARACTER_IDS) {
    const path = `characters.${id}`;
    const c = obj(o[id], path);
    const w = obj(c.weapon, `${path}.weapon`);
    const unlock = c.unlockStage;
    if (unlock !== null && typeof unlock !== 'string') {
      throw new DataError(`${path}.unlockStage: harus teks atau null`);
    }
    out[id] = {
      id,
      available: c.available === true,
      unlockStage: unlock,
      ability: validateAbility(c.ability, `${path}.ability`),
      maxHpBonus: num(c.maxHpBonus, `${path}.maxHpBonus`, { min: 0, max: 3, int: true }),
      radius: num(c.radius, `${path}.radius`, { min: 4, max: 14 }),
      moveSpeedFactor: num(c.moveSpeedFactor, `${path}.moveSpeedFactor`, { min: 0.5, max: 1.5 }),
      fireIntervalFactor: num(c.fireIntervalFactor, `${path}.fireIntervalFactor`, {
        min: 0.5,
        max: 2,
      }),
      weapon: {
        shots: num(w.shots, `${path}.weapon.shots`, { min: 1, max: 5, int: true }),
        ...(w.spreadDeg !== undefined
          ? { spreadDeg: num(w.spreadDeg, `${path}.weapon.spreadDeg`, { min: 1, max: 60 }) }
          : {}),
        rangeFactor: num(w.rangeFactor, `${path}.weapon.rangeFactor`, { min: 0.3, max: 2 }),
        pierce: num(w.pierce, `${path}.weapon.pierce`, { min: 0, max: 5, int: true }),
        damageFactor: num(w.damageFactor, `${path}.weapon.damageFactor`, { min: 0.5, max: 3 }),
      },
    };
  }
  if (!out.neutrophil.available || out.neutrophil.unlockStage !== null) {
    throw new DataError('characters.neutrophil: harus tersedia dan terbuka sejak awal');
  }
  for (const k of Object.keys(o)) {
    if (!CHARACTER_IDS.includes(k as CharacterId)) {
      throw new DataError(`characters.${k}: sel tidak dikenal`);
    }
  }
  return out;
}

export function validateStages(raw: unknown): StagesData {
  const o = obj(raw, 'stages');
  const out: StagesData = {};
  for (const [id, v] of Object.entries(o)) {
    const path = `stages.${id}`;
    const s = obj(v, path);
    const r = obj(s.ranks, `${path}.ranks`);
    const ranks = {
      S: num(r.S, `${path}.ranks.S`, nonNeg),
      A: num(r.A, `${path}.ranks.A`, nonNeg),
      B: num(r.B, `${path}.ranks.B`, nonNeg),
    };
    if (!(ranks.S >= ranks.A && ranks.A >= ranks.B))
      throw new DataError(`${path}.ranks: harus S >= A >= B`);
    const waves = arr(s.waves, `${path}.waves`).map((wv, wi) => {
      const wo = obj(wv, `${path}.waves[${wi}]`);
      const spawns = arr(wo.spawns, `${path}.waves[${wi}].spawns`).map((g, gi) => {
        const gp = `${path}.waves[${wi}].spawns[${gi}]`;
        const go = obj(g, gp);
        return {
          enemy: oneOf(go.enemy, ENEMY_KINDS, `${gp}.enemy`),
          count: num(go.count, `${gp}.count`, { min: 1, int: true }),
          intervalMs: num(go.intervalMs, `${gp}.intervalMs`, nonNeg),
          delayMs: num(go.delayMs, `${gp}.delayMs`, nonNeg),
        };
      });
      if (spawns.length === 0) throw new DataError(`${path}.waves[${wi}].spawns: kosong`);
      return {
        maxDurationMs: num(wo.maxDurationMs, `${path}.waves[${wi}].maxDurationMs`, pos),
        spawns,
      };
    });
    if (waves.length === 0) throw new DataError(`${path}.waves: kosong`);
    out[id] = {
      seed: num(s.seed, `${path}.seed`, { int: true }),
      ranks,
      waveBreakMs: num(s.waveBreakMs, `${path}.waveBreakMs`, nonNeg),
      advanceWhenRemainingFraction: num(
        s.advanceWhenRemainingFraction,
        `${path}.advanceWhenRemainingFraction`,
        { min: 0, max: 1 },
      ),
      waves,
      ...(s.boss !== undefined ? { boss: oneOf(s.boss, BOSS_KINDS, `${path}.boss`) } : {}),
      ...(s.current !== undefined
        ? { current: validateCurrent(s.current, `${path}.current`) }
        : {}),
      ...(s.breath !== undefined ? { breath: validateBreath(s.breath, `${path}.breath`) } : {}),
      ...(s.mucus !== undefined ? { mucus: validateMucus(s.mucus, `${path}.mucus`) } : {}),
    };
  }
  return out;
}
