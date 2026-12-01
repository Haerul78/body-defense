import { describe, expect, it, vi } from 'vitest';
import { TypedEventBus } from '../../src/core/EventBus';

type Events = { ping: [n: number]; done: [] };

describe('TypedEventBus', () => {
  it('memanggil listener dengan argumen dan bisa dilepas', () => {
    const bus = new TypedEventBus<Events>();
    const fn = vi.fn();
    const off = bus.on('ping', fn);
    bus.emit('ping', 1);
    off();
    bus.emit('ping', 2);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(1);
    expect(bus.listenerCount('ping')).toBe(0);
  });

  it('once hanya terpanggil sekali', () => {
    const bus = new TypedEventBus<Events>();
    const fn = vi.fn();
    bus.once('done', fn);
    bus.emit('done');
    bus.emit('done');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('aman bila listener melepas dirinya saat emit', () => {
    const bus = new TypedEventBus<Events>();
    const calls: string[] = [];
    const offA = bus.on('ping', () => {
      calls.push('a');
      offA();
    });
    bus.on('ping', () => calls.push('b'));
    bus.emit('ping', 0);
    bus.emit('ping', 0);
    expect(calls).toEqual(['a', 'b', 'b']);
  });
});
