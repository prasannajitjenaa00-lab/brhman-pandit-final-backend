// Usage: node scripts/createTestUser.js [email] [password] [name]
// Creates (or resets the password of) a regular USER account for local testing.
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const User = require('../models/User');

const email = (process.argv[2] || `testuser+${crypto.randomBytes(4).toString('hex')}@example.com`).toLowerCase();
const password = process.argv[3] || crypto.randomBytes(9).toString('base64url');
const name = process.argv[4] || 'Test User';

(async () => {
  await connectDB();

  const hash = await bcrypt.hash(password, 12);
  const existing = await User.findOne({ email });
  if (existing) {
    existing.password = hash;
    await existing.save();
    console.log('Existing user password reset');
  } else {
    await User.create({ name, email, password: hash, role: 'USER', emailVerified: true });
    console.log('Test user created');
  }

  console.log(`email: ${email}`);
  console.log(`password: ${password}`);
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
