import { describe, expect, it } from 'vitest';
import { adminGameCards } from './adminGames.js';

describe('adminGameCards', () => {
  it('lists the five class games and no Coding Showdown', () => {
    const cards = adminGameCards();
    expect(cards.map((card) => card.title)).toEqual(['Quay tên', 'Lật bài', 'Hộp bí ẩn', 'Đoán số', 'Truy tìm gián điệp']);
    expect(cards.map((card) => card.id)).not.toContain('coding-showdown');
  });
});
