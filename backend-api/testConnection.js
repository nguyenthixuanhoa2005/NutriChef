'use strict';

require('dotenv').config();
const { prisma } = require('./src/config/db');

async function testConnection() {
  try {
    console.log('Đang kiểm tra kết nối database qua Prisma...');
    const result = await prisma.$queryRaw`SELECT NOW() AS now`;
    console.log('✓ Kết nối thành công!');
    console.log('Thời gian database:', result[0].now);
    await prisma.$disconnect();
    process.exit(0);
  } catch (error) {
    console.error('✗ Lỗi kết nối:', error.message);
    await prisma.$disconnect().catch(() => {});
    process.exit(1);
  }
}

testConnection();
