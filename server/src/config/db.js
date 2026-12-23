const mongoose = require('mongoose');

async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is not set. Add it to server/.env before starting the server.');
  }

  await mongoose.connect(uri);
  return mongoose.connection;
}

module.exports = connectDB;
