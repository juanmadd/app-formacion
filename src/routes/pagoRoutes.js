const express = require('express');
const router = express.Router();
const pagoController = require('../Controller/pagoController.js');


//Crear la sesión de stripe para crear un pago
router.post('/crear-checkout', pagoController.crearCheckout);

//Crear la sesión de stripe para crear una subscripción
router.post('/crear-subscripcion', pagoController.crearCheckoutSubscripcion);

//Finalizar la compra tras la confirmación de pago de Stripe
router.post('/finalizar/:session_id/:compraId', pagoController.finalizarCompra);

//Consultar estado compra
router.get('/status/:compraId', pagoController.getStatus);

//Crear reembolso
router.post('/refund', pagoController.crearReembolso);

module.exports = router;