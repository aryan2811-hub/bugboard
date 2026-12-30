const express = require('express');
const {
  listProjects, createProject, getProject, updateProject,
  deleteProject, addMember, removeMember,
} = require('../controllers/projectController');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();
router.use(requireAuth); // every project route needs a logged-in user

router.get('/', asyncHandler(listProjects));
router.post('/', asyncHandler(createProject));
router.get('/:id', asyncHandler(getProject));
router.put('/:id', asyncHandler(updateProject));
router.delete('/:id', asyncHandler(deleteProject));
router.post('/:id/members', asyncHandler(addMember));
router.delete('/:id/members/:userId', asyncHandler(removeMember));

module.exports = router;
