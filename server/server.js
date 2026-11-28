require('dotenv').config();
const { connectDB } = require('./config/db');
const { seedDatabase } = require('./utils/seed');
const { createApp } = require('./app');

const PORT = parseInt(process.env.PORT || '5000', 10);

async function start() {
  try {
    await connectDB();
    await seedDatabase();
    const app = createApp();
    app.listen(PORT, () => {
      console.log(`Silk Route Trails Pakistan server running at http://localhost:${PORT}`);
      if (!process.env.ADMIN_EMAIL || (!process.env.ADMIN_PASSWORD && !process.env.ADMIN_PASSWORD_HASH)) {
        console.warn('WARNING: ADMIN_EMAIL and ADMIN_PASSWORD/ADMIN_PASSWORD_HASH are not fully configured. Admin login is disabled.');
      } else {
        console.log(`Admin login enabled for ${process.env.ADMIN_EMAIL}`);
      }
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

if (require.main === module) start();

module.exports = require('./app');
