import {
  Table,
  Column,
  Model,
  PrimaryKey,
  DataType,
  CreatedAt,
  UpdatedAt,
  Index,
} from 'sequelize-typescript';

export interface IdempotencyKeyAttributes {
  id: number;
  keyValue: string;
  orderId: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IdempotencyKeyCreationAttributes {
  keyValue: string;
  orderId: number;
}

@Table({
  tableName: 'idempotency_keys',
  timestamps: true,
})
export class IdempotencyKey extends Model<IdempotencyKeyAttributes, IdempotencyKeyCreationAttributes> {
  @PrimaryKey
  @Column({
    type: DataType.INTEGER,
    autoIncrement: true,
  })
  id!: number;

  @Column({
    type: DataType.STRING(255),
    allowNull: false,
    field: 'key_value',
  })
  keyValue!: string;

  @Index
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    field: 'order_id',
  })
  orderId!: number;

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
}
