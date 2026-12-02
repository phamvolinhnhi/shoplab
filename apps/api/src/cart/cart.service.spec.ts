import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { CartItem, Product } from '../database/entities';
import { CartService } from './cart.service';

describe('CartService', () => {
  const items = { find: jest.fn(), findOneBy: jest.fn(), insert: jest.fn(), increment: jest.fn() };
  const products = { existsBy: jest.fn() };
  const service = new CartService(
    items as unknown as Repository<CartItem>,
    products as unknown as Repository<Product>,
  );

  beforeEach(() => jest.resetAllMocks());

  it('computes cart total from quantity x price', async () => {
    items.find.mockResolvedValue([
      { quantity: 2, product: { priceCents: 1000 } },
      { quantity: 1, product: { priceCents: 2500 } },
    ]);
    const cart = await service.get(1);
    expect(cart.totalCents).toBe(4500);
  });

  it('throws NotFound when adding an unknown product', async () => {
    products.existsBy.mockResolvedValue(false);
    await expect(service.add(1, { productId: 99, quantity: 1 })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('increments quantity when product already in cart', async () => {
    products.existsBy.mockResolvedValue(true);
    items.findOneBy.mockResolvedValue({ id: 7 });
    items.find.mockResolvedValue([]);
    await service.add(1, { productId: 3, quantity: 2 });
    expect(items.increment).toHaveBeenCalledWith({ id: 7 }, 'quantity', 2);
    expect(items.insert).not.toHaveBeenCalled();
  });
});
