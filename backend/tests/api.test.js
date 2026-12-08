const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');
require('dotenv').config();

// Use isolated test database
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/swiftparcel_test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_2026';

const app = require('../server');
const Customer = require('../models/Customer');
const Hub = require('../models/Hub');
const Parcel = require('../models/Parcel');
const { calculateParcelCharge } = require('../services/chargeService');
const { flushCache, closeCache } = require('../services/cacheService');
const { recentEventLogs } = require('../services/eventService');

describe('SwiftParcel Full-Stack Backend API & Services', () => {
  let customerToken;
  let otherCustomerToken;
  let agentToken;
  let adminToken;
  let hubId;
  let parcelId;
  let parcelTrackingId;

  before(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    await Promise.all([
      Customer.deleteMany({}),
      Hub.deleteMany({}),
      Parcel.deleteMany({}),
    ]);
    flushCache();
    recentEventLogs.length = 0;
  });

  after(async () => {
    await Promise.all([
      Customer.deleteMany({}),
      Hub.deleteMany({}),
      Parcel.deleteMany({}),
    ]);
    closeCache();
    await mongoose.connection.close();
  });

  it('1. Exact MongoDB collection names are Customer, Hub, and Parcel', () => {
    assert.equal(Customer.collection.collectionName, 'Customer');
    assert.equal(Hub.collection.collectionName, 'Hub');
    assert.equal(Parcel.collection.collectionName, 'Parcel');
  });

  it('2. Charge calculation formula matches specification', () => {
    // 2 kg express: (50 + 20 * 2) * 1.5 = 135
    assert.equal(calculateParcelCharge(2, 'express'), 135);
    // 3 kg standard: 50 + 20 * 3 = 110
    assert.equal(calculateParcelCharge(3, 'standard'), 110);
    // 1.5 kg express: (50 + 30) * 1.5 = 120
    assert.equal(calculateParcelCharge(1.5, 'express'), 120);
  });

  it('3. Registration hashes password and Login returns JWT', async () => {
    const custRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Aarav Customer',
      email: 'customer1@swiftparcel.test',
      password: 'password123',
      phone: '9876543210',
      role: 'customer',
    });
    assert.equal(custRes.status, 201);
    assert.ok(custRes.body.token);
    customerToken = custRes.body.token;

    // Verify password is stored hashed in MongoDB
    const saved = await Customer.findOne({ email: 'customer1@swiftparcel.test' }).select('+password');
    assert.notEqual(saved.password, 'password123');
    assert.ok(saved.password.startsWith('$2'));

    // Register second customer, agent, and admin
    const cust2Res = await request(app).post('/api/v1/auth/register').send({
      name: 'Riya Customer',
      email: 'customer2@swiftparcel.test',
      password: 'password123',
      phone: '9876543211',
      role: 'customer',
    });
    otherCustomerToken = cust2Res.body.token;

    const agentRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Vikram Agent',
      email: 'agent@swiftparcel.test',
      password: 'password123',
      phone: '9876543212',
      role: 'agent',
    });
    assert.equal(agentRes.status, 201);
    agentToken = agentRes.body.token;

    const adminRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Neha Admin',
      email: 'admin@swiftparcel.test',
      password: 'password123',
      phone: '9876543213',
      role: 'admin',
    });
    assert.equal(adminRes.status, 201);
    adminToken = adminRes.body.token;

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'customer1@swiftparcel.test',
      password: 'password123',
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.user.role, 'customer');
  });

  it('4. AuthGuard & Authorize reject unauthorized requests', async () => {
    const noAuth = await request(app).get('/api/v1/parcels/my');
    assert.equal(noAuth.status, 401);

    const badToken = await request(app)
      .get('/api/v1/parcels/my')
      .set('Authorization', 'Bearer invalid.token.here');
    assert.equal(badToken.status, 401);

    const custCreateHub = await request(app)
      .post('/api/v1/hubs')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ name: 'Unauthorized Hub', city: 'Surat', pincode: '395001', isOperational: true });
    assert.equal(custCreateHub.status, 403);
  });

  it('5. Hub creation, node-cache HIT/MISS, and cache invalidation', async () => {
    const hubRes = await request(app)
      .post('/api/v1/hubs')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Ahmedabad Central Hub',
        city: 'Ahmedabad',
        pincode: '380001',
        isOperational: true,
      });
    assert.equal(hubRes.status, 201);
    hubId = hubRes.body.data._id;

    // First GET -> CACHE MISS
    const missRes = await request(app).get('/api/v1/hubs');
    assert.equal(missRes.status, 200);
    assert.equal(missRes.body.source, 'database');
    assert.equal(missRes.body.count, 1);

    // Second GET -> CACHE HIT
    const hitRes1 = await request(app).get('/api/v1/hubs');
    assert.equal(hitRes1.status, 200);
    assert.equal(hitRes1.body.source, 'cache');

    // Third GET -> CACHE HIT
    const hitRes2 = await request(app).get('/api/v1/hubs');
    assert.equal(hitRes2.status, 200);
    assert.equal(hitRes2.body.source, 'cache');

    console.log(
      `[TEST CACHE MEASUREMENT] MISS=${missRes.body.responseTimeMs}ms, HIT1=${hitRes1.body.responseTimeMs}ms, HIT2=${hitRes2.body.responseTimeMs}ms`
    );

    // Creating a second hub invalidates the cache
    await request(app)
      .post('/api/v1/hubs')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Surat Express Hub',
        city: 'Surat',
        pincode: '395003',
        isOperational: true,
      });

    const afterWriteRes = await request(app).get('/api/v1/hubs');
    assert.equal(afterWriteRes.body.source, 'database');
    assert.equal(afterWriteRes.body.count, 2);
  });

  it('6. Parcel booking computes charge on backend and emits EventEmitter event', async () => {
    const res = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        originHubId: hubId,
        destinationCity: 'Vadodara',
        weightKg: 2,
        serviceType: 'express',
        charge: 1, // Attempted client tamper; backend must ignore and compute 135
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.charge, 135);
    assert.equal(res.body.data.status, 'booked');
    assert.match(res.body.data.trackingId, /^SP-/);

    parcelId = res.body.data._id;
    parcelTrackingId = res.body.data.trackingId;

    // Wait one event-loop turn for setImmediate listener
    await new Promise((resolve) => setImmediate(resolve));
    const bookedLog = recentEventLogs.find(
      (entry) => entry.event === 'parcelBooked' && entry.payload.trackingId === parcelTrackingId
    );
    assert.ok(bookedLog);
    assert.ok(bookedLog.timestamp);
  });

  it('7. Customer sees own parcels and cannot access another customer parcel', async () => {
    const myRes = await request(app)
      .get('/api/v1/parcels/my')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(myRes.status, 200);
    assert.equal(myRes.body.count, 1);

    const otherMyRes = await request(app)
      .get('/api/v1/parcels/my')
      .set('Authorization', `Bearer ${otherCustomerToken}`);
    assert.equal(otherMyRes.status, 200);
    assert.equal(otherMyRes.body.count, 0);

    const trackOwn = await request(app)
      .get(`/api/v1/parcels/${parcelTrackingId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(trackOwn.status, 200);

    const trackOther = await request(app)
      .get(`/api/v1/parcels/${parcelTrackingId}`)
      .set('Authorization', `Bearer ${otherCustomerToken}`);
    assert.equal(trackOther.status, 403);
  });

  it('8. Agent status update is atomic, role-restricted, and rejects stale concurrent updates', async () => {
    // Customer cannot update parcel status
    const custUpdate = await request(app)
      .patch(`/api/v1/parcels/${parcelId}/status`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ status: 'in-transit', expectedStatus: 'booked' });
    assert.equal(custUpdate.status, 403);

    // Agent 1 updates booked -> in-transit
    const agentUpdate1 = await request(app)
      .patch(`/api/v1/parcels/${parcelId}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'in-transit', expectedStatus: 'booked' });
    assert.equal(agentUpdate1.status, 200);
    assert.equal(agentUpdate1.body.data.status, 'in-transit');

    // Concurrent Agent 2 with stale expectedStatus 'booked' gets 409 Conflict
    const staleUpdate = await request(app)
      .patch(`/api/v1/parcels/${parcelId}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'in-transit', expectedStatus: 'booked' });
    assert.equal(staleUpdate.status, 409);

    // Invalid transition skipping out-for-delivery gets 409 Conflict
    const skipUpdate = await request(app)
      .patch(`/api/v1/parcels/${parcelId}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'delivered', expectedStatus: 'in-transit' });
    assert.equal(skipUpdate.status, 409);
  });

  it('9. Customer can cancel own booked parcel via PATCH /api/v1/parcels/:id/cancel', async () => {
    // Book a fresh parcel to cancel
    const bookRes = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        originHubId: hubId,
        destinationCity: 'Rajkot',
        weightKg: 1,
        serviceType: 'standard',
      });
    assert.equal(bookRes.status, 201);
    const cancelParcelId = bookRes.body.data._id;

    // Another customer cannot cancel it -> 403
    const otherCancel = await request(app)
      .patch(`/api/v1/parcels/${cancelParcelId}/cancel`)
      .set('Authorization', `Bearer ${otherCustomerToken}`);
    assert.equal(otherCancel.status, 403);

    // Owner cancels booked parcel -> 200
    const cancelRes = await request(app)
      .patch(`/api/v1/parcels/${cancelParcelId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.data.status, 'cancelled');

    // Re-cancelling an already cancelled parcel -> 409 Conflict
    const repeatCancel = await request(app)
      .patch(`/api/v1/parcels/${cancelParcelId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(repeatCancel.status, 409);
  });
});
