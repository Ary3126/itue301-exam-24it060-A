require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const Customer = require('./models/Customer');
const Hub = require('./models/Hub');

async function seed() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/swiftparcel';
  await mongoose.connect(uri);

  const passwordHash = await bcrypt.hash('password123', 10);

  const users = [
    {
      name: 'Aarav Customer',
      email: 'customer@swiftparcel.com',
      password: passwordHash,
      phone: '9876543210',
      role: 'customer',
    },
    {
      name: 'Vikram Agent',
      email: 'agent@swiftparcel.com',
      password: passwordHash,
      phone: '9876543211',
      role: 'agent',
    },
    {
      name: 'Neha Admin',
      email: 'admin@swiftparcel.com',
      password: passwordHash,
      phone: '9876543212',
      role: 'admin',
    },
  ];

  for (const u of users) {
    await Customer.updateOne({ email: u.email }, { $setOnInsert: u }, { upsert: true });
  }

  const hubs = [
    { name: 'Ahmedabad Central Hub', city: 'Ahmedabad', pincode: '380001', isOperational: true },
    { name: 'Surat Express Hub', city: 'Surat', pincode: '395003', isOperational: true },
    { name: 'Vadodara Regional Hub', city: 'Vadodara', pincode: '390001', isOperational: true },
  ];

  for (const h of hubs) {
    await Hub.updateOne({ name: h.name }, { $setOnInsert: h }, { upsert: true });
  }

  console.log('Seeded Customer (customer/agent/admin) and Hub records into:', uri);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
