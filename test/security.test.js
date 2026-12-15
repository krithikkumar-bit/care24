const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { PassThrough, Writable } = require('node:stream');
const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = crypto.randomBytes(64).toString('hex');
process.env.MONGODB_URI = 'mongodb://localhost:27017/care24_test';
process.env.CORS_ORIGINS = 'https://care24-mocha.vercel.app,http://localhost:3000';

const { createApp } = require('../server');
const { validateEnv } = require('../utils/env');
const User = require('../models/User');
const Patient = require('../models/Patient');
const Caregiver = require('../models/Caregiver');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const EmergencyContact = require('../models/EmergencyContact');
const SosLog = require('../models/SosLog');

const USER_A_ID = '65f000000000000000000001';
const USER_B_ID = '65f000000000000000000002';
const CG_A_USER_ID = '65f000000000000000000003';
const ADMIN_ID = '65f000000000000000000005';
const CG_A_ID = '65f000000000000000000011';
const CG_B_ID = '65f000000000000000000012';
const PATIENT_A_ID = '65f000000000000000000021';
const PATIENT_B_ID = '65f000000000000000000022';
const SERVICE_ID = '65f000000000000000000031';
const BOOKING_A_ID = '65f000000000000000000041';
const BOOKING_B_ID = '65f000000000000000000042';
const CONTACT_B_ID = '65f000000000000000000052';

function makeToken(id, role, tv = 0) {
  return jwt.sign({ id, role, tv }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '1h'
  });
}

function makeQuery(result) {
  return {
    select() { return this; },
    populate() { return this; },
    sort() { return this; },
    limit() { return this; },
    lean() { return Promise.resolve(result); },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); }
  };
}

function withUserStubs(usersMap) {
  const origFindById = User.findById;
  User.findById = (id) => makeQuery(usersMap[String(id)] || null);
  return () => {
    User.findById = origFindById;
  };
}

function inject(app, { method = 'GET', url = '/', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const reqSocket = new PassThrough();
    reqSocket.remoteAddress = '127.0.0.1';
    reqSocket.remotePort = 54321;
    reqSocket.encrypted = false;

    const req = new http.IncomingMessage(reqSocket);
    req.method = method.toUpperCase();
    req.url = url;

    const lowerHeaders = {};
    for (const [k, v] of Object.entries(headers)) {
      lowerHeaders[k.toLowerCase()] = v;
    }

    let rawBody = null;
    if (body !== null && body !== undefined) {
      rawBody = typeof body === 'string' || Buffer.isBuffer(body) ? Buffer.from(body) : Buffer.from(JSON.stringify(body));
      if (!lowerHeaders['content-length']) {
        lowerHeaders['content-length'] = String(rawBody.length);
      }
      if (!lowerHeaders['content-type'] && typeof body === 'object' && !Buffer.isBuffer(body)) {
        lowerHeaders['content-type'] = 'application/json';
      }
    }
    req.headers = lowerHeaders;

    const res = new http.ServerResponse(req);
    const outChunks = [];
    const resSocket = new Writable({
      write(chunk, _enc, cb) {
        outChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        cb();
      }
    });
    resSocket.cork = () => {};
    resSocket.uncork = () => {};
    resSocket.destroy = () => {};
    resSocket.remoteAddress = '127.0.0.1';
    res.assignSocket(resSocket);

    res.on('finish', () => {
      const raw = Buffer.concat(outChunks).toString('utf8');
      const headerEnd = raw.indexOf('\r\n\r\n');
      const text = headerEnd >= 0 ? raw.slice(headerEnd + 4) : raw;
      const normalizedHeaders = {};
      for (const [k, v] of Object.entries(res.getHeaders())) {
        normalizedHeaders[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : String(v);
      }
      resolve({
        status: res.statusCode,
        headers: normalizedHeaders,
        text,
        json() {
          return JSON.parse(text);
        }
      });
    });

    res.on('error', reject);
    app.handle(req, res, (err) => {
      if (err) reject(err);
    });

    if (rawBody) {
      req.push(rawBody);
    }
    req.push(null);
  });
}

function createTestApp(rateLimits = { apiMax: 500, authMax: 50, sosMax: 50, adminMax: 50 }) {
  return createApp({ enableLogging: false, rateLimits });
}

test('Environment validator rejects missing, short, and known leaked secrets', () => {
  const origSecret = process.env.JWT_SECRET;
  const origUri = process.env.MONGODB_URI;

  try {
    process.env.JWT_SECRET = 'care24-super-secret-key-2025';
    assert.throws(() => validateEnv(), /known leaked/);

    process.env.JWT_SECRET = 'too-short';
    assert.throws(() => validateEnv(), /at least 32 characters/);

    process.env.JWT_SECRET = origSecret;
    process.env.MONGODB_URI = 'http://not-mongo';
    assert.throws(() => validateEnv(), /MONGODB_URI/);

    process.env.MONGODB_URI = origUri;
    assert.doesNotThrow(() => validateEnv());
  } finally {
    process.env.JWT_SECRET = origSecret;
    process.env.MONGODB_URI = origUri;
  }
});

test('Security headers, CSP, CORS allowlist, and exposed-file blocking', async () => {
  const app = createTestApp();

  const homeRes = await inject(app, { method: 'GET', url: '/' });
  assert.equal(homeRes.status, 200);
  assert.equal(homeRes.headers['x-powered-by'], undefined);
  assert.equal(homeRes.headers['x-content-type-options'], 'nosniff');
  assert.equal(homeRes.headers['x-frame-options'], 'DENY');
  assert.equal(homeRes.headers['referrer-policy'], 'strict-origin-when-cross-origin');
  assert.match(homeRes.headers['permissions-policy'] || '', /geolocation=\(self\)/);

  const csp = homeRes.headers['content-security-policy'] || '';
  assert.match(csp, /script-src-attr 'none'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/);

  const allowedCors = await inject(app, {
    method: 'GET',
    url: '/api/health',
    headers: { Origin: 'https://care24-mocha.vercel.app' }
  });
  assert.equal(allowedCors.status, 200);
  assert.equal(allowedCors.headers['access-control-allow-origin'], 'https://care24-mocha.vercel.app');
  assert.equal(allowedCors.headers['cache-control'], 'no-store');

  const blockedCors = await inject(app, {
    method: 'GET',
    url: '/api/health',
    headers: { Origin: 'https://evil-attacker.example' }
  });
  assert.equal(blockedCors.status, 403);
  assert.equal(blockedCors.headers['access-control-allow-origin'], undefined);

  const blockedPreflight = await inject(app, {
    method: 'OPTIONS',
    url: '/api/auth/login',
    headers: {
      Origin: 'https://evil-attacker.example',
      'Access-Control-Request-Method': 'POST'
    }
  });
  assert.equal(blockedPreflight.status, 403);
  assert.equal(blockedPreflight.headers['access-control-allow-origin'], undefined);

  const envRes = await inject(app, { method: 'GET', url: '/.env' });
  assert.equal(envRes.status, 404);
  const gitRes = await inject(app, { method: 'GET', url: '/.git/config' });
  assert.equal(gitRes.status, 404);

  const api404 = await inject(app, { method: 'GET', url: '/api/does-not-exist' });
  assert.equal(api404.status, 404);
  assert.equal(api404.json().message, 'API endpoint not found');
});

test('NoSQL injection, prototype pollution, invalid JSON, and payload limit protections', async () => {
  const app = createTestApp();

  const nosqlBody = await inject(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: { email: { $ne: null }, password: 'x' }
  });
  assert.equal(nosqlBody.status, 400);

  const nosqlQuery = await inject(app, {
    method: 'GET',
    url: '/api/caregivers?specialty[$ne]=Nursing'
  });
  assert.equal(nosqlQuery.status, 400);

  const protoPollute = await inject(app, {
    method: 'POST',
    url: '/api/auth/login',
    headers: { 'Content-Type': 'application/json' },
    body: '{"__proto__":{"polluted":true},"email":"a@b.com","password":"x"}'
  });
  assert.equal(protoPollute.status, 400);

  const badJson = await inject(app, {
    method: 'POST',
    url: '/api/auth/login',
    headers: { 'Content-Type': 'application/json' },
    body: '{bad json'
  });
  assert.equal(badJson.status, 400);
  assert.equal(badJson.json().message, 'Invalid JSON payload');

  const huge = await inject(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: { email: 'a@b.com', password: 'x'.repeat(60000) }
  });
  assert.equal(huge.status, 413);
});

test('Unauthenticated access blocked on all protected routes', async () => {
  const app = createTestApp();
  const checks = [
    ['GET', '/api/auth/me'],
    ['PUT', '/api/auth/change-password'],
    ['POST', '/api/auth/logout-all'],
    ['GET', '/api/patients/me'],
    ['GET', `/api/patients/${USER_A_ID}`],
    ['POST', `/api/patients/${USER_A_ID}`],
    ['DELETE', `/api/patients/${USER_A_ID}`],
    ['GET', '/api/sos/contacts'],
    ['GET', `/api/sos/contacts/${USER_A_ID}`],
    ['POST', '/api/sos/add-contact'],
    ['DELETE', `/api/sos/delete-contact/${CONTACT_B_ID}`],
    ['POST', '/api/sos/trigger'],
    ['GET', '/api/bookings'],
    ['POST', '/api/bookings'],
    ['PUT', `/api/bookings/${BOOKING_B_ID}/status`],
    ['POST', `/api/bookings/${BOOKING_B_ID}/notes`],
    ['GET', '/api/complaints/my'],
    ['POST', '/api/complaints'],
    ['GET', '/api/caregivers/me/profile'],
    ['PUT', '/api/caregivers/me/availability'],
    ['GET', '/api/admin/stats'],
    ['GET', '/api/admin/caregivers'],
    ['GET', '/api/admin/users'],
    ['GET', '/api/admin/complaints'],
    ['PUT', `/api/admin/caregivers/${CG_A_ID}/verify`],
    ['PUT', `/api/admin/caregivers/${CG_A_ID}/reject`]
  ];

  for (const [method, url] of checks) {
    const res = await inject(app, { method, url });
    assert.equal(res.status, 401, `Expected 401 for ${method} ${url}, got ${res.status}`);
  }
});

test('Registration blocks admin role escalation, enforces password strength, and hashes with bcrypt rounds=12', async () => {
  const app = createTestApp();
  const origFindOne = User.findOne;
  const origSave = User.prototype.save;
  let capturedUser = null;

  User.findOne = () => Promise.resolve(null);
  User.prototype.save = async function () {
    capturedUser = this;
    return this;
  };

  try {
    const adminAttempt = await inject(app, {
      method: 'POST',
      url: '/api/auth/register',
      body: {
        firstName: 'Evil',
        lastName: 'Hacker',
        email: 'evil@example.com',
        phone: '+919876543210',
        password: 'StrongPassword!1',
        role: 'admin'
      }
    });
    assert.equal(adminAttempt.status, 403);

    const weakPw = await inject(app, {
      method: 'POST',
      url: '/api/auth/register',
      body: {
        firstName: 'Test',
        email: 'weak@example.com',
        password: '1234',
        role: 'user'
      }
    });
    assert.equal(weakPw.status, 400);

    const validReg = await inject(app, {
      method: 'POST',
      url: '/api/auth/register',
      body: {
        firstName: 'Anita',
        lastName: 'Sharma',
        email: 'ANITA@Example.com',
        phone: '+91 98765 43210',
        password: 'StrongPassword!1',
        role: 'user'
      }
    });
    assert.equal(validReg.status, 201);
    const body = validReg.json();
    assert.equal(body.user.role, 'user');
    assert.equal(body.user.email, 'anita@example.com');
    assert.equal(body.user.password, undefined);
    assert.ok(capturedUser);
    assert.equal(bcrypt.getRounds(capturedUser.password), 12);
    assert.equal(await bcrypt.compare('StrongPassword!1', capturedUser.password), true);
  } finally {
    User.findOne = origFindOne;
    User.prototype.save = origSave;
  }
});

test('Login prevents user enumeration and locks account after repeated failed attempts', async () => {
  const app = createTestApp();
  const origFindOne = User.findOne;
  const origUpdateOne = User.updateOne;

  const passwordHash = await bcrypt.hash('ValidPass!123', 12);
  const fakeUser = {
    _id: USER_A_ID,
    firstName: 'Asha',
    lastName: 'Verma',
    email: 'asha@example.com',
    role: 'user',
    isActive: true,
    tokenVersion: 0,
    password: passwordHash,
    failedLoginAttempts: 0,
    lockUntil: null
  };

  User.findOne = (query) => {
    const found = query.email === 'asha@example.com' ? fakeUser : null;
    return makeQuery(found);
  };
  User.updateOne = (_filter, update) => {
    if (update && update.$set) {
      Object.assign(fakeUser, update.$set);
    }
    return Promise.resolve({ modifiedCount: 1 });
  };

  try {
    const unknownRes = await inject(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'nobody@example.com', password: 'WrongPassword!1' }
    });
    assert.equal(unknownRes.status, 401);

    const wrongPwRes = await inject(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'asha@example.com', password: 'WrongPassword!1' }
    });
    assert.equal(wrongPwRes.status, 401);
    assert.equal(unknownRes.json().message, wrongPwRes.json().message);

    for (let i = 0; i < 4; i++) {
      await inject(app, {
        method: 'POST',
        url: '/api/auth/login',
        body: { email: 'asha@example.com', password: 'WrongPassword!1' }
      });
    }

    const lockedRes = await inject(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'asha@example.com', password: 'ValidPass!123' }
    });
    assert.equal(lockedRes.status, 429);
  } finally {
    User.findOne = origFindOne;
    User.updateOne = origUpdateOne;
  }
});

test('RBAC, tokenVersion revocation, IDOR checks, SOS coords, and server-side booking pricing', async () => {
  const app = createTestApp();
  const usersMap = {
    [USER_A_ID]: { _id: USER_A_ID, firstName: 'UserA', role: 'user', isActive: true, tokenVersion: 0 },
    [USER_B_ID]: { _id: USER_B_ID, firstName: 'UserB', role: 'user', isActive: true, tokenVersion: 0 },
    [CG_A_USER_ID]: { _id: CG_A_USER_ID, firstName: 'CgA', role: 'caregiver', isActive: true, tokenVersion: 0 },
    [ADMIN_ID]: { _id: ADMIN_ID, firstName: 'Admin', role: 'admin', isActive: true, tokenVersion: 2 }
  };

  const restoreUsers = withUserStubs(usersMap);
  const origPatientFindById = Patient.findById;
  const origCgFindOne = Caregiver.findOne;
  const origCgFindById = Caregiver.findById;
  const origSvcFindById = Service.findById;
  const origBookingFindById = Booking.findById;
  const origBookingCreate = Booking.create;
  const origEmcDelete = EmergencyContact.findOneAndDelete;
  const origEmcFind = EmergencyContact.find;
  const origSosCreate = SosLog.create;
  const origUserCount = User.countDocuments;
  const origCgCount = Caregiver.countDocuments;
  const origBookingCount = Booking.countDocuments;
  const origBookingFind = Booking.find;
  const origSosCount = SosLog.countDocuments;

  let createdBookingPayload = null;

  Patient.findById = (id) => {
    if (id === PATIENT_A_ID) return makeQuery({ _id: PATIENT_A_ID, userId: USER_A_ID });
    if (id === PATIENT_B_ID) return makeQuery({ _id: PATIENT_B_ID, userId: USER_B_ID });
    return makeQuery(null);
  };
  Service.findById = (id) => (id === SERVICE_ID ? makeQuery({ _id: SERVICE_ID, price: 800 }) : makeQuery(null));
  Caregiver.findById = (id) =>
    id === CG_A_ID ? makeQuery({ _id: CG_A_ID, hourlyRate: 900, verified: true, available: true }) : makeQuery(null);
  Caregiver.findOne = (q) => makeQuery(String(q.userId) === CG_A_USER_ID ? { _id: CG_A_ID, userId: CG_A_USER_ID } : null);
  Booking.create = async (data) => {
    createdBookingPayload = data;
    return { _id: BOOKING_A_ID, ...data };
  };
  Booking.findById = (id) => {
    if (id === BOOKING_A_ID) {
      return makeQuery({
        _id: BOOKING_A_ID,
        userId: { equals: (x) => String(x) === USER_A_ID },
        caregiverId: { equals: (x) => String(x) === CG_A_ID },
        status: 'completed',
        save: async () => {}
      });
    }
    if (id === BOOKING_B_ID) {
      return makeQuery({
        _id: BOOKING_B_ID,
        userId: { equals: (x) => String(x) === USER_B_ID },
        caregiverId: { equals: (x) => String(x) === CG_B_ID },
        status: 'pending',
        save: async () => {}
      });
    }
    return makeQuery(null);
  };
  EmergencyContact.findOneAndDelete = (q) =>
    Promise.resolve(q._id === CONTACT_B_ID && q.userId === USER_B_ID ? { _id: CONTACT_B_ID } : null);
  EmergencyContact.find = () => Promise.resolve([{ name: 'Son', phone: '+919876543210' }]);
  SosLog.create = async (d) => d;
  User.countDocuments = () => Promise.resolve(3);
  Caregiver.countDocuments = () => Promise.resolve(1);
  Booking.countDocuments = () => Promise.resolve(2);
  SosLog.countDocuments = () => Promise.resolve(0);
  Booking.find = () => makeQuery([]);

  const userAToken = makeToken(USER_A_ID, 'user', 0);
  const cgAToken = makeToken(CG_A_USER_ID, 'caregiver', 0);
  const staleAdminToken = makeToken(ADMIN_ID, 'admin', 0);
  const validAdminToken = makeToken(ADMIN_ID, 'admin', 2);

  try {
    assert.equal((await inject(app, { method: 'GET', url: '/api/admin/stats', headers: { Authorization: `Bearer ${userAToken}` } })).status, 403);
    assert.equal((await inject(app, { method: 'GET', url: '/api/admin/stats', headers: { Authorization: `Bearer ${staleAdminToken}` } })).status, 401);
    assert.equal((await inject(app, { method: 'GET', url: '/api/admin/stats', headers: { Authorization: `Bearer ${validAdminToken}` } })).status, 200);

    // Forged JWT rejected
    const algNoneToken = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url') + '.' +
      Buffer.from(JSON.stringify({ id: ADMIN_ID, role: 'admin', tv: 2 })).toString('base64url') + '.';
    assert.equal((await inject(app, { method: 'GET', url: '/api/admin/stats', headers: { Authorization: `Bearer ${algNoneToken}` } })).status, 401);

    // Patient & SOS IDORs blocked
    assert.equal((await inject(app, { method: 'GET', url: `/api/patients/${USER_B_ID}`, headers: { Authorization: `Bearer ${userAToken}` } })).status, 403);
    assert.equal((await inject(app, { method: 'DELETE', url: `/api/patients/${USER_B_ID}`, headers: { Authorization: `Bearer ${userAToken}` } })).status, 403);
    assert.equal((await inject(app, { method: 'GET', url: `/api/sos/contacts/${USER_B_ID}`, headers: { Authorization: `Bearer ${userAToken}` } })).status, 403);
    assert.equal(
      (await inject(app, {
        method: 'POST',
        url: '/api/sos/add-contact',
        headers: { Authorization: `Bearer ${userAToken}` },
        body: { userId: USER_B_ID, name: 'Test', relation: 'Friend', phone: '+919876543210' }
      })).status,
      403
    );
    assert.equal(
      (await inject(app, {
        method: 'DELETE',
        url: `/api/sos/delete-contact/${CONTACT_B_ID}`,
        headers: { Authorization: `Bearer ${userAToken}` }
      })).status,
      404
    );

    // SOS accepts 0,0 numeric coordinates and rejects invalid coordinates
    assert.equal(
      (await inject(app, {
        method: 'POST',
        url: '/api/sos/trigger',
        headers: { Authorization: `Bearer ${userAToken}` },
        body: { latitude: 0, longitude: 0 }
      })).status,
      200
    );
    assert.equal(
      (await inject(app, {
        method: 'POST',
        url: '/api/sos/trigger',
        headers: { Authorization: `Bearer ${userAToken}` },
        body: { latitude: 95, longitude: 0 }
      })).status,
      400
    );

    // Booking patient IDOR blocked
    const futureDate = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    assert.equal(
      (await inject(app, {
        method: 'POST',
        url: '/api/bookings',
        headers: { Authorization: `Bearer ${userAToken}` },
        body: {
          patientId: PATIENT_B_ID,
          serviceId: SERVICE_ID,
          caregiverId: CG_A_ID,
          date: futureDate,
          time: '10:00',
          durationType: 'hourly'
        }
      })).status,
      403
    );

    // Server-side cost computed even if attacker sends cost: 1
    const bookingOk = await inject(app, {
      method: 'POST',
      url: '/api/bookings',
      headers: { Authorization: `Bearer ${userAToken}` },
      body: {
        patientId: PATIENT_A_ID,
        serviceId: SERVICE_ID,
        caregiverId: CG_A_ID,
        date: futureDate,
        time: '10:00',
        durationType: 'hourly',
        cost: 1
      }
    });
    assert.equal(bookingOk.status, 201);
    assert.equal(createdBookingPayload.cost, 3600);

    // Booking ownership & state machine checks
    assert.equal(
      (await inject(app, {
        method: 'PUT',
        url: `/api/bookings/${BOOKING_B_ID}/status`,
        headers: { Authorization: `Bearer ${cgAToken}` },
        body: { status: 'accepted' }
      })).status,
      403
    );
    assert.equal(
      (await inject(app, {
        method: 'PUT',
        url: `/api/bookings/${BOOKING_A_ID}/status`,
        headers: { Authorization: `Bearer ${cgAToken}` },
        body: { status: 'accepted' }
      })).status,
      400
    );
    assert.equal(
      (await inject(app, {
        method: 'PUT',
        url: `/api/bookings/${BOOKING_B_ID}/status`,
        headers: { Authorization: `Bearer ${userAToken}` },
        body: { status: 'cancelled' }
      })).status,
      403
    );
  } finally {
    restoreUsers();
    Patient.findById = origPatientFindById;
    Caregiver.findOne = origCgFindOne;
    Caregiver.findById = origCgFindById;
    Service.findById = origSvcFindById;
    Booking.findById = origBookingFindById;
    Booking.create = origBookingCreate;
    EmergencyContact.findOneAndDelete = origEmcDelete;
    EmergencyContact.find = origEmcFind;
    SosLog.create = origSosCreate;
    User.countDocuments = origUserCount;
    Caregiver.countDocuments = origCgCount;
    Booking.countDocuments = origBookingCount;
    Booking.find = origBookingFind;
    SosLog.countDocuments = origSosCount;
  }
});

test('Patient form validation rejects invalid age, gender, and bloodGroup', async () => {
  const app = createTestApp();
  const restoreUsers = withUserStubs({
    [USER_A_ID]: { _id: USER_A_ID, firstName: 'UserA', role: 'user', isActive: true, tokenVersion: 0 }
  });
  const userAToken = makeToken(USER_A_ID, 'user', 0);

  try {
    const badPatient = await inject(app, {
      method: 'POST',
      url: '/api/patients/me',
      headers: { Authorization: `Bearer ${userAToken}` },
      body: {
        name: 'Test Patient',
        age: 180,
        gender: 'Male',
        bloodGroup: 'INVALID',
        address: '123 Main Street',
        emergencyName: 'Relative',
        emergencyPhone: '+919876543210'
      }
    });
    assert.equal(badPatient.status, 400);
  } finally {
    restoreUsers();
  }
});

test('Public caregivers endpoint enforces verified=true and escapes regex city filter', async () => {
  const app = createTestApp();
  const origFind = Caregiver.find;
  let capturedQuery = null;

  Caregiver.find = (query) => {
    capturedQuery = query;
    return makeQuery([]);
  };

  try {
    const res = await inject(app, {
      method: 'GET',
      url: '/api/caregivers?specialty=Nursing&city=Mumbai(.*)&available=true'
    });
    assert.equal(res.status, 200);
    assert.equal(capturedQuery.verified, true);
    assert.equal(capturedQuery.specialty, 'Nursing');
    assert.equal(capturedQuery.available, true);
    assert.ok(capturedQuery.city instanceof RegExp);
    assert.equal(capturedQuery.city.source, 'Mumbai\\(\\.\\*\\)');

    const badSpec = await inject(app, {
      method: 'GET',
      url: '/api/caregivers?specialty=HackerRole'
    });
    assert.equal(badSpec.status, 400);
  } finally {
    Caregiver.find = origFind;
  }
});

test('Auth rate limiter enforces 429 on excessive attempts', async () => {
  const app = createTestApp({ apiMax: 100, authMax: 3, sosMax: 10, adminMax: 20 });
  const origFindOne = User.findOne;
  User.findOne = () => makeQuery(null);

  try {
    for (let i = 0; i < 3; i++) {
      const res = await inject(app, {
        method: 'POST',
        url: '/api/auth/login',
        body: { email: 'rate@example.com', password: 'WrongPassword!1' }
      });
      assert.equal(res.status, 401);
    }

    const throttled = await inject(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'rate@example.com', password: 'WrongPassword!1' }
    });
    assert.equal(throttled.status, 429);
  } finally {
    User.findOne = origFindOne;
  }
});

test('Frontend HTML/JS contains no inline scripts, inline handlers, or hardcoded secrets', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'app.js'), 'utf8');
  const vercelCfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8'));

  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/i);
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
  assert.doesNotMatch(appJs, /\son(click|submit|change|error|load)\s*=/i);
  assert.doesNotMatch(appJs, /admin123|Krithik2006|care24-super-secret|LOGGED_USER/);

  const globalHeaders = (vercelCfg.headers && vercelCfg.headers[0] && vercelCfg.headers[0].headers) || [];
  const headerNames = new Set(globalHeaders.map((h) => h.key));
  for (const required of [
    'Content-Security-Policy',
    'X-Frame-Options',
    'X-Content-Type-Options',
    'Referrer-Policy',
    'Permissions-Policy'
  ]) {
    assert.ok(headerNames.has(required), `Missing ${required} in vercel.json`);
  }
});
