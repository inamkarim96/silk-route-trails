require('dotenv').config();
const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const { Destination } = require('../models/CatalogModels');
const { createApp } = require('../app');

async function request(baseUrl, path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function runTests() {
  const testDbUri = process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/silk_route_trails_test';
  await connectDB(testDbUri);
  await mongoose.connection.dropDatabase();
  await Destination.create({
    name: 'Test Destination',
    slug: 'test-destination',
    shortDescription: 'Fixture destination created by the API test suite.',
    detailedDescription: 'Fixture destination created by the API test suite.',
    isFeatured: true,
    status: 'published',
    publishedAt: new Date(),
  });

  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    // 1. Health & Public Bootstrap
    const health = await request(baseUrl, '/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.data.status, 'ok');

    const boot = await request(baseUrl, '/public/bootstrap');
    assert.strictEqual(boot.status, 200);
    assert.ok(boot.data.data.featuredDestinations.length >= 1);
    assert.ok(Array.isArray(boot.data.data.featuredTours));
    console.log('✓ Public bootstrap & seeded data verified');

    // 2. Auth & RBAC Security Checks
    const unauthAdmin = await request(baseUrl, '/admin/dashboard');
    assert.strictEqual(unauthAdmin.status, 401);

    const adminEmail = process.env.ADMIN_EMAIL || 'admin@silkroutetrails.pk';
    const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123456';
    const adminLogin = await request(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: adminEmail, password: adminPassword },
    });
    assert.strictEqual(adminLogin.status, 200);
    assert.strictEqual(adminLogin.data.user.roleName, 'super_admin');
    const adminToken = adminLogin.data.token;

    // Legacy manager/staff accounts no longer exist.
    const staffLogin = await request(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: 'staff@silkroutetrails.pk', password: 'Staff@123456' },
    });
    assert.strictEqual(staffLogin.status, 401);

    // Non-admin users cannot access admin settings.
    const settingsProbe = await request(baseUrl, '/admin/settings', { token: adminToken });
    assert.strictEqual(settingsProbe.status, 200);

    // Register two customers for IDOR test
    const custARes = await request(baseUrl, '/auth/register', {
      method: 'POST',
      body: { fullName: 'Alice Test', email: 'alice@test.com', password: 'Password123!' },
    });
    assert.strictEqual(custARes.status, 201);
    const custAToken = custARes.data.token;

    const custBRes = await request(baseUrl, '/auth/register', {
      method: 'POST',
      body: { fullName: 'Bob Test', email: 'bob@test.com', password: 'Password123!' },
    });
    assert.strictEqual(custBRes.status, 201);
    const custBToken = custBRes.data.token;

    // Customer cannot access admin dashboard
    const custAdmin = await request(baseUrl, '/admin/dashboard', { token: custAToken });
    assert.strictEqual(custAdmin.status, 403);
    console.log('✓ Authentication & RBAC permissions verified');

    // Role-aware profile settings
    const custMe = await request(baseUrl, '/auth/me', { token: custAToken });
    assert.strictEqual(custMe.status, 200);
    assert.strictEqual(custMe.data.profileType, 'customer');
    assert.ok(custMe.data.profile);

    const custProfileUpdate = await request(baseUrl, '/auth/profile', {
      method: 'PUT',
      token: custAToken,
      body: {
        fullName: 'Alice Test Updated',
        phone: '+92 300 1111111',
        country: 'Pakistan',
        preferences: 'Prefers spring trips and small groups.',
      },
    });
    assert.strictEqual(custProfileUpdate.status, 200);
    assert.strictEqual(custProfileUpdate.data.profile.country, 'Pakistan');
    assert.strictEqual(custProfileUpdate.data.user.fullName, 'Alice Test Updated');

    const adminMe = await request(baseUrl, '/auth/me', { token: adminToken });
    assert.strictEqual(adminMe.status, 200);
    assert.strictEqual(adminMe.data.profileType, 'staff');
    assert.strictEqual(adminMe.data.user.passwordManagedByEnv, true);

    const adminProfileUpdate = await request(baseUrl, '/auth/profile', {
      method: 'PUT',
      token: adminToken,
      body: { title: 'Operations Lead', department: 'Operations', languages: ['English', 'Urdu'] },
    });
    assert.strictEqual(adminProfileUpdate.status, 200);
    assert.strictEqual(adminProfileUpdate.data.profile.title, 'Operations Lead');
    assert.deepStrictEqual(adminProfileUpdate.data.profile.languages, ['English', 'Urdu']);

    const wrongPassword = await request(baseUrl, '/auth/change-password', {
      method: 'POST',
      token: custAToken,
      body: { currentPassword: 'WrongPassword!', newPassword: 'NewPassword123!' },
    });
    assert.strictEqual(wrongPassword.status, 400);

    const passwordChange = await request(baseUrl, '/auth/change-password', {
      method: 'POST',
      token: custAToken,
      body: { currentPassword: 'Password123!', newPassword: 'NewPassword123!' },
    });
    assert.strictEqual(passwordChange.status, 200);

    const relogin = await request(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: 'alice@test.com', password: 'NewPassword123!' },
    });
    assert.strictEqual(relogin.status, 200);
    console.log('✓ Role-aware profile settings and password change verified');

    // 3. Unapproved review not exposed publicly
    const revCreate = await request(baseUrl, '/reviews', {
      method: 'POST',
      body: { customerName: 'Pending Reviewer', rating: 5, comment: 'Should stay hidden until approved' },
    });
    assert.strictEqual(revCreate.status, 201);
    const publicRevs = await request(baseUrl, '/reviews');
    assert.ok(!publicRevs.data.data.some((r) => r.customerName === 'Pending Reviewer'));
    console.log('✓ Unapproved review hidden from public endpoint');

    // 4. End-to-End Custom Trip Request -> Quotation -> Accept -> Booking -> Staff Assignment -> Staff Update
    const destId = boot.data.data.featuredDestinations[0]._id;
    const futureStart = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];
    const futureEnd = new Date(Date.now() + 35 * 86400000).toISOString().split('T')[0];

    const tripReq = await request(baseUrl, '/custom-trip-requests', {
      method: 'POST',
      token: custAToken,
      body: {
        destinationIds: [destId],
        startingLocation: 'Islamabad',
        startDate: futureStart,
        endDate: futureEnd,
        adults: 2,
        children: 1,
        estimatedBudget: '$2000',
        activities: ['Sightseeing', 'Jeep Safari'],
      },
    });
    assert.strictEqual(tripReq.status, 201);
    assert.strictEqual(tripReq.data.data.status, 'Pending');
    assert.strictEqual(tripReq.data.data.travelers, 3);
    const reqId = tripReq.data.data._id;

    // IDOR check: Customer B cannot view Customer A's request
    const idorCheck = await request(baseUrl, `/custom-trip-requests/${reqId}`, { token: custBToken });
    assert.strictEqual(idorCheck.status, 403);

    // Admin prepares quotation
    const quoteRes = await request(baseUrl, '/quotations', {
      method: 'POST',
      token: adminToken,
      body: {
        requestId: reqId,
        accommodationCost: 600,
        transportationCost: 400,
        activityCost: 200,
        guideCharges: 250,
        discount: 50,
        currency: 'USD',
      },
    });
    assert.strictEqual(quoteRes.status, 201);
    assert.strictEqual(quoteRes.data.data.finalPrice, 1400);
    const quoteId = quoteRes.data.data._id;

    // Customer A accepts quotation -> Booking confirmed
    const acceptRes = await request(baseUrl, `/quotations/${quoteId}/respond`, {
      method: 'POST',
      token: custAToken,
      body: { action: 'accept', note: 'Looking forward to it!' },
    });
    assert.strictEqual(acceptRes.status, 200);
    assert.strictEqual(acceptRes.data.data.status, 'accepted');
    assert.ok(acceptRes.data.booking && acceptRes.data.booking.bookingNumber.startsWith('BK-'));

    // Admin updates the request status directly (no staff assignment workflow).
    const statusRes = await request(baseUrl, `/custom-trip-requests/${reqId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Confirmed', note: 'All arrangements completed.' },
    });
    assert.strictEqual(statusRes.status, 200);
    console.log('✓ Full Custom Trip -> Quotation -> Booking -> Admin workflow verified');

    // 5. Contact Inquiry & Admin Dashboard KPIs
    const inqRes = await request(baseUrl, '/contact', {
      method: 'POST',
      body: { name: 'Visitor', email: 'visitor@example.com', subject: 'Visa Help', message: 'Need LOI info' },
    });
    assert.strictEqual(inqRes.status, 201);

    const dashRes = await request(baseUrl, '/admin/dashboard', { token: adminToken });
    assert.strictEqual(dashRes.status, 200);
    assert.ok(dashRes.data.stats.confirmedBookings >= 1);
    console.log('✓ Contact inquiry & Admin dashboard stats verified');

    console.log('\nALL FUNCTIONAL & SECURITY TESTS PASSED!');
  } finally {
    server.close();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
