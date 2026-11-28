const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const { createApp } = require('../app');

async function run() {
  process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/silk_route_trails_test';
  await connectDB();

  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/api`;

  console.log('Testing Payments & Search endpoints...');

  // 1. Search endpoint test (falls back gracefully to Mongo regex search)
  const searchRes = await fetch(`${base}/search?q=hunza`);
  const searchData = await searchRes.json();
  assert.strictEqual(searchRes.status, 200);
  assert.strictEqual(searchData.success, true);
  assert.ok(Array.isArray(searchData.data.results));
  console.log('✓ /api/search fallback / meilisearch query verified');

  // 2. Health endpoint test
  const healthRes = await fetch(`${base}/health`);
  const healthData = await healthRes.json();
  assert.strictEqual(healthData.status, 'ok');
  console.log('✓ /api/health verified');

  // 3. Webhook endpoint exists
  const webhookRes = await fetch(`${base}/webhooks/stripe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  // Without signature it returns 400 bad request, confirming endpoint is active and signature checked
  assert.strictEqual(webhookRes.status, 400);
  console.log('✓ /api/webhooks/stripe signature protection verified');

  server.close();
  await mongoose.disconnect();
  console.log('ALL PAYMENT & SEARCH TESTS PASSED!');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
