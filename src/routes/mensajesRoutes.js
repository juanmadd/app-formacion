const express = require('express');
const router = express.Router();
const mensajesController = require('../Controller/mensajesController.js');
const multer = require('multer');
const upload = multer();

//Mensajes recibidos del usuario cuyo _id es id
router.get('/search/recibidos/:id', mensajesController.getRecibidos);

//Mensajes enviados por el usuario cuyo _id es id
router.get('/search/enviados/:id', mensajesController.getEnviados);

//Mensajes recibidos nuevos desde una fecha dada
router.get('/nuevos/:id', mensajesController.getNuevos);

//Descargar archivo adjunto 
router.get('/:id/archivo', mensajesController.downloadArchivo);

//Seleccionar todos los mensajes
router.get('/', mensajesController.getAllMensajes);

//Insertar un mensaje
router.post('/', upload.single('Archivo'), mensajesController.createMensaje);

//Seleccionar un mensaje según Id
router.get('/:id', mensajesController.getById);

//Eliminar un mensaje pasandole el Id
router.delete('/:id', mensajesController.delete);

module.exports = router;