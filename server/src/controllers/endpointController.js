const Project = require('../models/Project');
const Endpoint = require('../models/Endpoint');
const Consumer = require('../models/Consumer');
const Check = require('../models/Check');
const asyncHandler = require('../middleware/asyncHandler');
const createError = require('../utils/createError');

const listEndpoints = asyncHandler(async (req, res) => {
  const project = await Project.findOne({ _id: req.params.projectId, owner: req.userId });
  if (!project) {
    throw createError(404, 'Project not found.');
  }

  const endpoints = await Endpoint.find({
    project: project._id,
    owner: req.userId,
  })
    .sort({ createdAt: -1 })
    .lean();

  const endpointsWithMeta = await Promise.all(
    endpoints.map(async (endpoint) => {
      const [consumerCount, latestCheck] = await Promise.all([
        Consumer.countDocuments({ endpoint: endpoint._id, owner: req.userId }),
        Check.findOne({ endpoint: endpoint._id, owner: req.userId })
          .sort({ createdAt: -1 })
          .select('status breakingCount safeCount isApproved createdAt')
          .lean(),
      ]);
      return { ...endpoint, consumerCount, latestCheck };
    })
  );

  res.status(200).json({ endpoints: endpointsWithMeta });
});

const createEndpoint = asyncHandler(async (req, res) => {
  const project = await Project.findOne({ _id: req.params.projectId, owner: req.userId });
  if (!project) {
    throw createError(404, 'Project not found.');
  }

  const hasBaseline = Object.hasOwn(req.body, 'baselineResponse');
  const endpoint = await Endpoint.create({
    owner: req.userId,
    project: project._id,
    method: req.body.method.toUpperCase(),
    path: req.body.path.trim(),
    description: req.body.description ? req.body.description.trim() : '',
    hasBaseline,
    baselineResponse: hasBaseline ? req.body.baselineResponse : null,
    baselineVersion: hasBaseline ? 1 : 0,
    baselineUpdatedAt: hasBaseline ? new Date() : null,
  });

  res.status(201).json({ endpoint });
});

const getEndpoint = asyncHandler(async (req, res) => {
  const endpoint = await Endpoint.findOne({ _id: req.params.id, owner: req.userId });
  if (!endpoint) {
    throw createError(404, 'Endpoint not found.');
  }

  res.status(200).json({ endpoint });
});

const updateEndpoint = asyncHandler(async (req, res) => {
  const endpoint = await Endpoint.findOne({ _id: req.params.id, owner: req.userId });
  if (!endpoint) {
    throw createError(404, 'Endpoint not found.');
  }

  if (req.body.method !== undefined) {
    endpoint.method = req.body.method.toUpperCase();
  }
  if (req.body.path !== undefined) {
    endpoint.path = req.body.path.trim();
  }
  if (req.body.description !== undefined) {
    endpoint.description = req.body.description.trim();
  }
  if (Object.hasOwn(req.body, 'baselineResponse')) {
    endpoint.hasBaseline = true;
    endpoint.baselineResponse = req.body.baselineResponse;
    endpoint.baselineVersion = (endpoint.baselineVersion || 0) + 1;
    endpoint.baselineUpdatedAt = new Date();
    // Needed so Mongoose persists replacements inside a Mixed field
    endpoint.markModified('baselineResponse');
  }

  await endpoint.save();
  res.status(200).json({ endpoint });
});

const deleteEndpoint = asyncHandler(async (req, res) => {
  const endpoint = await Endpoint.findOne({ _id: req.params.id, owner: req.userId });
  if (!endpoint) {
    throw createError(404, 'Endpoint not found.');
  }

  await Consumer.deleteMany({ endpoint: endpoint._id, owner: req.userId });
  await Check.deleteMany({ endpoint: endpoint._id, owner: req.userId });
  await endpoint.deleteOne();

  res.status(200).json({ message: 'Endpoint deleted.' });
});

module.exports = {
  listEndpoints,
  createEndpoint,
  getEndpoint,
  updateEndpoint,
  deleteEndpoint,
};
