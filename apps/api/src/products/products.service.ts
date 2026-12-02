import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from '../database/entities';

@Injectable()
export class ProductsService {
  constructor(@InjectRepository(Product) private readonly products: Repository<Product>) {}

  // NOTE: no search, filter or pagination yet -> see backlog (L1/L2 items).
  findAll() {
    return this.products.find({ order: { createdAt: 'DESC', id: 'DESC' } });
  }

  async findBySlug(slug: string) {
    const product = await this.products.findOneBy({ slug });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }
}
