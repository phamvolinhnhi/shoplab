import { describe, expect, it } from 'vitest';
import { swatchClass } from './swatch';

describe('swatchClass', () => {
  it('gives each product a fixed color by id', () => {
    expect(swatchClass({ id: 1, stock: 5 })).toBe('bg-swatch-sage');
    expect(swatchClass({ id: 7, stock: 5 })).toBe('bg-swatch-sage');
    expect(swatchClass({ id: 6, stock: 5 })).toBe('bg-swatch-sky');
  });

  it('uses the empty swatch when out of stock', () => {
    expect(swatchClass({ id: 1, stock: 0 })).toBe('bg-swatch-empty');
  });
});
