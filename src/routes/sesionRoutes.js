const express = require('express');
const router = express.Router();
const sesionController = require('../Controller/sesionController.js');

//Seleccionar todos las sesiones
router.get('/', sesionController.getAllSesion);

//Insertar una sesion
router.post('/', sesionController.createSesion);

//Seleccionar una sesión según Id
router.get('/:id', sesionController.getById);

//seleccionar todas las sesiones de una clase dado su array de sesiones
router.get('/search/clase/:arrayIds', sesionController.getSesionByIds);

//Seleccionar una sesión según nombre
router.get('/search/name/:value', sesionController.getSesionByName);

//Eliminar una sesión pasandole el Id, reestructura las partes de la sesión de la clase pasada y elimina la sesión de Id_Sesion
//id => id Sesion, claseId => id de la clase a la que pertenece el id sesion, claseSesiones => Array Id_Sesion de la clase
router.delete('/:id/:claseId/:claseSesiones', sesionController.deleteAndReorder);

//Modificar una sesión pasandole el Id y el Id_Sesion
router.put('/:id/:claseSesiones', sesionController.updateAndReorder);

module.exports = router;