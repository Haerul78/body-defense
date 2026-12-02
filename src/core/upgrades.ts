/**
 * Upgrade antar-wave (GDD §3.10) — logika murni (tanpa Phaser). Berlaku selama satu stage.
 * Angkanya ada di `src/data/gameplay.json`; di sini hanya cara menerapkannya.
 */
import { BASE_CHARACTER } from './characters';
import type { CharacterDef, GameplayData, UpgradeDef, UpgradeId } from './data/schema';
import { NO_META, type MetaBonus } from './memory';
import type { Rng } from './rng';

export interface PlayerStats {
  fireIntervalMs: number;
  damage: number;
  /** Jumlah musuh tambahan yang bisa ditembus satu granula. */
  pierce: number;
  /** Jumlah granula tiap tembakan. */
  shots: number;
  /** Sudut antar granula (derajat). */
  spreadDeg: number;
  /** Jarak tembak maksimum (px). */
  bulletRange: number;
  bulletSpeed: number;
  moveSpeed: number;
  magnetRadius: number;
  dashCooldownMs: number;
  /** Tambahan hati maksimum. */
  bonusHp: number;
  /** Lama kebal setelah terkena serangan. */
  hitInvulnMs: number;
}

export class UpgradeState {
  private readonly stacks = new Map<UpgradeId, number>();

  constructor(private readonly defs: readonly UpgradeDef[]) {}

  count(id: UpgradeId): number {
    return this.stacks.get(id) ?? 0;
  }

  canTake(id: UpgradeId): boolean {
    const def = this.defs.find((d) => d.id === id);
    return def !== undefined && this.count(id) < def.maxStacks;
  }

  /** Mengambil satu tingkat; false bila sudah mentok. */
  take(id: UpgradeId): boolean {
    if (!this.canTake(id)) return false;
    this.stacks.set(id, this.count(id) + 1);
    return true;
  }

  /** Pilihan acak tanpa duplikat dari upgrade yang belum mentok (bisa kurang dari `n`). */
  offer(rng: Rng, n: number): UpgradeDef[] {
    const pool = this.defs.filter((d) => this.canTake(d.id));
    const out: UpgradeDef[] = [];
    while (out.length < n && pool.length > 0) {
      out.push(...pool.splice(Math.floor(rng() * pool.length), 1));
    }
    return out;
  }

  /** Ringkasan untuk layar jeda, mis. "Tembakan Cepat x2"; `nameOf` memberi nama sesuai bahasa. */
  summary(nameOf: (id: UpgradeId) => string): string[] {
    return this.defs
      .filter((d) => this.count(d.id) > 0)
      .map((d) => {
        const name = nameOf(d.id);
        return this.count(d.id) > 1 ? `${name} x${this.count(d.id)}` : name;
      });
  }

  /** Bonus total satu upgrade: jumlah tingkat x besar per tingkat. */
  private bonus(id: UpgradeId): number {
    return this.count(id) * (this.defs.find((d) => d.id === id)?.amount ?? 0);
  }

  /**
   * Stat akhir. `meta` = bonus permanen dari Memori Imun; dijumlahkan dengan bonus upgrade
   * stage ini (bukan dikalikan), sehingga tiap sumber tetap terbaca sebagai persentase sendiri.
   * `character` = sel yang dimainkan: ia mengalikan hasil akhir (kecepatan, jeda tembak, damage) dan
   * menentukan pola dasar senjata (jumlah granula, sudut, jarak); upgrade menambah di atasnya.
   */
  stats(
    base: Pick<GameplayData, 'player' | 'weapon' | 'pickups' | 'upgrades'>,
    meta: Readonly<MetaBonus> = NO_META,
    character: CharacterDef = BASE_CHARACTER,
  ): PlayerStats {
    return {
      fireIntervalMs:
        (base.weapon.fireIntervalMs / (1 + this.bonus('fireRate') + meta.fireRate)) *
        character.fireIntervalFactor,
      damage: base.weapon.damage * (1 + this.bonus('damage')) * character.weapon.damageFactor,
      pierce: this.bonus('pierce') + character.weapon.pierce,
      shots: character.weapon.shots + this.bonus('multishot'),
      spreadDeg: character.weapon.spreadDeg ?? base.upgrades.multishotSpreadDeg,
      bulletRange: base.weapon.bulletRange * character.weapon.rangeFactor,
      bulletSpeed: base.weapon.bulletSpeed * (1 + this.bonus('bulletSpeed')),
      moveSpeed:
        base.player.speed *
        (1 + this.bonus('moveSpeed') + meta.moveSpeed) *
        character.moveSpeedFactor,
      magnetRadius: base.pickups.magnetRadius * (1 + this.bonus('magnet') + meta.magnet),
      dashCooldownMs:
        base.player.dash.cooldownMs * (1 - this.bonus('dashCooldown') - meta.dashCooldown),
      bonusHp: this.bonus('maxHp'),
      hitInvulnMs: base.player.hitInvulnMs * (1 + meta.hitInvuln),
    };
  }
}

/** Sudut (radian) tiap granula relatif terhadap arah bidik, tersebar simetris. */
export function shotAngles(shots: number, spreadRad: number): number[] {
  return Array.from({ length: shots }, (_, i) => (i - (shots - 1) / 2) * spreadRad);
}
