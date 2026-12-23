const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const authRoutes = require('./routes/authRoutes');
const projectRoutes = require('./routes/projectRoutes');
const endpointRoutes = require('./routes/endpointRoutes');
const consumerRoutes = require('./routes/consumerRoutes');
const checkRoutes = require('./routes/checkRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
  })
);
app.use(express.json({ limit: process.env.MAX_PAYLOAD_SIZE || '1mb' }));

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/endpoints', endpointRoutes);
app.use('/api/consumers', consumerRoutes);
app.use('/api/checks', checkRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
