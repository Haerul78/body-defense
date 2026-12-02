/**
 * Otak boss: mesin status fase & pola serangan — logika murni (tanpa Phaser).
 * GDD §3.7: HP bar, telegraf >= 0,5 s sebelum tiap serangan, jeda rentan antar pola,
 * 3 fase pada 66% & 33% HP. Fase tidak bisa dilompati (HP tertahan di ambang), dan satu
 * peluru hanya pernah mengurangi HP satu kali (regresi bug damage ganda versi Java).
 */
import type { BossDef, BossStep } from './data/schema';

export interface Vec {
  x: number;
  y: number;
}

export type BossMode = 'intro' | 'fight' | 'transition' | 'dead';

export type BossDamage = 'ignored' | 'hit' | 'phase' | 'dead';

export type BossEvent =
  /** Langkah baru dimulai (dipakai untuk visual & animasi). */
  | { type: 'step'; step: BossStep }
  | { type: 'ring'; count: number; offset: number }
  /** Peluru berputar: `count` peluru tersebar sepanjang `durationMs`, dimulai dari sudut `offset`. */
  | { type: 'spiral'; count: number; durationMs: number; offset: number }
  | { type: 'summon'; count: number };

export interface BossTick {
  vx: number;
  vy: number;
  events: BossEvent[];
}

export class BossBrain {
  hp: number;
  /** Indeks fase 0-based. */
  phase = 0;
  mode: BossMode = 'intro';
  /** Arah dash, dikunci saat telegraf dimulai sehingga bisa dihindari. */
  readonly dashDir: Vec = { x: 1, y: 0 };
  private stepIndex = -1;
  private elapsed = 0;
  private rings = 0;
  private spirals = 0;

  readonly def: BossDef;

  constructor(def: BossDef) {
    this.def = def;
    this.hp = def.hp;
  }

  get invulnerable(): boolean {
    return this.mode !== 'fight';
  }

  get step(): BossStep | null {
    if (this.mode !== 'fight' || this.stepIndex < 0) return null;
    return this.def.phases[this.phase]!.steps[this.stepIndex] ?? null;
  }

  /** Kemajuan langkah saat ini 0..1 (untuk visual telegraf). */
  get stepProgress(): number {
    const s = this.step;
    return s ? Math.min(1, this.elapsed / s.ms) : 0;
  }

  /** HP minimum yang bisa dicapai pada fase ini (gerbang fase). */
  private gate(): number {
    const t = this.def.phaseThresholds[this.phase];
    return t === undefined ? 0 : Math.ceil(this.def.hp * t);
  }

  damage(amount: number): BossDamage {
    if (this.invulnerable || amount <= 0) return 'ignored';
    const gate = this.gate();
    this.hp = Math.max(gate, this.hp - amount);
    if (this.hp <= 0) {
      this.mode = 'dead';
      return 'dead';
    }
    if (gate > 0 && this.hp <= gate) {
      this.phase += 1;
      this.mode = 'transition';
      this.elapsed = 0;
      this.stepIndex = -1;
      return 'phase';
    }
    return 'hit';
  }

  private enterStep(index: number, self: Vec, player: Vec, events: BossEvent[]): void {
    const steps = this.def.phases[this.phase]!.steps;
    this.stepIndex = index % steps.length;
    this.elapsed = 0;
    const step = steps[this.stepIndex]!;
    events.push({ type: 'step', step });
    if (step.type === 'telegraph' && step.attack === 'dash') {
      const dx = player.x - self.x;
      const dy = player.y - self.y;
      const d = Math.hypot(dx, dy) || 1;
      this.dashDir.x = dx / d;
      this.dashDir.y = dy / d;
    }
    if (step.type === 'attack' && step.attack === 'ring') {
      // Cincin bergantian digeser setengah celah agar celah aman berpindah.
      const offset = (this.rings++ % 2) * (Math.PI / step.count);
      events.push({ type: 'ring', count: step.count, offset });
    }
    if (step.type === 'attack' && step.attack === 'spiral') {
      // Tiap pola mulai dari sudut berbeda agar tidak bisa dihafal satu celah.
      const offset = (this.spirals++ % 3) * ((Math.PI * 2) / 3);
      events.push({ type: 'spiral', count: step.count, durationMs: step.ms, offset });
    }
    if (step.type === 'attack' && step.attack === 'summon') {
      events.push({ type: 'summon', count: step.count });
    }
  }

  update(dtMs: number, self: Vec, player: Vec): BossTick {
    const tick: BossTick = { vx: 0, vy: 0, events: [] };
    if (this.mode === 'dead') return tick;
    this.elapsed += dtMs;

    if (this.mode === 'intro' || this.mode === 'transition') {
      const wait = this.mode === 'intro' ? this.def.introMs : this.def.transitionMs;
      if (this.elapsed < wait) return tick;
      this.mode = 'fight';
      this.enterStep(0, self, player, tick.events);
    } else if (this.elapsed >= this.step!.ms) {
      this.enterStep(this.stepIndex + 1, self, player, tick.events);
    }

    const step = this.step!;
    if (step.type === 'chase') {
      const dx = player.x - self.x;
      const dy = player.y - self.y;
      const d = Math.hypot(dx, dy);
      if (d > 1) {
        const speed = this.def.phases[this.phase]!.speed;
        tick.vx = (dx / d) * speed;
        tick.vy = (dy / d) * speed;
      }
    } else if (step.type === 'attack' && step.attack === 'dash') {
      tick.vx = this.dashDir.x * this.def.dashSpeed;
      tick.vy = this.dashDir.y * this.def.dashSpeed;
    }
    return tick;
  }
}
