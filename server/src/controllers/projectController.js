const Project = require('../models/Project');
const Bug = require('../models/Bug');
const Comment = require('../models/Comment');
const ActivityLog = require('../models/ActivityLog');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { serializeProject } = require('../utils/serializers');
const { requireFields, validateEmail } = require('../utils/validators');
const { getMemberProject, isOwnerOrAdmin, isMember } = require('../utils/access');
const { logActivity } = require('../utils/activity');

// Count total bugs and still-open bugs (open or in progress) per project.
async function bugCountsFor(projectIds) {
  const bugs = await Bug.find({ project: { $in: projectIds } }).select('project status');
  const counts = {};
  for (const id of projectIds) counts[String(id)] = { total: 0, open: 0 };
  for (const bug of bugs) {
    const entry = counts[String(bug.project)];
    if (!entry) continue;
    entry.total += 1;
    if (bug.status === 'open' || bug.status === 'in_progress') entry.open += 1;
  }
  return counts;
}

async function populateProject(project) {
  return Project.findById(project._id).populate('owner').populate('members');
}

async function listProjects(req, res) {
  const projects = await Project.find({ members: req.user._id })
    .populate('owner')
    .populate('members')
    .sort({ createdAt: -1 });
  const counts = await bugCountsFor(projects.map((p) => p._id));
  res.json({ projects: projects.map((p) => serializeProject(p, counts[String(p._id)])) });
}

async function createProject(req, res) {
  const { name, description, repositoryUrl } = req.body || {};
  requireFields(req.body, ['name']);

  // The creator becomes owner and the first member.
  const project = await Project.create({
    name: String(name).trim(),
    description: description || '',
    repositoryUrl: repositoryUrl || '',
    owner: req.user._id,
    members: [req.user._id],
  });
  await logActivity({
    project: project._id,
    actor: req.user._id,
    action: 'project_created',
    message: `${req.user.name} created project "${project.name}"`,
  });

  const populated = await populateProject(project);
  res.status(201).json({ project: serializeProject(populated, { total: 0, open: 0 }) });
}

async function getProject(req, res) {
  const project = await getMemberProject(req.params.id, req.user);
  const populated = await populateProject(project);
  const counts = await bugCountsFor([project._id]);
  res.json({ project: serializeProject(populated, counts[String(project._id)]) });
}

async function updateProject(req, res) {
  const project = await getMemberProject(req.params.id, req.user);
  if (!isOwnerOrAdmin(project, req.user)) {
    throw new ApiError(403, 'Only the project owner or an admin can edit this project.');
  }
  const { name, description, repositoryUrl } = req.body || {};
  if (name !== undefined) {
    if (!String(name).trim()) throw new ApiError(400, 'Project name cannot be empty.');
    project.name = String(name).trim();
  }
  if (description !== undefined) project.description = description;
  if (repositoryUrl !== undefined) project.repositoryUrl = repositoryUrl;
  await project.save();

  const populated = await populateProject(project);
  const counts = await bugCountsFor([project._id]);
  res.json({ project: serializeProject(populated, counts[String(project._id)]) });
}

async function deleteProject(req, res) {
  const project = await getMemberProject(req.params.id, req.user);
  if (!isOwnerOrAdmin(project, req.user)) {
    throw new ApiError(403, 'Only the project owner or an admin can delete this project.');
  }
  // Delete children first so no orphan bugs/comments/activity remain.
  const bugs = await Bug.find({ project: project._id }).select('_id');
  await Comment.deleteMany({ bug: { $in: bugs.map((b) => b._id) } });
  await ActivityLog.deleteMany({ project: project._id });
  await Bug.deleteMany({ project: project._id });
  await Project.findByIdAndDelete(project._id);
  res.json({ message: 'Project deleted.' });
}

async function addMember(req, res) {
  const project = await getMemberProject(req.params.id, req.user);
  if (!isOwnerOrAdmin(project, req.user)) {
    throw new ApiError(403, 'Only the project owner or an admin can add members.');
  }
  const { email } = req.body || {};
  requireFields(req.body, ['email']);
  validateEmail(email);

  const member = await User.findOne({ email: String(email).toLowerCase().trim() });
  if (!member) throw new ApiError(404, 'No BugBoard user found with that email. Ask them to register first.');
  if (isMember(project, member._id)) throw new ApiError(409, 'That user is already a member of this project.');

  project.members.push(member._id);
  await project.save();
  await logActivity({
    project: project._id,
    actor: req.user._id,
    action: 'member_added',
    message: `${req.user.name} added ${member.name} to "${project.name}"`,
  });

  const populated = await populateProject(project);
  const counts = await bugCountsFor([project._id]);
  res.json({ project: serializeProject(populated, counts[String(project._id)]) });
}

async function removeMember(req, res) {
  const project = await getMemberProject(req.params.id, req.user);
  if (!isOwnerOrAdmin(project, req.user)) {
    throw new ApiError(403, 'Only the project owner or an admin can remove members.');
  }
  if (String(project.owner) === String(req.params.userId)) {
    throw new ApiError(400, 'The project owner cannot be removed.');
  }
  project.members = project.members.filter((m) => String(m) !== String(req.params.userId));
  await project.save();

  const populated = await populateProject(project);
  const counts = await bugCountsFor([project._id]);
  res.json({ project: serializeProject(populated, counts[String(project._id)]) });
}

module.exports = {
  listProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
  addMember,
  removeMember,
};
