import { Sequelize } from 'sequelize-typescript';
import { Product } from '../models/Product';
import { Order } from '../models/Order';
import { OrderItem } from '../models/OrderItem';
import { IdempotencyKey } from '../models/IdempotencyKey';

const sequelize = new Sequelize({
  dialect: 'mysql',
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT || '3306', 10),
  username: process.env.DATABASE_USER || 'root',
  password: process.env.DATABASE_PASSWORD || '',
  database: process.env.DATABASE_NAME || 'b2b_orders_db',
  models: [Product, Order, OrderItem, IdempotencyKey],
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
});

export default sequelize;