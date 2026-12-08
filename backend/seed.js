require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const Customer = require('./models/Customer');
const Hub = require('./models/Hub');
const Parcel = require('./models/Parcel');
const { calculateParcelCharge } = require('./services/chargeService');

async function seed() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/swiftparcel';
  await mongoose.connect(uri);

  const passwordHash = await bcrypt.hash('password123', 10);

  const users = [
    {
      name: 'Ary Patel',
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
    { name: 'Rajkot Maintenance Hub', city: 'Rajkot', pincode: '360001', isOperational: false },
  ];

  for (const h of hubs) {
    await Hub.updateOne({ name: h.name }, { $setOnInsert: h }, { upsert: true });
  }

  const customer = await Customer.findOne({ email: 'customer@swiftparcel.com' });
  const defaultHub = await Hub.findOne({ name: 'Ahmedabad Central Hub' });

  if (customer && defaultHub) {
    const sampleParcels = [
      {
        trackingId: 'SP-SEED-1001',
        customerId: customer._id,
        originHubId: defaultHub._id,
        destinationCity: 'Surat',
        weightKg: 2,
        serviceType: 'express',
        charge: calculateParcelCharge(2, 'express'),
        status: 'booked',
      },
      {
        trackingId: 'SP-SEED-1002',
        customerId: customer._id,
        originHubId: defaultHub._id,
        destinationCity: 'Vadodara',
        weightKg: 3,
        serviceType: 'standard',
        charge: calculateParcelCharge(3, 'standard'),
        status: 'in-transit',
      },
      {
        trackingId: 'SP-SEED-1003',
        customerId: customer._id,
        originHubId: defaultHub._id,
        destinationCity: 'Rajkot',
        weightKg: 1.5,
        serviceType: 'express',
        charge: calculateParcelCharge(1.5, 'express'),
        status: 'out-for-delivery',
      },
      {
        trackingId: 'SP-SEED-1004',
        customerId: customer._id,
        originHubId: defaultHub._id,
        destinationCity: 'Mumbai',
        weightKg: 4,
        serviceType: 'standard',
        charge: calculateParcelCharge(4, 'standard'),
        status: 'delivered',
      },
    ];

    for (const p of sampleParcels) {
      await Parcel.updateOne({ trackingId: p.trackingId }, { $setOnInsert: p }, { upsert: true });
    }
  }

  console.log('Seeded Customer, Hub, and Parcel records into:', uri);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
