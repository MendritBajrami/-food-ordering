const express = require('express');
const { authMiddleware, optionalAuth, adminOnly, requireCsrf } = require('../middleware/auth');
const { createOrder, getAllOrders, getUserOrders, getOrderById, updateOrderStatus, getTodayStats } = require('../controllers/orderController');

const router = express.Router();

// optionalAuth identifies cookie sessions; requireCsrf blocks cross-site order placement.
router.post('/', optionalAuth, requireCsrf, createOrder);
router.get('/', authMiddleware, adminOnly, getAllOrders);
router.get('/my', authMiddleware, getUserOrders);
router.get('/stats', authMiddleware, adminOnly, getTodayStats);
router.get('/:id', authMiddleware, getOrderById);
router.patch('/:id', authMiddleware, adminOnly, requireCsrf, updateOrderStatus);

module.exports = router;