// Shared access checks: who may see a project or a bug.
// Rule: only project members can see that project's bugs.
const mongoose = require('mongoose');
const Project = require('../models/Project');
const ApiError = require('./ApiError');

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(String(id || ''));
}

async function getUserProjectIds(userId) {
  const projects = await Project.find({ members: userId }).select('_id');
  return projects.map((project) => project._id);
}

function isMember(project, userId) {
  return (project.members || []).some((member) => String(member._id || member) === String(userId));
}

function isOwnerOrAdmin(project, user) {
  return String(project.owner._id || project.owner) === String(user._id) || user.role === 'admin';
}

// Load a project and make sure the user is a member of it.
async function getMemberProject(projectId, user) {
  if (!isValidId(projectId)) throw new ApiError(404, 'Project not found.');
  const project = await Project.findById(projectId);
  if (!project) throw new ApiError(404, 'Project not found.');
  if (!isMember(project, user._id)) {
    throw new ApiError(403, 'You are not a member of this project.');
  }
  return project;
}

module.exports = { isValidId, getUserProjectIds, isMember, isOwnerOrAdmin, getMemberProject };
