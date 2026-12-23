const Endpoint = require('../models/Endpoint');
const Consumer = require('../models/Consumer');
const Check = require('../models/Check');
const asyncHandler = require('../middleware/asyncHandler');
const createError = require('../utils/createError');
const compareJson = require('../utils/compareJson');
const { findAffectedConsumers } = require('../utils/findAffectedConsumers');

const listChecks = asyncHandler(async (req, res) => {
  const endpoint = await Endpoint.findOne({ _id: req.params.endpointId, owner: req.userId });
  if (!endpoint) {
    throw createError(404, 'Endpoint not found.');
  }

  const checks = await Check.find({
    endpoint: endpoint._id,
    owner: req.userId,
  }).sort({ createdAt: -1 });

  res.status(200).json({ checks });
});

const runCheck = asyncHandler(async (req, res) => {
  const endpoint = await Endpoint.findOne({ _id: req.params.endpointId, owner: req.userId });
  if (!endpoint) {
    throw createError(404, 'Endpoint not found.');
  }

  if (!endpoint.hasBaseline) {
    throw createError(400, 'Save a baseline JSON response before running a check.');
  }

  const consumers = await Consumer.find({
    endpoint: endpoint._id,
    owner: req.userId,
  }).lean();

  const rawChanges = compareJson(endpoint.baselineResponse, req.body.newResponse);
  const changes = findAffectedConsumers(rawChanges, consumers);
  const breakingCount = changes.filter((c) => c.breaking).length;
  const safeCount = changes.length - breakingCount;
  const status = breakingCount > 0 ? 'breaking' : 'safe';

  const check = await Check.create({
    owner: req.userId,
    endpoint: endpoint._id,
    newResponse: req.body.newResponse,
    changes,
    breakingCount,
    safeCount,
    status,
    isApproved: false,
  });

  res.status(201).json({ check });
});

const getCheck = asyncHandler(async (req, res) => {
  const check = await Check.findOne({ _id: req.params.id, owner: req.userId });
  if (!check) {
    throw createError(404, 'Check not found.');
  }

  res.status(200).json({ check });
});

const approveCheck = asyncHandler(async (req, res) => {
  const check = await Check.findOne({ _id: req.params.id, owner: req.userId });
  if (!check) {
    throw createError(404, 'Check not found.');
  }

  const endpoint = await Endpoint.findOne({ _id: check.endpoint, owner: req.userId });
  if (!endpoint) {
    throw createError(404, 'Endpoint not found.');
  }

  endpoint.hasBaseline = true;
  endpoint.baselineResponse = check.newResponse;
  endpoint.baselineUpdatedAt = new Date();
  endpoint.markModified('baselineResponse');
  await endpoint.save();

  check.isApproved = true;
  await check.save();

  res.status(200).json({ check, endpoint });
});

module.exports = { listChecks, runCheck, getCheck, approveCheck };
