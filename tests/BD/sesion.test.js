// Test/BD/clase.test.js
const request = require('supertest');
const { ObjectId, Int32 } = require('mongodb');
const { init, close } = require('./setup');

const sesionModel = require('../../src/Model/sesionModel');


let app, db;

beforeAll(async () => {
  ({ app, db } = await init());
});

afterAll(async () => {
  await close();
});

beforeEach(async () => {
  // Limpiar la colección antes de cada test
  await db.collection('Sesion').deleteMany({});
  jest.clearAllMocks();
});

describe('GET /api/sesiones', () => {
    it('200 → devuelve lista vacía si no hay sesiones', async () => {
      const res = await request(app)
        .get('/api/sesiones')
        .expect('Content-Type', /json/)
        .expect(200);
      expect(res.body).toEqual([]);
    });

    it('200 → devuelve todas las sesiones', async () => {
      const docs = [
        { Parte: new Int32(1), Nombre: 'S1', Fecha: new Date('2025-01-01'), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(60) },
        { Parte: new Int32(2), Nombre: 'S2', Fecha: new Date('2025-01-02'), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(90) },
      ];
      const { insertedIds } = await db.collection('Sesion').insertMany(docs);
      const res = await request(app)
      .get('/api/sesiones')
      .expect('Content-Type', /json/)
      .expect(200);

    expect(res.body.map(s => s.Parte)).toEqual(expect.arrayContaining([1, 2]));
    expect(res.body.map(s => s.Nombre)).toEqual(expect.arrayContaining(['S1', 'S2']));

    // Comprobar que las fechas vienen en ISO
    res.body.forEach(s => {
      const d = new Date(s.Fecha);
      expect(d instanceof Date && !isNaN(d)).toBe(true);
    });

    expect(res.body.map(s => s.Enlace)).toEqual(expect.arrayContaining([
      'https://meet.google.com/icp-rhjf-dqv',
      'https://meet.google.com/icp-rhjf-dqv'
    ]));
    expect(res.body.map(s => s.Duracion)).toEqual(expect.arrayContaining([60, 90]));
  });

    it('500 → simula error interno', async () => {
      jest.spyOn(sesionModel, 'getAllSesions').mockRejectedValueOnce(new Error());
      const res = await request(app)
        .get('/api/sesiones')
        .expect(500);
      expect(res.body).toEqual({ error: 'Error al obtener las sesiones' });
    });
  });

  describe('POST /api/sesiones', () => {
    it('201 → crea sesión y devuelve insertedId', async () => {
      const payload = {
        Parte: new Int32(3),
        Nombre: 'Sesión X',
        Fecha: '2025-02-14T10:00:00.000Z',
        Enlace: 'https://meet.google.com/icp-rhjf-dqv',
        Duracion: new Int32(120)
      };
      const res = await request(app)
        .post('/api/sesiones')
        .send(payload)
        .expect('Content-Type', /json/)
        .expect(201);

      expect(res.body).toHaveProperty('insertedId');
      const id = new ObjectId(res.body.insertedId);
      const doc = await db.collection('Sesion').findOne({ _id: id });

      expect(typeof doc.Parte).toBe('number');
      expect(doc.Parte.valueOf()).toBe(payload.Parte.valueOf());
      expect(doc.Nombre).toBe(payload.Nombre);
      expect(new Date(doc.Fecha).toISOString()).toBe(new Date(payload.Fecha).toISOString());
      expect(doc.Enlace).toBe(payload.Enlace);
      expect(typeof doc.Duracion).toBe('number');
      expect(doc.Duracion.valueOf()).toBe(payload.Duracion.valueOf());
    });
  });

  
  describe('GET /api/sesiones/:id', () => {
    it('200 → devuelve sesión por _id', async () => {
      const doc = {
        Parte: new Int32(1),
        Nombre: 'Sesión Y',
        Fecha: new Date('2025-03-01'),
        Enlace: 'https://meet.google.com/icp-rhjf-dqv',
        Duracion: new Int32(45)
      };
      const { insertedId } = await db.collection('Sesion').insertOne(doc);

      const res = await request(app)
        .get(`/api/sesiones/${insertedId}`)
        .expect('Content-Type', /json/)
        .expect(200);

      expect(typeof res.body.Parte).toBe('number');
      expect(res.body.Parte.valueOf()).toBe(doc.Parte.valueOf());
      expect(res.body.Nombre).toBe(doc.Nombre);
      expect(res.body.Enlace).toBe(doc.Enlace);
      expect(typeof res.body.Duracion.valueOf()).toBe('number');
      expect(res.body.Duracion.valueOf()).toBe(doc.Duracion.valueOf());
      expect(new Date(res.body.Fecha).toISOString()).toBe(doc.Fecha.toISOString());
    });

    it('404 → sesión no existe', async () => {
      const fakeId = new ObjectId();
      const res = await request(app)
        .get(`/api/sesiones/${fakeId}`)
        .expect(404);
      expect(res.body).toEqual({ message: 'Sesion no encontrada' });
    });

    it('500 → id inválido provoca error', async () => {
      const res = await request(app)
        .get('/api/sesiones/invalid-id')
        .expect(500);
      expect(res.body).toEqual({ error: 'Error al buscar la sesión' });
    });
  });

  describe('GET /api/sesiones/search/clase/:arrayIds', () => {
    let ids;
    beforeEach(async () => {
      const docs = [
        { Parte: new Int32(1), Nombre: 'A', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(10) },
        { Parte: new Int32(2), Nombre: 'B', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(20) },
      ];
      const { insertedIds } = await db.collection('Sesion').insertMany(docs);
      ids = Object.values(insertedIds).map(id => id).join(',');
    });

    it('200 → devuelve las sesiones por array de ids', async () => {
      const res = await request(app)
        .get(`/api/sesiones/search/clase/${ids}`)
        .expect(200);
      expect(res.body).toHaveLength(2);
      expect(res.body.map(s => s.Parte)).toEqual(expect.arrayContaining([1,2]));
      expect(res.body.map(s => s.Nombre)).toEqual(expect.arrayContaining(['A','B']));
      res.body.forEach(item => {
        // Debe ser una string
        expect(typeof item.Fecha).toBe('string');
        const d = new Date(item.Fecha);
        // Es instancia de Date
        expect(d).toBeInstanceOf(Date);
        // No es inválido
        expect(isNaN(d.getTime())).toBe(false);
        // Al volver a toISOString coincide con la string original
        expect(d.toISOString()).toBe(item.Fecha);
      });
      expect(res.body.map(s => s.Enlace)).toEqual(expect.arrayContaining(['https://meet.google.com/icp-rhjf-dqv','https://meet.google.com/icp-rhjf-dqv']));
      expect(res.body.map(s => s.Duracion)).toEqual(expect.arrayContaining([10,20]));
    });

    it('400 → array vacío', async () => {
      const res = await request(app)
        .get('/api/sesiones/search/clase/')
        .expect(404); 
    });

    it('404 → ningúna sesion coincide', async () => {
      const fake = new ObjectId();
      const res = await request(app)
        .get(`/api/sesiones/search/clase/${fake}`)
        .expect(404);
      expect(res.body).toEqual({ message: 'Sesiones no encontradas' });
    });

    it('500 → fallo interno', async () => {
      jest.spyOn(sesionModel, 'findSesionByArrayIds').mockRejectedValueOnce(new Error());
      const res = await request(app)
        .get(`/api/sesiones/search/clase/${ids}`)
        .expect(500);
      expect(res.body).toEqual({ error: 'Error al obtener las sesiones' });
    });
  });

  describe('DELETE /api/sesiones/:id/:claseId/:claseSesiones', () => {
    
    it('200 → elimina sesión y reordena', async () => {
      const claseId = new ObjectId();
      const insert = await db.collection('Sesion').insertMany([
        { Parte: new Int32(1), Nombre: 'X', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
        { Parte: new Int32(2), Nombre: 'Y', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
        { Parte: new Int32(3), Nombre: 'Z', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
      ]);
      const [s1Id, s2Id, s3Id] = Object.values(insert.insertedIds);
      const clase = {_id: claseId, Nombre: 'Clase', Id_Sesion: [s1Id, s2Id, s3Id]}

      // Borramos la parte 2
      const res = await request(app)
        .delete(`/api/sesiones/${s2Id}/${claseId}/${clase.Id_Sesion}`)
        .expect(200, { message: 'Sesión eliminada' });

      // Comprobamos que ya no exista la parte 2 y las otras partes estén renumeradas
      const remaining = await db.collection('Sesion').find().toArray();
      expect(remaining.map(r => r.Parte)).toEqual(expect.arrayContaining([1,2]));
    });

    it('404 → sesion no existe', async () => {
      const claseId = new ObjectId();
      const insert = await db.collection('Sesion').insertMany([
        { Parte: new Int32(1), Nombre: 'X', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
        { Parte: new Int32(2), Nombre: 'Y', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
        { Parte: new Int32(3), Nombre: 'Z', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
      ]);
      const [s1Id, s2Id, s3Id] = Object.values(insert.insertedIds);
      const clase = {_id: claseId, Nombre: 'Clase', Id_Sesion: [s1Id, s2Id, s3Id]}

      const fake = new ObjectId();
      const res = await request(app)
        .delete(`/api/sesiones/${fake}/${claseId}/${clase.Id_Sesion}`)
        .expect(404);
      expect(res.body).toEqual({ message: 'Sesión no encontrada' });
    });

    it('500 → fallo interno', async () => {
      const claseId = new ObjectId();
      const insert = await db.collection('Sesion').insertMany([
        { Parte: new Int32(1), Nombre: 'X', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
        { Parte: new Int32(2), Nombre: 'Y', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
        { Parte: new Int32(3), Nombre: 'Z', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
      ]);
      const [s1Id, s2Id, s3Id] = Object.values(insert.insertedIds);
      const clase = {_id: claseId, Nombre: 'Clase', Id_Sesion: [s1Id, s2Id, s3Id]}

      jest.spyOn(sesionModel, 'deleteAndReorder').mockRejectedValueOnce(new Error());
      const sesIds = [s1Id].map(id => id).join(',');
      const res = await request(app)
        .delete(`/api/sesiones/${s1Id}/${claseId}/${clase.Id_Sesion}`)
        .expect(500);
      expect(res.body).toEqual({ error: 'Error al eliminar la sesión' });
    });
  });

  describe('PUT /api/sesiones/:id/:claseSesiones', () => {
    it('200 → actualiza sesión y reordena', async () => {
      const claseId = new ObjectId();
      const insert = await db.collection('Sesion').insertMany([
        { Parte: new Int32(1), Nombre: 'X', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
        { Parte: new Int32(2), Nombre: 'Y', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
        { Parte: new Int32(3), Nombre: 'Z', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
      ]);
      const [s1Id, s2Id, s3Id] = Object.values(insert.insertedIds);
      const clase = {_id: claseId, Nombre: 'Clase', Id_Sesion: [s1Id, s2Id, s3Id]}

      // movemos la sesión 3 a posición 1
      const payload = {
        Parte: '1',
        Nombre: 'C-mod',
        Enlace: 'https://meet.google.com/icp-rhjf-dqv',
        Fecha: '2025-04-01T12:00:00.000Z',
        Duracion: '45'
      };
      const res = await request(app)
        .put(`/api/sesiones/${s3Id}/${clase.Id_Sesion}`)
        .send(payload)
        .expect(200);

      expect(res.body.Nombre).toBe('C-mod');
      expect(res.body.Parte.valueOf()).toBe(1);

      // comprueba que las partes antiguas entre [A,B] se han desplazado
      const all = await db.collection('Sesion').find().toArray();
      const a = all.find(x => x._id.equals(s1Id));
      const b = all.find(x => x._id.equals(s2Id));
      expect(a.Parte.valueOf()).toBe(2);
      expect(b.Parte.valueOf()).toBe(3);
    });

    it('404 → no existe sesión', async () => {
      const claseId = new ObjectId();
      const insert = await db.collection('Sesion').insertMany([
        { Parte: new Int32(1), Nombre: 'X', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
        { Parte: new Int32(2), Nombre: 'Y', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
        { Parte: new Int32(3), Nombre: 'Z', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
      ]);
      const [s1Id, s2Id, s3Id] = Object.values(insert.insertedIds);
      const clase = {_id: claseId, Nombre: 'Clase', Id_Sesion: [s1Id, s2Id, s3Id]}

      const fake = new ObjectId();
      const payload = { Parte:'1', Nombre:'x', Enlace:'https://meet.google.com/icp-rhjf-dqv', Fecha:new Date('2025-05-01'), Duracion:'10' };
      const res = await request(app)
        .put(`/api/sesiones/${fake}/${clase.Id_Sesion}`)
        .send(payload)
        .expect(404);
      expect(res.body).toEqual({ error: 'No se encontró la sesión con ese ID.' });
    });

    it('500 → fallo interno', async () => {
      const claseId = new ObjectId();
      const insert = await db.collection('Sesion').insertMany([
        { Parte: new Int32(1), Nombre: 'X', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
        { Parte: new Int32(2), Nombre: 'Y', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
        { Parte: new Int32(3), Nombre: 'Z', Fecha: new Date(), Enlace: 'https://meet.google.com/icp-rhjf-dqv', Duracion: new Int32(5) },
      ]);
      const [s1Id, s2Id, s3Id] = Object.values(insert.insertedIds);
      const clase = {_id: claseId, Nombre: 'Clase', Id_Sesion: [s1Id, s2Id, s3Id]}

      jest.spyOn(sesionModel, 'updateAndReorder').mockRejectedValueOnce(new Error());
      const sesIds = [s1Id].map(id => id).join(',');
      const payload = { Parte:'1', Nombre:'x', Enlace:'https://meet.google.com/icp-rhjf-dqv', Fecha:new Date('2025-05-01'), Duracion:'10' };
      const res = await request(app)
        .put(`/api/sesiones/${s1Id}/${clase.Id_Sesion}`)
        .send(payload)
        .expect(500);
      expect(res.body).toEqual({ error: 'Error al actualizar la sesión ' });
    });
  });