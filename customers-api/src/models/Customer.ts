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
} from 'sequelize-typescript';

export interface CustomerAttributes {
  id: number;
  name: string;
  email: string;
  password: string;
  phone: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface CustomerCreationAttributes {
  name: string;
  email: string;
  password: string;
  phone: string;
}

@Table({
  tableName: 'customers',
  timestamps: true,
  paranoid: true, // Enables soft deletes
})
export class Customer extends Model<CustomerAttributes, CustomerCreationAttributes> {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER)
  id!: number;

  @Column({
    type: DataType.STRING(255),
    allowNull: false,
  })
  name!: string;

  @Index
  @Column({
    type: DataType.STRING(255),
    allowNull: false,
    unique: true,
  })
  email!: string;

  @Column({
    type: DataType.STRING(255),
    allowNull: false,
  })
  password!: string;

  @Column({
    type: DataType.STRING(50),
    allowNull: true,
  })
  phone!: string | null;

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
}
