import { describe, expect, it } from 'vitest';
import { formatPrice } from './format';

describe('formatPrice', () => {
  it('formats cents as USD', () => {
    expect(formatPrice(19900)).toBe('$199.00');
    expect(formatPrice(5)).toBe('$0.05');
  });
});
