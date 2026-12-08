import { BadRequestException, ConflictException } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { Order } from '../database/entities';
import { OrdersService } from './orders.service';

describe('OrdersService.checkout', () => {
  const execute = jest.fn();
  const qb = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    execute,
  };
  const tx = {
    find: jest.fn(),
    create: jest.fn((_entity: unknown, data: unknown) => data),
    save: jest.fn((order: unknown) => Promise.resolve(order)),
    delete: jest.fn(),
    createQueryBuilder: jest.fn(() => qb),
  };
  const dataSource = {
    transaction: jest.fn((cb: (t: typeof tx) => Promise<unknown>) => cb(tx)),
  };
  const service = new OrdersService(
    dataSource as unknown as DataSource,
    {} as unknown as Repository<Order>,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    qb.update.mockReturnThis();
    qb.set.mockReturnThis();
    qb.where.mockReturnThis();
  });

  it('rejects checkout when cart is empty', async () => {
    tx.find.mockResolvedValue([]);
    await expect(service.checkout(1)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects with 409 and creates no order when stock is insufficient', async () => {
    tx.find.mockResolvedValue([{ productId: 3, quantity: 5, product: { priceCents: 1000 } }]);
    execute.mockResolvedValue({ affected: 0 });
    await expect(service.checkout(1)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.save).not.toHaveBeenCalled();
    expect(tx.delete).not.toHaveBeenCalled();
  });

  it('decrements stock per item, creates the order and clears the cart', async () => {
    tx.find.mockResolvedValue([
      { productId: 3, quantity: 2, product: { priceCents: 1000 } },
      { productId: 2, quantity: 1, product: { priceCents: 2500 } },
    ]);
    execute.mockResolvedValue({ affected: 1 });
    const order = await service.checkout(1);
    expect(execute).toHaveBeenCalledTimes(2);
    expect(order).toMatchObject({ userId: 1, totalCents: 4500 });
    expect(tx.delete).toHaveBeenCalledTimes(1);
  });
});
