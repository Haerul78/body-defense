import { describe, expect, it } from 'vitest';
import { firstAvailable, HoldRepeat, nextFocus, type Pos } from '../../src/core/menuNav';

const column = (n: number, x = 320): Pos[] =>
  Array.from({ length: n }, (_, i) => ({ x, y: 100 + i * 30 }));

describe('nextFocus', () => {
  it('daftar vertikal: bawah/atas satu langkah, berputar di ujung', () => {
    const items = column(4);
    expect(nextFocus(items, 0, 'down')).toBe(1);
    expect(nextFocus(items, 2, 'up')).toBe(1);
    expect(nextFocus(items, 3, 'down')).toBe(0);
    expect(nextFocus(items, 0, 'up')).toBe(3);
  });

  it('kiri/kanan di daftar vertikal tidak ke mana-mana', () => {
    const items = column(3);
    expect(nextFocus(items, 1, 'left')).toBe(1);
    expect(nextFocus(items, 1, 'right')).toBe(1);
  });

  it('melewati tombol yang tidak bisa difokuskan (null), termasuk saat berputar', () => {
    const items: (Pos | null)[] = [...column(4)];
    items[1] = null;
    expect(nextFocus(items, 0, 'down')).toBe(2);
    items[3] = null;
    expect(nextFocus(items, 2, 'down')).toBe(0);
    expect(nextFocus(items, 0, 'up')).toBe(2);
  });

  it('baris horizontal (layar hasil): kiri/kanan, berhenti di ujung', () => {
    const items: Pos[] = [
      { x: 184, y: 308 },
      { x: 320, y: 308 },
      { x: 456, y: 308 },
    ];
    expect(nextFocus(items, 0, 'right')).toBe(1);
    expect(nextFocus(items, 1, 'right')).toBe(2);
    expect(nextFocus(items, 2, 'right')).toBe(2);
    expect(nextFocus(items, 0, 'left')).toBe(0);
  });

  it('kisi pengaturan: atas/bawah tetap di kolom yang sama, kiri/kanan antar kolom', () => {
    // [-] di x=420, [+] di x=452, tiga baris; lalu "Kembali" di tengah bawah.
    const items: Pos[] = [
      { x: 420, y: 90 },
      { x: 452, y: 90 },
      { x: 420, y: 120 },
      { x: 452, y: 120 },
      { x: 320, y: 300 },
    ];
    expect(nextFocus(items, 1, 'down')).toBe(3);
    expect(nextFocus(items, 3, 'up')).toBe(1);
    expect(nextFocus(items, 0, 'right')).toBe(1);
    expect(nextFocus(items, 3, 'left')).toBe(2);
    expect(nextFocus(items, 3, 'down')).toBe(4);
    // "Kembali" (x=320) lebih dekat ke kolom [-] (x=420) daripada [+] (x=452).
    expect(nextFocus(items, 4, 'up')).toBe(2);
  });

  it('fokus sekarang tidak valid: pindah ke tombol pertama yang tersedia', () => {
    const items: (Pos | null)[] = [null, ...column(2)];
    expect(nextFocus(items, 0, 'down')).toBe(1);
    expect(firstAvailable(items)).toBe(1);
    expect(firstAvailable([null, null])).toBe(-1);
  });

  it('satu-satunya tombol: tetap di tempat', () => {
    expect(nextFocus(column(1), 0, 'down')).toBe(0);
  });
});

describe('HoldRepeat', () => {
  it('langsung sekali, lalu diam sampai jeda awal, lalu berulang tiap interval', () => {
    const h = new HoldRepeat(350, 120);
    const fires: number[] = [];
    for (let t = 0; t <= 1000; t += 10) if (h.tick(true, t)) fires.push(t);
    expect(fires[0]).toBe(0);
    expect(fires[1]).toBe(350);
    expect(fires.slice(1).every((t, i, a) => i === 0 || t - a[i - 1]! >= 120)).toBe(true);
    expect(fires.length).toBeGreaterThan(4);
  });

  it('dilepas lalu ditekan lagi: langsung sekali lagi', () => {
    const h = new HoldRepeat();
    expect(h.tick(true, 0)).toBe(true);
    expect(h.tick(true, 50)).toBe(false);
    expect(h.tick(false, 60)).toBe(false);
    expect(h.tick(true, 70)).toBe(true);
  });
});
