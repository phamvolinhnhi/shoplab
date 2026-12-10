import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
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

  it('decrements stock in ascending product id order with a conditional update', async () => {
    tx.find.mockResolvedValue([
      { productId: 3, quantity: 2, product: { priceCents: 1000 } },
      { productId: 2, quantity: 1, product: { priceCents: 2500 } },
    ]);
    execute.mockResolvedValue({ affected: 1 });
    await service.checkout(1);
    expect(qb.where.mock.calls.map((c) => (c[1] as { id: number }).id)).toEqual([2, 3]);
    expect(qb.where).toHaveBeenCalledWith('id = :id AND stock >= :qty', { id: 2, qty: 1 });
    const setArg = qb.set.mock.calls[0][0] as { stock: () => string };
    expect(setArg.stock()).toBe('stock - :qty');
  });

  it('snapshots unit prices and quantities on the order items', async () => {
    tx.find.mockResolvedValue([{ productId: 3, quantity: 2, product: { priceCents: 1000 } }]);
    execute.mockResolvedValue({ affected: 1 });
    const order = await service.checkout(7);
    expect(order).toMatchObject({
      userId: 7,
      totalCents: 2000,
      items: [{ productId: 3, quantity: 2, unitPriceCents: 1000 }],
    });
    expect(tx.delete).toHaveBeenCalledWith(expect.anything(), { userId: 7 });
  });
});

describe('OrdersService read methods', () => {
  const orders = { find: jest.fn(), findOne: jest.fn() };
  const service = new OrdersService(
    {} as unknown as DataSource,
    orders as unknown as Repository<Order>,
  );

  beforeEach(() => jest.clearAllMocks());

  it('lists only the user orders, newest first, with items', async () => {
    const rows = [{ id: 2 }, { id: 1 }];
    orders.find.mockResolvedValue(rows);
    await expect(service.listMine(5)).resolves.toBe(rows);
    expect(orders.find).toHaveBeenCalledWith({
      where: { userId: 5 },
      relations: { items: true },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
  });

  it('returns an order scoped by user id', async () => {
    const row = { id: 9, userId: 5 };
    orders.findOne.mockResolvedValue(row);
    await expect(service.getMine(5, 9)).resolves.toBe(row);
    expect(orders.findOne).toHaveBeenCalledWith({
      where: { id: 9, userId: 5 },
      relations: { items: true },
    });
  });

  it('throws NotFound when the order is missing or belongs to another user', async () => {
    orders.findOne.mockResolvedValue(null);
    await expect(service.getMine(5, 9)).rejects.toBeInstanceOf(NotFoundException);
  });
});
