const express = require('express');
const { getAllProducts, getProductById, createProduct, updateProduct, deleteProduct } = require('../controllers/productController');
const { authMiddleware, adminOnly, requireCsrf } = require('../middleware/auth');

const router = express.Router();

router.get('/', getAllProducts);
router.get('/:id', getProductById);
router.post('/', authMiddleware, adminOnly, requireCsrf, createProduct);
router.put('/:id', authMiddleware, adminOnly, requireCsrf, updateProduct);
router.delete('/:id', authMiddleware, adminOnly, requireCsrf, deleteProduct);

module.exports = router;