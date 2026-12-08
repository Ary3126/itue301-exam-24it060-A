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
const { HUBS_CACHE_TTL_SECONDS } = require('../config/cache');
const { flushCache, closeCache } = require('../services/cacheService');
const parcelEvents = require('../events/parcelEvents');
const { recentNotificationLogs } = require('../listeners/notificationListener');

describe('SwiftParcel Full-Stack Backend API & Services', () => {
  let customerToken;
  let otherCustomerToken;
  let agentToken;
  let adminToken;
  let hubId;
  let inactiveHubId;
  let parcelId;
  let parcelTrackingId;

  before(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    await Promise.all([
      Customer.deleteMany({}),
      Hub.deleteMany({}),
      Parcel.deleteMany({}),
    ]);
    await Parcel.syncIndexes();
    flushCache();
    recentNotificationLogs.length = 0;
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

  it('1. Exact MongoDB collection names, timestamps, and Parcel compound index', async () => {
    assert.equal(Customer.collection.collectionName, 'Customer');
    assert.equal(Hub.collection.collectionName, 'Hub');
    assert.equal(Parcel.collection.collectionName, 'Parcel');

    assert.equal(Customer.schema.options.timestamps, true);
    assert.equal(Hub.schema.options.timestamps, true);
    assert.equal(Parcel.schema.options.timestamps, true);

    const indexes = await Parcel.collection.indexes();
    const hasCompoundIndex = indexes.some(
      (idx) => idx.key && idx.key.customerId === 1 && idx.key.createdAt === -1
    );
    assert.equal(hasCompoundIndex, true);
  });

  it('2. Charge calculation formula matches specification', () => {
    assert.equal(calculateParcelCharge(2, 'express'), 135);
    assert.equal(calculateParcelCharge(3, 'standard'), 110);
    assert.equal(calculateParcelCharge(1.5, 'express'), 120);
  });

  it('3. Register enforces customer role, hashes/hides password, and Login issues 1h JWT', async () => {
    const custRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Aarav Customer',
      email: 'CUSTOMER1@SWIFTPARCEL.TEST',
      password: 'password123',
      phone: '9876543210',
      role: 'admin',
    });
    assert.equal(custRes.status, 201);
    assert.equal(custRes.body.user.role, 'customer');
    assert.equal(custRes.body.user.email, 'customer1@swiftparcel.test');
    assert.equal(custRes.body.user.password, undefined);
    customerToken = custRes.body.token;

    // Duplicate email triggers 409 Conflict
    const dupRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Dup Customer',
      email: 'customer1@swiftparcel.test',
      password: 'password123',
      phone: '9876543219',
    });
    assert.equal(dupRes.status, 409);

    // Default Mongoose query excludes password (select: false)
    const defaultQuery = await Customer.findOne({ email: 'customer1@swiftparcel.test' });
    assert.equal(defaultQuery.password, undefined);

    const saved = await Customer.findOne({ email: 'customer1@swiftparcel.test' }).select('+password');
    assert.notEqual(saved.password, 'password123');
    assert.ok(saved.password.startsWith('$2'));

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

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'customer1@swiftparcel.test',
      password: 'password123',
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.user.password, undefined);
    const decoded = jwt.verify(loginRes.body.token, process.env.JWT_SECRET);
    assert.ok(decoded.id);
    assert.equal(decoded.role, 'customer');
    assert.equal(decoded.exp - decoded.iat, 3600);

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'customer1@swiftparcel.test',
      password: 'wrongpassword',
    });
    assert.equal(badLogin.status, 401);
  });

  it('4. AuthGuard (401), Authorize (403), ValidateParcel (400), CastError (400), and 404 Handler', async () => {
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

    // Weight below 0.1 or above 30 rejected with 400
    const tooLight = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ destinationCity: 'Surat', weightKg: 0.05, serviceType: 'standard' });
    assert.equal(tooLight.status, 400);

    const tooHeavy = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ destinationCity: 'Surat', weightKg: 35, serviceType: 'standard' });
    assert.equal(tooHeavy.status, 400);

    // Invalid serviceType rejected with 400
    const badService = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ destinationCity: 'Surat', weightKg: 2, serviceType: 'drone' });
    assert.equal(badService.status, 400);

    // Invalid ObjectId (CastError) handled cleanly with 400 and no stack trace
    const castErrRes = await request(app)
      .patch('/api/v1/hubs/not-a-valid-objectid')
      .set('Authorization', `Bearer ${agentToken}`);
    assert.equal(castErrRes.status, 400);
    assert.equal(castErrRes.body.success, false);
    assert.equal(castErrRes.body.stack, undefined);

    const notFound = await request(app).get('/api/v1/does-not-exist');
    assert.equal(notFound.status, 404);
    assert.deepEqual(notFound.body, { success: false, message: 'Route not found' });
  });

  it('5. Hub schema validation (pincode), listing, and Agent toggle', async () => {
    // Invalid pincode rejected via Mongoose ValidationError (400)
    const badHub = await request(app)
      .post('/api/v1/hubs')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Bad Hub', city: 'Surat', pincode: '12AB', isOperational: true });
    assert.equal(badHub.status, 400);
    assert.ok(Array.isArray(badHub.body.errors));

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

    const inactiveHubRes = await request(app)
      .post('/api/v1/hubs')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Rajkot Maintenance Hub',
        city: 'Rajkot',
        pincode: '360001',
        isOperational: false,
      });
    assert.equal(inactiveHubRes.status, 201);
    inactiveHubId = inactiveHubRes.body.data._id;

    const missRes = await request(app).get('/api/v1/hubs');
    assert.equal(missRes.status, 200);
    assert.equal(missRes.headers['x-cache'], 'MISS');
    assert.equal(missRes.body.source, 'database');

    const hitRes = await request(app).get('/api/v1/hubs');
    assert.equal(hitRes.status, 200);
    assert.equal(hitRes.headers['x-cache'], 'HIT');
    assert.equal(hitRes.body.source, 'cache');
    assert.deepEqual(hitRes.body.data, missRes.body.data);
    assert.equal(HUBS_CACHE_TTL_SECONDS, 60);

    // Unauthorized hub update does NOT invalidate cache
    const custToggle = await request(app)
      .patch(`/api/v1/hubs/${hubId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(custToggle.status, 403);

    const stillHitRes = await request(app).get('/api/v1/hubs');
    assert.equal(stillHitRes.headers['x-cache'], 'HIT');

    // Authorized agent update invalidates cache -> next GET is MISS with updated data, then HIT
    const toggleOff = await request(app)
      .patch(`/api/v1/hubs/${hubId}`)
      .set('Authorization', `Bearer ${agentToken}`);
    assert.equal(toggleOff.status, 200);
    assert.equal(toggleOff.body.data.isOperational, false);

    const afterInvalidateMiss = await request(app).get('/api/v1/hubs');
    assert.equal(afterInvalidateMiss.headers['x-cache'], 'MISS');
    const updatedHubInList = afterInvalidateMiss.body.data.find((h) => h._id === hubId);
    assert.equal(updatedHubInList.isOperational, false);

    const afterInvalidateHit = await request(app).get('/api/v1/hubs');
    assert.equal(afterInvalidateHit.headers['x-cache'], 'HIT');

    const toggleOn = await request(app)
      .patch(`/api/v1/hubs/${hubId}`)
      .set('Authorization', `Bearer ${agentToken}`);
    assert.equal(toggleOn.status, 200);
    assert.equal(toggleOn.body.data.isOperational, true);
  });

  it('6. Parcel booking validates operational hub, computes ₹135 charge, and generates trackingId', async () => {
    // Nonexistent hub returns 400
    const missingHubBook = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        originHubId: '000000000000000000000001',
        destinationCity: 'Vadodara',
        weightKg: 2,
        serviceType: 'express',
      });
    assert.equal(missingHubBook.status, 400);

    // Non-operational hub returns 400
    const inactiveHubBook = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        originHubId: inactiveHubId,
        destinationCity: 'Vadodara',
        weightKg: 2,
        serviceType: 'express',
      });
    assert.equal(inactiveHubBook.status, 400);

    // Operational hub returns 201 with backend-computed ₹135 charge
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
    assert.match(res.body.data.trackingId, /^SP\d+$/);

    parcelId = res.body.data._id;
    parcelTrackingId = res.body.data.trackingId;
  });

  it('7. GET /parcels/my returns newest first and populates originHubId (name, city only)', async () => {
    // Create a second parcel slightly later to test createdAt: -1 ordering
    const secondRes = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        originHubId: hubId,
        destinationCity: 'Surat',
        weightKg: 1,
        serviceType: 'standard',
      });
    assert.equal(secondRes.status, 201);

    const myRes = await request(app)
      .get('/api/v1/parcels/my')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(myRes.status, 200);
    assert.equal(myRes.body.count, 2);
    // Newest first
    assert.equal(myRes.body.data[0].destinationCity, 'Surat');
    assert.equal(myRes.body.data[1].destinationCity, 'Vadodara');
    // Populated with only name and city (plus _id)
    assert.equal(myRes.body.data[0].originHubId.name, 'Ahmedabad Central Hub');
    assert.equal(myRes.body.data[0].originHubId.city, 'Ahmedabad');
    assert.equal(myRes.body.data[0].originHubId.pincode, undefined);

    const trackOther = await request(app)
      .get(`/api/v1/parcels/${parcelTrackingId}`)
      .set('Authorization', `Bearer ${otherCustomerToken}`);
    assert.equal(trackOther.status, 403);
  });

  it('8. Agent status update enforces forward-only FLOW and rejects invalid transitions with 400', async () => {
    // Invalid skipped transition: booked -> delivered -> 400
    const skipRes = await request(app)
      .patch(`/api/v1/parcels/${parcelId}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'delivered' });
    assert.equal(skipRes.status, 400);

    // Same status: booked -> booked -> 400
    const sameRes = await request(app)
      .patch(`/api/v1/parcels/${parcelId}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'booked' });
    assert.equal(sameRes.status, 400);

    // Cannot move to cancelled via status endpoint -> 400
    const cancelViaStatus = await request(app)
      .patch(`/api/v1/parcels/${parcelId}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'cancelled' });
    assert.equal(cancelViaStatus.status, 400);

    // Valid forward sequence: booked -> in-transit -> out-for-delivery -> delivered
    const s1 = await request(app)
      .patch(`/api/v1/parcels/${parcelId}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'in-transit' });
    assert.equal(s1.status, 200);
    assert.equal(s1.body.data.status, 'in-transit');

    const s2 = await request(app)
      .patch(`/api/v1/parcels/${parcelId}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'out-for-delivery' });
    assert.equal(s2.status, 200);
    assert.equal(s2.body.data.status, 'out-for-delivery');

    const s3 = await request(app)
      .patch(`/api/v1/parcels/${parcelId}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'delivered' });
    assert.equal(s3.status, 200);
    assert.equal(s3.body.data.status, 'delivered');

    // Backward transition: delivered -> in-transit -> 400
    const backwardRes = await request(app)
      .patch(`/api/v1/parcels/${parcelId}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'in-transit' });
    assert.equal(backwardRes.status, 400);
  });

  it('9. Only booked parcels can be cancelled (non-booked returns 400)', async () => {
    // Delivered parcel cannot be cancelled -> 400
    const cancelDelivered = await request(app)
      .patch(`/api/v1/parcels/${parcelId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(cancelDelivered.status, 400);

    // Book fresh parcel to cancel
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
    assert.equal(repeatCancel.status, 400);
  });

  it('10. EventEmitter parcel-booked fires once, responds immediately, and logs start -> done (~2s)', async () => {
    assert.equal(parcelEvents.listenerCount('parcel-booked'), 1);

    let emittedCount = 0;
    let capturedPayload = null;
    const spyListener = (payload) => {
      emittedCount += 1;
      capturedPayload = payload;
    };
    parcelEvents.once('parcel-booked', spyListener);

    const t0 = Date.now();
    const res = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        originHubId: hubId,
        destinationCity: 'Bhavnagar',
        weightKg: 2,
        serviceType: 'express',
      });
    const elapsedHttpMs = Date.now() - t0;

    assert.equal(res.status, 201);
    // HTTP response returns immediately without waiting for the 2000ms notification delay
    assert.ok(elapsedHttpMs < 1000, `Expected <1000ms, got ${elapsedHttpMs}ms`);
    assert.equal(emittedCount, 1);
    assert.equal(capturedPayload.trackingId, res.body.data.trackingId);
    assert.equal(capturedPayload.destinationCity, 'Bhavnagar');
    assert.equal(capturedPayload.customerEmail, 'customer1@swiftparcel.test');

    // Start log exists immediately, done log does NOT exist yet
    const startLog = recentNotificationLogs.find(
      (l) => l.phase === 'start' && l.trackingId === res.body.data.trackingId
    );
    assert.ok(startLog);
    assert.equal(
      recentNotificationLogs.some(
        (l) => l.phase === 'done' && l.trackingId === res.body.data.trackingId
      ),
      false
    );

    // Wait ~2.1s for simulated SMS notification completion
    await new Promise((resolve) => setTimeout(resolve, 2150));
    const doneLog = recentNotificationLogs.find(
      (l) => l.phase === 'done' && l.trackingId === res.body.data.trackingId
    );
    assert.ok(doneLog);

    const delayMs = new Date(doneLog.timestamp).getTime() - new Date(startLog.timestamp).getTime();
    assert.ok(delayMs >= 1900, `Expected ~2000ms delay, got ${delayMs}ms`);

    // Invalid payload / error event does not crash the server
    assert.doesNotThrow(() => {
      parcelEvents.emit('parcel-booked', null);
      parcelEvents.emit('error', new Error('Simulated listener error'));
    });
  });
});
