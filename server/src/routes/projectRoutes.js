const express = require('express');
const {
  listProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
} = require('../controllers/projectController');
const { listEndpoints, createEndpoint } = require('../controllers/endpointController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  validateProjectId,
  validateCreateProject,
  validateUpdateProject,
} = require('../validators/projectValidator');
const {
  validateEndpointIdParam,
  validateCreateEndpoint,
} = require('../validators/endpointValidator');

const router = express.Router();

router.use(auth);

router.get('/', listProjects);
router.post('/', validate(validateCreateProject), createProject);
router.get('/:id', validate(validateProjectId), getProject);
router.put('/:id', validate(validateUpdateProject), updateProject);
router.delete('/:id', validate(validateProjectId), deleteProject);

router.get('/:projectId/endpoints', validate(validateEndpointIdParam('projectId')), listEndpoints);
router.post('/:projectId/endpoints', validate(validateCreateEndpoint), createEndpoint);

module.exports = router;
