const express = require('express');
const router = express.Router();
const cursosController = require('../Controller/cursosController.js');

//Seleccionar todos los cursos
router.get('/', cursosController.getAllCursos);

//Insertar un curso
router.post('/', cursosController.createCurso);

//Seleccionar un curso según Id
router.get('/:id', cursosController.getById);

//Seleccionar un curso según nombre
router.get('/search/name/:value', cursosController.getCursoByName);

//Seleccionar cursos según el Tutor que lo ha creado
router.get('/search/tutor/:Id_Tutor', cursosController.getCursoByTutor);

//Seleccionar cursos con temática similar
router.get('/search/tematica/:array_tematicas', cursosController.getCursosByTematica);

router.get('/descargar/:cursoId', cursosController.descargarCurso);

//Eliminar un curso pasandole el Id
router.delete('/:id', cursosController.delete);

//Modificar un curso pasandole el Id
router.put('/:id', cursosController.update);

module.exports = router;