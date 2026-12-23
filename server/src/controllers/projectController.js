const Project = require('../models/Project');
const Endpoint = require('../models/Endpoint');
const Consumer = require('../models/Consumer');
const Check = require('../models/Check');
const asyncHandler = require('../middleware/asyncHandler');
const createError = require('../utils/createError');

const listProjects = asyncHandler(async (req, res) => {
  const projects = await Project.find({ owner: req.userId }).sort({ updatedAt: -1 }).lean();

  const projectsWithCounts = await Promise.all(
    projects.map(async (project) => {
      const endpointCount = await Endpoint.countDocuments({
        project: project._id,
        owner: req.userId,
      });
      return { ...project, endpointCount };
    })
  );

  res.status(200).json({ projects: projectsWithCounts });
});

const createProject = asyncHandler(async (req, res) => {
  const project = await Project.create({
    owner: req.userId,
    name: req.body.name.trim(),
    description: req.body.description ? req.body.description.trim() : '',
  });

  res.status(201).json({ project: { ...project.toObject(), endpointCount: 0 } });
});

const getProject = asyncHandler(async (req, res) => {
  const project = await Project.findOne({ _id: req.params.id, owner: req.userId });
  if (!project) {
    throw createError(404, 'Project not found.');
  }

  res.status(200).json({ project });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await Project.findOne({ _id: req.params.id, owner: req.userId });
  if (!project) {
    throw createError(404, 'Project not found.');
  }

  if (req.body.name !== undefined) {
    project.name = req.body.name.trim();
  }
  if (req.body.description !== undefined) {
    project.description = req.body.description.trim();
  }

  await project.save();
  res.status(200).json({ project });
});

const deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findOne({ _id: req.params.id, owner: req.userId });
  if (!project) {
    throw createError(404, 'Project not found.');
  }

  const endpoints = await Endpoint.find({
    project: project._id,
    owner: req.userId,
  }).select('_id');
  const endpointIds = endpoints.map((ep) => ep._id);

  if (endpointIds.length > 0) {
    await Consumer.deleteMany({ endpoint: { $in: endpointIds }, owner: req.userId });
    await Check.deleteMany({ endpoint: { $in: endpointIds }, owner: req.userId });
    await Endpoint.deleteMany({ _id: { $in: endpointIds }, owner: req.userId });
  }

  await project.deleteOne();
  res.status(200).json({ message: 'Project deleted.' });
});

module.exports = {
  listProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
};
