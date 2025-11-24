const express = require('express');
const router = express.Router();
const clasesController = require('../Controller/clasesController.js');

//Seleccionar todas las clases
router.get('/', clasesController.getAllClases);

//Insertar una clase
router.post('/', clasesController.createClase);

//Seleccionar una clase según Id
router.get('/:id', clasesController.getById);

//Seleccionar una clase según nombre
router.get('/search/name/:value', clasesController.getClaseByName);

//Seleccionar clases según el Tutor que lo ha creado
router.get('/search/tutor/:Id_Tutor', clasesController.getClaseByTutor);

//Seleccionar clases con temática similar
router.get('/search/tematica/:array_tematicas', clasesController.getClaseByTematica);

//Eliminar una clase pasandole el Id
router.delete('/:id', clasesController.delete);

//Modificar una clase pasandole el Id
router.put('/:id', clasesController.update);

//Insertar sesiones nuevas en Sesion y modificar el Id_Sesion de Clase
router.put('/sesion/:id/sesiones',clasesController.insertAndUpdate);

module.exports = router;