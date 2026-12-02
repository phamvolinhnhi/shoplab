import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { CartItem, Order, OrderItem } from '../database/entities';

@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Order) private readonly orders: Repository<Order>,
  ) {}

  /**
   * Create an order from the user's cart and clear the cart.
   * SEEDED BUG (backlog B-21): stock is neither checked nor decremented.
   */
  async checkout(userId: number) {
    return this.dataSource.transaction(async (tx) => {
      const items = await tx.find(CartItem, { where: { userId } });
      if (items.length === 0) throw new BadRequestException('Cart is empty');

      const totalCents = items.reduce((sum, i) => sum + i.quantity * i.product.priceCents, 0);
      const order = await tx.save(
        tx.create(Order, {
          userId,
          totalCents,
          items: items.map((i) =>
            tx.create(OrderItem, {
              productId: i.productId,
              quantity: i.quantity,
              unitPriceCents: i.product.priceCents,
            }),
          ),
        }),
      );
      await tx.delete(CartItem, { userId });
      return order;
    });
  }

  listMine(userId: number) {
    return this.orders.find({
      where: { userId },
      relations: { items: true },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
  }

  async getMine(userId: number, id: number) {
    const order = await this.orders.findOne({ where: { id, userId }, relations: { items: true } });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }
}
