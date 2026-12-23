require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

async function start() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not set. Add it to server/.env before starting the server.');
  }

  await connectDB(process.env.MONGODB_URI);
  console.log('Connected to MongoDB.');

  app.listen(PORT, () => {
    console.log(`APIGuard server listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
