const express = require('express');
const router = express.Router();
const resennasController = require('../Controller/resennasController.js');

//Seleccionar todas las reseñas
router.get('/', resennasController.getAllResennas);

//Insertar una reseña
router.post('/', resennasController.createResenna);

//Seleccionar una reseña según Id
router.get('/:id', resennasController.getResennaById);

//Seleccionar una reseña según el contenido
router.get('/search/contenido/:idContenido', resennasController.getResennasByIdContenido);

//Seleccionar reseña según el usuario y un vector de Clases o Cursos, para comprobar si existe la reseña o no
router.get('/search/users/:idUsuario/:idContenido', resennasController.getResennaByIdUserIdContenido);

//Obtener reseñas para el administrador
router.get('/search/allResennas', resennasController.getResennasAdmin);

//Eliminar una reseña pasandole el Id
router.delete('/:id', resennasController.delete);

//Modificar una reseña pasandole el Id
router.put('/:id', resennasController.update);

module.exports = router;