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
} from "sequelize-typescript";
import { OrderItem } from "./OrderItem";

export enum OrderStatus {
  CREATED = "created",
  CONFIRMED = "confirmed",
  CANCELLED = "cancelled",
}

export interface OrderAttributes {
  id: number;
  customerId: number;
  status: OrderStatus;
  totalCents: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface OrderCreationAttributes {
  customerId: number;
  status: OrderStatus;
  totalCents: number;
}

@Table({
  tableName: "orders",
  timestamps: true,
  paranoid: true, // Enables soft deletes
})
export class Order extends Model<OrderAttributes, OrderCreationAttributes> {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER)
  id!: number;

  @Index
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    field: "customer_id",
  })
  customerId!: number;

  @Index
  @Column({
    type: DataType.ENUM(...Object.values(OrderStatus)),
    allowNull: false,
    defaultValue: OrderStatus.CREATED,
  })
  status!: OrderStatus;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    field: "total_cents",
  })
  totalCents!: number;

  @CreatedAt
  @Column({
    type: DataType.DATE,
    field: "created_at",
  })
  createdAt!: Date;

  @UpdatedAt
  @Column({
    type: DataType.DATE,
    field: "updated_at",
  })
  updatedAt!: Date;

  @DeletedAt
  @Index
  @Column({
    type: DataType.DATE,
    field: "deleted_at",
    allowNull: true,
  })
  deletedAt!: Date | null;

  @HasMany(() => OrderItem)
  items!: OrderItem[];
}
