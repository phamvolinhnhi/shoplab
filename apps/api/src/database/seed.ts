import * as bcrypt from 'bcryptjs';
import dataSource from './data-source';
import { Product, User } from './entities';

const products = [
  { name: 'Classic T-Shirt', slug: 'classic-t-shirt', priceCents: 19900, stock: 50, description: 'Cotton tee, unisex fit.' },
  { name: 'Denim Jacket', slug: 'denim-jacket', priceCents: 89900, stock: 12, description: 'Washed blue denim.' },
  { name: 'Canvas Sneakers', slug: 'canvas-sneakers', priceCents: 59900, stock: 30, description: 'Everyday low-top sneakers.' },
  { name: 'Leather Wallet', slug: 'leather-wallet', priceCents: 34900, stock: 0, description: 'Bifold, genuine leather.' },
  { name: 'Wool Beanie', slug: 'wool-beanie', priceCents: 14900, stock: 80, description: 'Warm ribbed beanie.' },
  { name: 'Backpack 20L', slug: 'backpack-20l', priceCents: 74900, stock: 8, description: 'Water-resistant daypack.' },
];

async function main() {
  await dataSource.initialize();
  await dataSource.getRepository(Product).upsert(products, ['slug']);
  const users = dataSource.getRepository(User);
  if (!(await users.findOneBy({ email: 'admin@shoplab.dev' }))) {
    await users.insert({
      email: 'admin@shoplab.dev',
      name: 'Admin',
      role: 'ADMIN',
      passwordHash: await bcrypt.hash('admin123', 10),
    });
  }
  console.log(`Seeded ${products.length} products + admin@shoplab.dev / admin123`);
  await dataSource.destroy();
}

void main();
