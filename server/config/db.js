const mongoose = require('mongoose');

async function connectDB(uri) {
  const mongoUri = uri || process.env.MONGODB_URI || (process.env.VERCEL ? '' : 'mongodb://127.0.0.1:27017/silk_route_trails');
  if (!mongoUri) {
    const err = new Error(
      'MONGODB_URI is not configured. Add a MongoDB Atlas connection string in Vercel Project Settings → Environment Variables.'
    );
    err.code = 'MONGODB_URI_MISSING';
    throw err;
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 5000,
  });
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
  return mongoose.connection;
}

module.exports = { connectDB };
