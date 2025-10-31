import { Sequelize } from 'sequelize-typescript';
import { Customer } from '../models/Customer';

const sequelize = new Sequelize({
  dialect: 'mysql',
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT || '3306', 10),
  username: process.env.DATABASE_USER || 'root',
  password: process.env.DATABASE_PASSWORD || '',
  database: process.env.DATABASE_NAME || 'b2b_orders_db',
  models: [Customer],
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
});

export default sequelize;