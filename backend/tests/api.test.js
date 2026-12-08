const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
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
    assert.equal(calculateParcelCharge(2, 'express'), 135);
    assert.equal(calculateParcelCharge(3, 'standard'), 110);
    assert.equal(calculateParcelCharge(1.5, 'express'), 120);
  });

  it('3. Register enforces customer role, hashes password, and Login issues 1h JWT', async () => {
    // Attempt privilege escalation via role: 'admin' — server must force role: 'customer'
    const custRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Aarav Customer',
      email: 'customer1@swiftparcel.test',
      password: 'password123',
      phone: '9876543210',
      role: 'admin',
    });
    assert.equal(custRes.status, 201);
    assert.equal(custRes.body.user.role, 'customer');
    assert.equal(custRes.body.user.password, undefined);
    assert.ok(custRes.body.token);
    customerToken = custRes.body.token;

    // Verify password is stored hashed in MongoDB
    const saved = await Customer.findOne({ email: 'customer1@swiftparcel.test' }).select('+password');
    assert.notEqual(saved.password, 'password123');
    assert.ok(saved.password.startsWith('$2'));

    // Register second customer (even if role: 'agent' is sent, forced to 'customer')
    const cust2Res = await request(app).post('/api/v1/auth/register').send({
      name: 'Riya Customer',
      email: 'customer2@swiftparcel.test',
      password: 'password123',
      phone: '9876543211',
      role: 'agent',
    });
    assert.equal(cust2Res.status, 201);
    assert.equal(cust2Res.body.user.role, 'customer');
    otherCustomerToken = cust2Res.body.token;

    // Create agent and admin accounts in DB for role-based testing, then log in via API
    const passwordHash = await bcrypt.hash('password123', 10);
    await Customer.create([
      {
        name: 'Vikram Agent',
        email: 'agent@swiftparcel.test',
        password: passwordHash,
        phone: '9876543212',
        role: 'agent',
      },
      {
        name: 'Neha Admin',
        email: 'admin@swiftparcel.test',
        password: passwordHash,
        phone: '9876543213',
        role: 'admin',
      },
    ]);

    const agentLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'agent@swiftparcel.test',
      password: 'password123',
    });
    assert.equal(agentLogin.status, 200);
    agentToken = agentLogin.body.token;

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@swiftparcel.test',
      password: 'password123',
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.body.token;

    // Verify JWT payload contains id + role and 1h expiry (3600s)
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'customer1@swiftparcel.test',
      password: 'password123',
    });
    assert.equal(loginRes.status, 200);
    const decoded = jwt.verify(loginRes.body.token, process.env.JWT_SECRET);
    assert.ok(decoded.id);
    assert.equal(decoded.role, 'customer');
    assert.equal(decoded.exp - decoded.iat, 3600);

    // Invalid password returns 401
    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'customer1@swiftparcel.test',
      password: 'wrongpassword',
    });
    assert.equal(badLogin.status, 401);
  });

  it('4. AuthGuard (401), Authorize (403), ValidateParcel (400), and 404 Handler', async () => {
    const noAuth = await request(app).get('/api/v1/parcels/my');
    assert.equal(noAuth.status, 401);

    const badToken = await request(app)
      .get('/api/v1/parcels/my')
      .set('Authorization', 'Bearer invalid.token.here');
    assert.equal(badToken.status, 401);

    const expiredToken = jwt.sign(
      { id: '000000000000000000000001', role: 'customer' },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const expiredRes = await request(app)
      .get('/api/v1/parcels/my')
      .set('Authorization', `Bearer ${expiredToken}`);
    assert.equal(expiredRes.status, 401);

    // Customer cannot access agent-only hub toggle or admin hub creation
    const custCreateHub = await request(app)
      .post('/api/v1/hubs')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ name: 'Unauthorized Hub', city: 'Surat', pincode: '395001', isOperational: true });
    assert.equal(custCreateHub.status, 403);

    // Invalid parcel data returns 400 from validateParcel before DB call
    const invalidParcel = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ destinationCity: '', weightKg: -5, serviceType: 'overnight' });
    assert.equal(invalidParcel.status, 400);

    // Unknown route returns 404 with { success: false, message: 'Route not found' }
    const notFound = await request(app).get('/api/v1/does-not-exist');
    assert.equal(notFound.status, 404);
    assert.deepEqual(notFound.body, { success: false, message: 'Route not found' });
  });

  it('5. Hub listing, Agent PATCH /api/v1/hubs/:id toggle, and cache invalidation', async () => {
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

    // Public GET /api/v1/hubs without token -> CACHE MISS then CACHE HIT
    const missRes = await request(app).get('/api/v1/hubs');
    assert.equal(missRes.status, 200);
    assert.equal(missRes.body.source, 'database');

    const hitRes = await request(app).get('/api/v1/hubs');
    assert.equal(hitRes.status, 200);
    assert.equal(hitRes.body.source, 'cache');

    // Customer cannot toggle hub -> 403
    const custToggle = await request(app)
      .patch(`/api/v1/hubs/${hubId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(custToggle.status, 403);

    // Agent toggles isOperational: true -> false -> true
    const toggleOff = await request(app)
      .patch(`/api/v1/hubs/${hubId}`)
      .set('Authorization', `Bearer ${agentToken}`);
    assert.equal(toggleOff.status, 200);
    assert.equal(toggleOff.body.data.isOperational, false);

    const toggleOn = await request(app)
      .patch(`/api/v1/hubs/${hubId}`)
      .set('Authorization', `Bearer ${agentToken}`);
    assert.equal(toggleOn.status, 200);
    assert.equal(toggleOn.body.data.isOperational, true);

    // Missing hub returns 404
    const missingHub = await request(app)
      .patch('/api/v1/hubs/000000000000000000000001')
      .set('Authorization', `Bearer ${agentToken}`);
    assert.equal(missingHub.status, 404);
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
        charge: 1,
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.charge, 135);
    assert.equal(res.body.data.status, 'booked');
    assert.match(res.body.data.trackingId, /^SP-/);

    parcelId = res.body.data._id;
    parcelTrackingId = res.body.data.trackingId;

    await new Promise((resolve) => setImmediate(resolve));
    const bookedLog = recentEventLogs.find(
      (entry) => entry.event === 'parcelBooked' && entry.payload.trackingId === parcelTrackingId
    );
    assert.ok(bookedLog);
  });

  it('7. Customer sees own parcels and cannot access another customer parcel', async () => {
    const myRes = await request(app)
      .get('/api/v1/parcels/my')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(myRes.status, 200);
    assert.equal(myRes.body.count, 1);

    // Agent accessing customer-only /my returns 403
    const agentMyRes = await request(app)
      .get('/api/v1/parcels/my')
      .set('Authorization', `Bearer ${agentToken}`);
    assert.equal(agentMyRes.status, 403);

    const trackOther = await request(app)
      .get(`/api/v1/parcels/${parcelTrackingId}`)
      .set('Authorization', `Bearer ${otherCustomerToken}`);
    assert.equal(trackOther.status, 403);
  });

  it('8. Agent status update is atomic, role-restricted, and rejects stale concurrent updates', async () => {
    const custUpdate = await request(app)
      .patch(`/api/v1/parcels/${parcelId}/status`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ status: 'in-transit', expectedStatus: 'booked' });
    assert.equal(custUpdate.status, 403);

    const agentUpdate1 = await request(app)
      .patch(`/api/v1/parcels/${parcelId}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'in-transit', expectedStatus: 'booked' });
    assert.equal(agentUpdate1.status, 200);
    assert.equal(agentUpdate1.body.data.status, 'in-transit');

    const staleUpdate = await request(app)
      .patch(`/api/v1/parcels/${parcelId}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'in-transit', expectedStatus: 'booked' });
    assert.equal(staleUpdate.status, 409);

    const skipUpdate = await request(app)
      .patch(`/api/v1/parcels/${parcelId}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'delivered', expectedStatus: 'in-transit' });
    assert.equal(skipUpdate.status, 409);
  });

  it('9. Customer can cancel own booked parcel via PATCH /api/v1/parcels/:id/cancel', async () => {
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

    const otherCancel = await request(app)
      .patch(`/api/v1/parcels/${cancelParcelId}/cancel`)
      .set('Authorization', `Bearer ${otherCustomerToken}`);
    assert.equal(otherCancel.status, 403);

    const cancelRes = await request(app)
      .patch(`/api/v1/parcels/${cancelParcelId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.data.status, 'cancelled');

    const repeatCancel = await request(app)
      .patch(`/api/v1/parcels/${cancelParcelId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(repeatCancel.status, 409);
  });
});
