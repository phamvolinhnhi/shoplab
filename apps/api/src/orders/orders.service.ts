import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { CartItem, Order, OrderItem, Product } from '../database/entities';

@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Order) private readonly orders: Repository<Order>,
  ) {}

  /**
   * Create an order from the user's cart and clear the cart.
   * Stock is decremented atomically in the same transaction; 409 if any item is short.
   */
  async checkout(userId: number) {
    return this.dataSource.transaction(async (tx) => {
      const items = await tx.find(CartItem, { where: { userId } });
      if (items.length === 0) throw new BadRequestException('Cart is empty');

      // Fixed order avoids deadlocks between concurrent checkouts; the conditional UPDATE
      // prevents overselling without a read-modify-write race.
      const byProduct = [...items].sort((a, b) => a.productId - b.productId);
      for (const item of byProduct) {
        const result = await tx
          .createQueryBuilder()
          .update(Product)
          .set({ stock: () => 'stock - :qty' })
          .where('id = :id AND stock >= :qty', { id: item.productId, qty: item.quantity })
          .execute();
        if (!result.affected) throw new ConflictException('Insufficient stock');
      }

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
