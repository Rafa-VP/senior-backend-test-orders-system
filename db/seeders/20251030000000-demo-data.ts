import { QueryInterface } from 'sequelize';

export default {
  async up(queryInterface: QueryInterface): Promise<void> {
    // Insert customers (password is 'password123' hashed with bcrypt)
    await queryInterface.bulkInsert('customers', [
      {
        name: 'Alice Johnson',
        email: 'alice@example.com',
        phone: '+1234567890',
        password: '$2b$10$W3dNoPPo6/fPSxGDeRpL5OKa5c/GXKVx34SD2QzIah1Fvscu8CJ4q',
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        name: 'Bob Smith',
        email: 'bob@example.com',
        phone: '+0987654321',
        password: '$2b$10$W3dNoPPo6/fPSxGDeRpL5OKa5c/GXKVx34SD2QzIah1Fvscu8CJ4q',
        created_at: new Date(),
        updated_at: new Date()
      }
    ], {});

    // Insert products
    await queryInterface.bulkInsert('products', [
      {
        sku: 'WIDGET-001',
        name: 'Super Widget',
        price_cents: 1999,
        stock: 100,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        sku: 'GADGET-002',
        name: 'Mega Gadget',
        price_cents: 4500,
        stock: 50,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        sku: 'TOOL-003',
        name: 'Pro Tool',
        price_cents: 7999,
        stock: 25,
        created_at: new Date(),
        updated_at: new Date()
      }
    ], {});
  },

  async down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.bulkDelete('customers', {}, {});
    await queryInterface.bulkDelete('products', {}, {});
  }
};

