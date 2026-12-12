import { describe, expect, it } from 'vitest';
import { adminGameCards } from './adminGames.js';

describe('adminGameCards', () => {
  it('lists the four class games while Spy is paused', () => {
    expect(adminGameCards().map((card) => card.title)).toEqual([
      'Quay tên',
      'Lật bài',
      'Hộp bí ẩn',
      'Đoán số',
    ]);
  });

  it('includes Spy only when the game phase is turned back on', () => {
    expect(adminGameCards({ spyEnabled: true }).map((card) => card.id)).toContain('spy-game');
  });
});
