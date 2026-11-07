import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const passwordHash = await bcrypt.hash('123456', 10);

  const [admin, seller, stockUser] = await Promise.all([
    prisma.user.create({
      data: { name: 'Admin Geral', email: 'admin@crm.com', password: passwordHash, role: 'ADMIN' },
    }),
    prisma.user.create({
      data: { name: 'Carlos Vendas', email: 'vendedor@crm.com', password: passwordHash, role: 'SELLER' },
    }),
    prisma.user.create({
      data: { name: 'Marina Estoque', email: 'estoque@crm.com', password: passwordHash, role: 'STOCK' },
    }),
  ]);

  const categoryNames = [
    'Processadores',
    'Placas de Vídeo',
    'Placas-Mãe',
    'Memória RAM',
    'Armazenamento',
    'Fontes de Alimentação',
    'Gabinetes',
    'Periféricos',
  ];
  const categories = Object.fromEntries(
    await Promise.all(
      categoryNames.map(async (name) => {
        const category = await prisma.category.create({ data: { name } });
        return [name, category] as const;
      })
    )
  );

  const [techDistribuidora, hardwareImport] = await Promise.all([
    prisma.supplier.create({
      data: {
        name: 'TechDistribuidora Ltda',
        email: 'vendas@techdistribuidora.com',
        phone: '11988880001',
        document: '12345678000199',
        city: 'São Paulo',
        state: 'SP',
      },
    }),
    prisma.supplier.create({
      data: {
        name: 'Hardware Import Brasil',
        email: 'contato@hardwareimport.com',
        phone: '21988880002',
        document: '98765432000188',
        city: 'Rio de Janeiro',
        state: 'RJ',
      },
    }),
  ]);

  await Promise.all([
    prisma.client.create({
      data: {
        name: 'João Pereira',
        email: 'joao@email.com',
        phone: '11988887777',
        document: '98765432100',
        city: 'São Paulo',
        state: 'SP',
      },
    }),
    prisma.client.create({
      data: {
        name: 'Mariana Costa',
        email: 'mariana@email.com',
        phone: '11977776666',
        document: '12312312399',
        city: 'Campinas',
        state: 'SP',
      },
    }),
    prisma.client.create({
      data: {
        name: 'Loja GamerTech (revenda)',
        email: 'compras@gamertech.com',
        phone: '11966665555',
        document: '11222333000144',
        city: 'São Paulo',
        state: 'SP',
      },
    }),
  ]);

  const products = [
    {
      name: 'Processador Ryzen 7 5800X',
      sku: 'CPU-R7-5800X',
      unitPrice: 1299.9,
      costPrice: 950.0,
      category: categories['Processadores'],
      supplier: techDistribuidora,
      quantity: 15,
      minQuantity: 5,
    },
    {
      name: 'Processador Intel Core i5-13400F',
      sku: 'CPU-I5-13400F',
      unitPrice: 999.9,
      costPrice: 720.0,
      category: categories['Processadores'],
      supplier: hardwareImport,
      quantity: 20,
      minQuantity: 5,
    },
    {
      name: 'Placa de Vídeo RTX 4070',
      sku: 'GPU-RTX-4070',
      unitPrice: 3899.9,
      costPrice: 3100.0,
      category: categories['Placas de Vídeo'],
      supplier: hardwareImport,
      quantity: 8,
      minQuantity: 3,
    },
    {
      name: 'Placa de Vídeo RX 7600',
      sku: 'GPU-RX-7600',
      unitPrice: 1899.9,
      costPrice: 1450.0,
      category: categories['Placas de Vídeo'],
      supplier: techDistribuidora,
      quantity: 10,
      minQuantity: 4,
    },
    {
      name: 'Placa-Mãe B550M Gaming',
      sku: 'MB-B550M-GM',
      unitPrice: 699.9,
      costPrice: 480.0,
      category: categories['Placas-Mãe'],
      supplier: techDistribuidora,
      quantity: 18,
      minQuantity: 5,
    },
    {
      name: 'Placa-Mãe H610M-K',
      sku: 'MB-H610M-K',
      unitPrice: 449.9,
      costPrice: 300.0,
      category: categories['Placas-Mãe'],
      supplier: hardwareImport,
      quantity: 2,
      minQuantity: 5,
    },
    {
      name: 'Memória RAM 16GB DDR4 3200MHz',
      sku: 'RAM-16GB-DDR4',
      unitPrice: 229.9,
      costPrice: 160.0,
      category: categories['Memória RAM'],
      supplier: techDistribuidora,
      quantity: 40,
      minQuantity: 10,
    },
    {
      name: 'Memória RAM 32GB DDR5 5600MHz',
      sku: 'RAM-32GB-DDR5',
      unitPrice: 699.9,
      costPrice: 540.0,
      category: categories['Memória RAM'],
      supplier: hardwareImport,
      quantity: 12,
      minQuantity: 5,
    },
    {
      name: 'SSD NVMe 1TB',
      sku: 'SSD-NVME-1TB',
      unitPrice: 379.9,
      costPrice: 260.0,
      category: categories['Armazenamento'],
      supplier: techDistribuidora,
      quantity: 30,
      minQuantity: 8,
    },
    {
      name: 'HD 2TB 7200RPM',
      sku: 'HDD-2TB',
      unitPrice: 299.9,
      costPrice: 210.0,
      category: categories['Armazenamento'],
      supplier: hardwareImport,
      quantity: 1,
      minQuantity: 5,
    },
    {
      name: 'Fonte 650W 80 Plus Bronze',
      sku: 'PSU-650W-BRZ',
      unitPrice: 349.9,
      costPrice: 240.0,
      category: categories['Fontes de Alimentação'],
      supplier: techDistribuidora,
      quantity: 16,
      minQuantity: 5,
    },
    {
      name: 'Gabinete Mid Tower RGB',
      sku: 'CASE-MID-RGB',
      unitPrice: 279.9,
      costPrice: 180.0,
      category: categories['Gabinetes'],
      supplier: hardwareImport,
      quantity: 9,
      minQuantity: 3,
    },
    {
      name: 'Teclado Mecânico RGB ABNT2',
      sku: 'KB-MEC-RGB',
      unitPrice: 219.9,
      costPrice: 140.0,
      category: categories['Periféricos'],
      supplier: techDistribuidora,
      quantity: 25,
      minQuantity: 8,
    },
    {
      name: 'Mouse Gamer 16000DPI',
      sku: 'MOUSE-GMR-16K',
      unitPrice: 129.9,
      costPrice: 75.0,
      category: categories['Periféricos'],
      supplier: techDistribuidora,
      quantity: 35,
      minQuantity: 10,
    },
  ];

  for (const item of products) {
    await prisma.product.create({
      data: {
        name: item.name,
        sku: item.sku,
        unitPrice: item.unitPrice,
        costPrice: item.costPrice,
        unit: 'UN',
        categoryId: item.category.id,
        supplierId: item.supplier.id,
        stock: {
          create: { quantity: item.quantity, minQuantity: item.minQuantity },
        },
      },
    });
  }

  console.log('Seed concluído:', {
    usuarios: [admin.email, seller.email, stockUser.email],
    categorias: categoryNames.length,
    fornecedores: [techDistribuidora.name, hardwareImport.name],
    produtos: products.length,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
