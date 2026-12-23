const Endpoint = require('../models/Endpoint');
const Consumer = require('../models/Consumer');
const asyncHandler = require('../middleware/asyncHandler');
const createError = require('../utils/createError');

function normalizeUsedFields(usedFields) {
  if (!Array.isArray(usedFields)) return [];
  return [...new Set(usedFields.map((field) => field.trim()))];
}

const listConsumers = asyncHandler(async (req, res) => {
  const endpoint = await Endpoint.findOne({ _id: req.params.endpointId, owner: req.userId });
  if (!endpoint) {
    throw createError(404, 'Endpoint not found.');
  }

  const consumers = await Consumer.find({
    endpoint: endpoint._id,
    owner: req.userId,
  }).sort({ createdAt: -1 });

  res.status(200).json({ consumers });
});

const createConsumer = asyncHandler(async (req, res) => {
  const endpoint = await Endpoint.findOne({ _id: req.params.endpointId, owner: req.userId });
  if (!endpoint) {
    throw createError(404, 'Endpoint not found.');
  }

  const consumer = await Consumer.create({
    owner: req.userId,
    endpoint: endpoint._id,
    name: req.body.name.trim(),
    type: req.body.type,
    usedFields: normalizeUsedFields(req.body.usedFields),
  });

  res.status(201).json({ consumer });
});

const updateConsumer = asyncHandler(async (req, res) => {
  const consumer = await Consumer.findOne({ _id: req.params.id, owner: req.userId });
  if (!consumer) {
    throw createError(404, 'Consumer not found.');
  }

  if (req.body.name !== undefined) {
    consumer.name = req.body.name.trim();
  }
  if (req.body.type !== undefined) {
    consumer.type = req.body.type;
  }
  if (req.body.usedFields !== undefined) {
    consumer.usedFields = normalizeUsedFields(req.body.usedFields);
  }

  await consumer.save();
  res.status(200).json({ consumer });
});

const deleteConsumer = asyncHandler(async (req, res) => {
  const consumer = await Consumer.findOne({ _id: req.params.id, owner: req.userId });
  if (!consumer) {
    throw createError(404, 'Consumer not found.');
  }

  await consumer.deleteOne();
  res.status(200).json({ message: 'Consumer deleted.' });
});

module.exports = {
  listConsumers,
  createConsumer,
  updateConsumer,
  deleteConsumer,
};
