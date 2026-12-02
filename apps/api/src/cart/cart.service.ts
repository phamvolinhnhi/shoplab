import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CartItem, Product } from '../database/entities';
import { AddCartItemDto } from './cart.dto';

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(CartItem) private readonly items: Repository<CartItem>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
  ) {}

  async get(userId: number) {
    const items = await this.items.find({ where: { userId }, order: { id: 'ASC' } });
    const totalCents = items.reduce((sum, i) => sum + i.quantity * i.product.priceCents, 0);
    return { items, totalCents };
  }

  async add(userId: number, dto: AddCartItemDto) {
    if (!(await this.products.existsBy({ id: dto.productId }))) {
      throw new NotFoundException('Product not found');
    }
    const existing = await this.items.findOneBy({ userId, productId: dto.productId });
    if (existing) {
      await this.items.increment({ id: existing.id }, 'quantity', dto.quantity);
    } else {
      await this.items.insert({ userId, productId: dto.productId, quantity: dto.quantity });
    }
    return this.get(userId);
  }

  async remove(userId: number, productId: number) {
    await this.items.delete({ userId, productId });
    return this.get(userId);
  }
}
