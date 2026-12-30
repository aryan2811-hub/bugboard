const express = require('express');
const {
  listBugs, createBug, getBug, updateBug, changeStatus, addComment,
} = require('../controllers/bugController');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();
router.use(requireAuth);

router.get('/', asyncHandler(listBugs));
router.post('/', asyncHandler(createBug));
router.get('/:id', asyncHandler(getBug));
router.put('/:id', asyncHandler(updateBug));
router.patch('/:id/status', asyncHandler(changeStatus));
router.post('/:id/comments', asyncHandler(addComment));

module.exports = router;
