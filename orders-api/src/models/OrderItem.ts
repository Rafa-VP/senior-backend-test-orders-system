import {
  Table,
  Column,
  Model,
  PrimaryKey,
  AutoIncrement,
  DataType,
  CreatedAt,
  UpdatedAt,
  ForeignKey,
  BelongsTo,
  Index,
} from 'sequelize-typescript';
import { Order } from './Order';
import { Product } from './Product';

export interface OrderItemAttributes {
  id: number;
  orderId: number;
  productId: number;
  qty: number;
  unitPriceCents: number;
  subtotalCents: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderItemCreationAttributes {
  orderId: number;
  productId: number;
  qty: number;
  unitPriceCents: number;
  subtotalCents: number;
}

@Table({
  tableName: 'order_items',
  timestamps: true,
})
export class OrderItem extends Model<OrderItemAttributes, OrderItemCreationAttributes> {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER)
  id!: number;

  @Index
  @ForeignKey(() => Order)
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    field: 'order_id',
  })
  orderId!: number;

  @Index
  @ForeignKey(() => Product)
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    field: 'product_id',
  })
  productId!: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
  })
  qty!: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    field: 'unit_price_cents',
  })
  unitPriceCents!: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    field: 'subtotal_cents',
  })
  subtotalCents!: number;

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

  @BelongsTo(() => Order)
  order!: Order;

  @BelongsTo(() => Product)
  product!: Product;
}
