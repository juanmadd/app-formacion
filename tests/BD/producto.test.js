// Test/BD/producto.test.js
const request = require('supertest');
const { ObjectId, Binary, Double, Int32 } = require('mongodb');
const { init, close } = require('./setup');
const productModel = require('../../src/Model/productosModel');
const JSZip = require('jszip');

let app, db;

beforeAll(async () => {
  ({ app, db } = await init());
});

afterAll(async () => {
  await close();
});

beforeEach(async () => {
  // Limpiamos todas las colecciones que usa getProductoDetalle
  await db.collection('Usuario').deleteMany({});
  await db.collection('Curso').deleteMany({});
  await db.collection('Clase').deleteMany({});
  await db.collection('Resenna').deleteMany({});
  await db.collection('Sesion').deleteMany({});
  jest.clearAllMocks();
});

describe('GET /api/productos/:id → getProductoDetalle', () => {
  it('404 → producto no existe', async () => {
    const res = await request(app)
      .get(`/api/productos/${new ObjectId()}`)
      .expect(404);
    expect(res.body).toEqual({ error: 'Producto no encontrado' });
  });

  it('200 → devuelve detalle completo de un curso', async () => {
    // Insertar un usuario
    const tutor = { Nombre: 'T', Usuario: 'tutor1', Tipo: 'Tutor' };
    const { insertedId: tutorId } = await db.collection('Usuario').insertOne(tutor);

    // Insertar un curso con archivos ZIP
    const zipObj = new JSZip();
    zipObj.file('foo.txt', 'hola');
    const zipBuffer = await zipObj.generateAsync({ type: 'nodebuffer' });
    const curso = {
      Nombre: 'Mi Curso',
      Id_Tutor: tutorId,
      Tematica: ['JavaScript', 'Programación'],
      Descripcion: 'Desc',
      Precio: new Double(9.99),
      Duracion: new Int32(120),
      ImagenPortada: null,
      FechaSubida: new Date(),
      Archivos: zipBuffer
    };
    const { insertedId: cursoId } = await db.collection('Curso').insertOne(curso);

    // Insertar reseñas sobre ese curso
    const insertRes = await db.collection('Resenna').insertOne({
      Id_Usuario: tutorId,
      Valoracion: new Double(4.5),
      Fecha: new Date(),
      Titulo: 'Genial',
      Descripcion: 'Muy bueno',
      Id_Contenido: cursoId
    });

    // Llamar al endpoint
    const res = await request(app)
      .get(`/api/productos/${cursoId}`)
      .expect(200);

    // Comprobar la estructura mínima:
    expect(Object.keys(res.body)).toEqual(
      expect.arrayContaining([
        'producto', 'resennas', 'tutor', 'rating', 'productosRelacionados'
      ])
    );

    expect(Object.keys(res.body.producto)).toEqual(
      expect.arrayContaining([
        '_id', 'tipo', 'Nombre', 'Descripcion', 'Duracion',
        'FechaSubida', 'Id_Tutor', 'ImagenPortada',
        'Precio', 'Tematica', 'Archivos'
      ])
    );
  });

  it('200 → devuelve detalle completo de una clase', async () => {
    // Insertar un usuario tutor
    const tutor = { Nombre: 'NombreTutor', Usuario: 'tutor2' };
    const { insertedId: tutorId } = await db.collection('Usuario').insertOne(tutor);

    // Insertar 2 sesiones
    const s1 = await db.collection('Sesion').insertOne({
      Parte: new Int32(1),
      Nombre: 'S1',
      Fecha: new Date(),
      Enlace: 'u1',
      Duracion: new Int32(30)
    });
    const s2 = await db.collection('Sesion').insertOne({
      Parte: new Int32(2),
      Nombre: 'S2',
      Fecha: new Date(),
      Enlace: 'u2',
      Duracion: new Int32(45)
    });

    // Insertar una clase
    const clase = {
      Id_Sesion: [s1.insertedId, s2.insertedId],
      Id_Tutor: tutorId,
      Nombre: 'Clase X',
      Tematica: ['JavaScript'],
      Descripcion: 'Desc',
      Precio: new Double(5),
      FechaInicio: new Date(),
      FechaFin: new Date(),
      Particular: false,
      ImagenPortada: null,
      FechaSubida: new Date(),
      Plazas: new Int32(10)
    };
    const { insertedId: claseId } = await db.collection('Clase').insertOne(clase);

    // Insertar reseña
    await db.collection('Resenna').insertOne({
      Id_Usuario: tutorId,
      Valoracion: new Double(3),
      Fecha: new Date(),
      Titulo: 'OK',
      Descripcion: 'Regular',
      Id_Contenido: claseId
    });

    // Llamar al endpoint
    const res = await request(app)
      .get(`/api/productos/${claseId}`)
      .expect(200);

    // Comprobar la estructura mínima:
    expect(Object.keys(res.body)).toEqual(
      expect.arrayContaining([
        'producto',
        'resennas',
        'tutor',
        'rating',
        'productosRelacionados',
        'sesiones',
        'archivos'
      ])
    );

    // Validación por claves presentes en el objeto producto
    expect(Object.keys(res.body.producto)).toEqual(
      expect.arrayContaining([
        '_id',
        'tipo',
        'Nombre',
        'Descripcion',
        'Precio',
        'Tematica',
        'FechaSubida',
        'FechaInicio',
        'FechaFin',
        'Id_Tutor',
        'ImagenPortada',
        'Plazas',
        'Particular',
        'Id_Sesion'
      ])
    );
  });

  it('404 → simula un error', async () => {
    // Forzar fallo en findOne de Curso
    jest.spyOn(db.collection('Curso'), 'findOne').mockRejectedValueOnce(new Error());
    // Controlador devuelve 404 cuando no encuentra producto
    await request(app)
      .get(`/api/productos/${new ObjectId()}`)
      .expect(404, { error: 'Producto no encontrado' });
  });
});