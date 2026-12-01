const mongoose = require('mongoose');
require('dotenv').config();
const uri = process.env.MONGODB_URI || '';
console.log('MONGODB_URI:', uri.replace(/:\/\/([^:]+):([^@]+)@/, '://$1:***@'));
console.log('PORT:', process.env.PORT);
(async () => {
  const started = Date.now();
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    console.log('connected in', Date.now() - started, 'ms to', mongoose.connection.host, mongoose.connection.name);
    await mongoose.disconnect();
  } catch (e) {
    console.log('connect failed after', Date.now() - started, 'ms:', e.name, e.message);
  }
  process.exit(0);
})();
