const express = require('express');
const { register, login, logout, getMe, updateProfile, deleteAccount, getAllUsers, adminAddUser, adminUpdateUser, adminDeleteUser } = require('../controllers/authController');
const { authMiddleware, adminOnly, requireCsrf } = require('../middleware/auth');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', authMiddleware, requireCsrf, logout);
router.get('/me', authMiddleware, getMe);
router.put('/profile', authMiddleware, requireCsrf, updateProfile);
router.delete('/profile', authMiddleware, requireCsrf, deleteAccount);

// Admin User Management
router.get('/users', authMiddleware, adminOnly, getAllUsers);
router.post('/users', authMiddleware, adminOnly, requireCsrf, adminAddUser);
router.patch('/users/:id', authMiddleware, adminOnly, requireCsrf, adminUpdateUser);
router.delete('/users/:id', authMiddleware, adminOnly, requireCsrf, adminDeleteUser);

module.exports = router;