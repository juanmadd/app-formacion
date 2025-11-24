const express = require('express');
const router = express.Router();
const productosController = require('../Controller/productosController.js');

// Endpoint único que devuelve producto + tutor + reseñas + relacionados + sesiones + archivos
router.get('/:id', productosController.getProductoDetalle);

module.exports = router;