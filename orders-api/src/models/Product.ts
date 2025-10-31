import {
  Table,
  Column,
  Model,
  PrimaryKey,
  AutoIncrement,
  DataType,
  CreatedAt,
  UpdatedAt,
  DeletedAt,
  Index,
  HasMany,
} from 'sequelize-typescript';
import { OrderItem } from './OrderItem';

export interface ProductAttributes {
  id: number;
  sku: string;
  name: string;
  priceCents: number;
  stock: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface ProductCreationAttributes {
  sku: string;
  name: string;
  priceCents: number;
  stock: number;
}

@Table({
  tableName: 'products',
  timestamps: true,
  paranoid: true, // Enables soft deletes
})
export class Product extends Model<ProductAttributes, ProductCreationAttributes> {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER)
  id!: number;

  @Index
  @Column({
    type: DataType.STRING(100),
    allowNull: false,
    unique: true,
  })
  sku!: string;

  @Column({
    type: DataType.STRING(255),
    allowNull: false,
  })
  name!: string;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    field: 'price_cents',
  })
  priceCents!: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
  })
  stock!: number;

  @CreatedAt
  @Column({
    type: DataType.DATE,
    field: 'created_at',
  })
  createdAt!: Date;

  @UpdatedAt
  @Column({
    type: DataType.DATE,
    field: 'updated_at',
  })
  updatedAt!: Date;

  @DeletedAt
  @Index
  @Column({
    type: DataType.DATE,
    field: 'deleted_at',
    allowNull: true,
  })
  deletedAt!: Date | null;

  @HasMany(() => OrderItem)
  orderItems!: OrderItem[];
}
