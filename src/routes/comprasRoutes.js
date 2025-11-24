const express = require('express');
const router = express.Router();
const comprasController = require('../Controller/comprasController.js');

//Seleccionar todas las compras
router.get('/', comprasController.getAllcompras);

//Insertar una nueva compra
router.post('/', comprasController.createcompras);

//Seleccionar una compra según Id
router.get('/:id', comprasController.getById);

//Comprobar si un usuario ha realizado una compra de un contenido
router.get('/search/compra/:idUsuario/:idContenido', comprasController.comprobarCompra);

//Seleccionar compras según un Id de usuario (clientes)
router.get('/search/usuario/:value', comprasController.getcomprasByUser);

//Seleccionar compras según el contenido
router.get('/search/contenido/:value', comprasController.getcomprasByContenido);

//Seleccionar compras según el código de compra
router.get('/search/codigo/:value', comprasController.getcomprasByCodigo);

//Seleccionar compras según el tutor que ha vendido el contenido
router.get('/search/tutor/:value', comprasController.getcomprasByTutor);

//Seleccionar compras para admin
router.get('/search/allCompras', comprasController.getComprasAdmin);

//Eliminar un Id_Contenido de una compra
router.delete('/contenido/:idCompra/:idContenido', comprasController.eliminarContenidoCompra);

//Eliminar una compra pasandole el Id
router.delete('/:id', comprasController.delete);

//Modificar una compra pasandole el Id ?
router.patch('/:id', comprasController.update);

module.exports = router;