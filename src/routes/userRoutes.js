const express = require('express');
const router = express.Router();
const userController = require('../Controller/userController.js');

//Seleccionar todos los usuarios
router.get('/', userController.getAllUsers);

//Insertar un usuario
router.post('/', userController.createUser);

//Reestablecer Contraseña (enviar correo al usuario)
router.post('/enviarReestablecimiento', userController.enviarReestablecimiento);

//Reestablecer Contraseña 
router.post('/reestablecerContrasenna', userController.reestablecerContrasenna);

//Seleccionar un usuario según Id
router.get('/:id', userController.getById);

//Seleccionar un usuario según email o user
router.get('/search/:value', userController.getUserByEmailorUsername);

//Comprobar contraseña
router.post('/contrasenna', userController.comprobarContrasenna);

//Seleccionar un usuario según nombre, apellidos, email o nombre de usuario
router.get('/search/name/:value', userController.getUserByNameorLastname);

//Seleccionar usuarios por temáticas
router.get('/search/tematicas/:array_tematicas', userController.getUserByTematicas);

//Consultar detalles de un tutor
router.get('/tutor/:id', userController.getDetalleTutor);

//Eliminar un usuario pasandole el Id
router.delete('/:id', userController.delete);

//Modificar un usuario pasandole el Id
router.put('/:id', userController.update);

module.exports = router;