import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { ENTITIES } from './entities';

try {
  process.loadEnvFile?.('.env');
} catch {
  // no .env file: rely on real environment variables
}

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: ENTITIES,
  migrations: [__dirname + '/migrations/*.{ts,js}'],
  synchronize: false, // schema changes go through migrations only
};

export default new DataSource(dataSourceOptions);
