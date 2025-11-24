// Test/BD/curso.test.js
const request = require('supertest');
const { ObjectId, Binary, Double, Int32 } = require('mongodb');
const { init, close } = require('./setup');
const comprasModel = require('../../src/Model/comprasModel');
const cursosModel  = require('../../src/Model/cursosModel');
const { forEach } = require('jszip');

let app, db;

beforeAll(async () => {
  ({ app, db } = await init());
});

afterAll(async () => {
  await close();
});

beforeEach(async () => {
  // Limpiar la colección antes de cada test
  await db.collection('Curso').deleteMany({});
  jest.clearAllMocks();
});

describe('GET  /api/cursos', () => {
  it('200 → empty list', () =>
    request(app).get('/api/cursos')
      .expect(200, []));

  it('200 → devuelve todos los cursos', async () => {
    const now = new Date();
    const defaultImgB64 = Buffer.from('IMG').toString('base64');
    const defaultZipB64 = Buffer.from('ZIP').toString('base64');
    const imgBinary = Binary.createFromBase64(defaultImgB64, 0);
    const zipBinary = Binary.createFromBase64(defaultZipB64, 0);
    const docs = [
      {
        _id: new ObjectId(),
        Id_Tutor: new ObjectId(),
        Nombre: 'Curso A',
        Tematica: ['JavaScript', 'Programación'],
        Descripcion: 'Desc A',
        Precio: new Double(10.5),
        Duracion: new Int32(120),
        ImagenPortada: imgBinary,
        Archivos: zipBinary,
        FechaSubida: now
      },
      {
        _id: new ObjectId(),
        Id_Tutor: new ObjectId(),
        Nombre: 'Curso B',
        Tematica: ['Python', 'Programación'],
        Descripcion: 'Desc B',
        Precio: new Double(20),
        Duracion: new Int32(90),
        ImagenPortada: imgBinary,
        Archivos: zipBinary,
        FechaSubida: now
      }
    ];
    await db.collection('Curso').insertMany(docs);

    const res = await request(app).get('/api/cursos').expect(200);
    expect(res.body).toHaveLength(2);
    expect(res.body.map(c => c.Nombre))
      .toEqual(expect.arrayContaining(['Curso A','Curso B']));
    expect(res.body.map(c => c.Descripcion))
      .toEqual(expect.arrayContaining(['Desc A','Desc B']));
    expect(res.body.map(c => c.Precio))
      .toEqual(expect.arrayContaining([10.5, 20]));
    expect(res.body.map(c => c.Duracion))
      .toEqual(expect.arrayContaining([120, 90]));
    res.body.forEach((c, i) => {
      expect(Array.isArray(c.Tematica)).toBe(true);
      expect(c.Tematica).toEqual(docs[i].Tematica);
      expect(typeof c.Archivos).toBe('string');
      expect(typeof c.ImagenPortada).toBe('string');
      expect(typeof c.FechaSubida).toBe('string');
      expect(ObjectId.isValid(c._id)).toBe(true);
      expect(ObjectId.isValid(c.Id_Tutor)).toBe(true);
    });

  });
});

describe('POST /api/cursos', () => {
  const defaultImgB64 = Buffer.from('IMG').toString('base64');
  const defaultZipB64 = Buffer.from('ZIP').toString('base64');
  const imgBinary = Binary.createFromBase64(defaultImgB64, 0);
  const zipBinary = Binary.createFromBase64(defaultZipB64, 0);

  it('201 → crea curso válido', async () => {
    const tutorId = new ObjectId();
    const payload = {
      id: tutorId,
      Nombre: 'Nuevo Curso',
      Id_Tutor: new ObjectId(),
      Tematica: ['JavaScript', 'Programación'],
      Descripcion: 'Descripción',
      Precio: 15.75,
      Duracion: 45,
      ImagenPortada: imgBinary,
      Archivos: zipBinary
    };

    const res = await request(app).post('/api/cursos')
      .send(payload)
      .expect(201)
      .expect('Content-Type', /json/);
    expect(res.body).toHaveProperty('insertedId');

    const insertedId = res.body.insertedId;

    const stored = await db.collection('Curso').findOne({ _id: new ObjectId(res.body.insertedId) });
    expect(stored._id.toString()).toBe(insertedId);
    expect(stored.Id_Tutor.toString()).toBe(tutorId.toString());
    expect(typeof stored.Precio).toBe('number');
    expect(stored.Precio).toBe(payload.Precio);
    expect(typeof stored.Duracion).toBe('number');
    expect(stored.Duracion).toBe(payload.Duracion);
    expect(typeof stored.ImagenPortada).toBe('object');
    expect(typeof stored.Archivos).toBe('object');
    expect(stored.FechaSubida).toBeInstanceOf(Date);
    expect(stored.Nombre).toBe(payload.Nombre);
    expect(stored.Descripcion).toBe(payload.Descripcion);
    expect(stored.Tematica).toEqual(payload.Tematica);
    
  });

  it('400 → precio inválido', async () => {
    const bad = { id: new ObjectId(), Nombre:'X', Tematica:'Y', Descripcion:'Z', Precio:'NaN', Duracion:'10' };
    await request(app).post('/api/cursos')
      .send(bad)
      .expect(400, { error: 'Error al crear el curso' });
  });
});

describe('GET  /api/cursos/:id', () => {
  it('200 → curso por _id', async () => {
    const now = new Date();
    const defaultImgB64 = Buffer.from('IMG').toString('base64');
    const defaultZipB64 = Buffer.from('ZIP').toString('base64');
    const imgBinary = Binary.createFromBase64(defaultImgB64, 0);
    const zipBinary = Binary.createFromBase64(defaultZipB64, 0);
    const curso = {
      _id: new ObjectId(),
      Id_Tutor: new ObjectId(),
      Nombre: 'Test',
      Tematica: ['JavaScript', 'Programación'],
      Descripcion: 'D',
      Precio: new Double(5),
      Duracion: new Int32(30),
      ImagenPortada: imgBinary,
      Archivos: zipBinary,
      FechaSubida: now
    };

    await db.collection('Curso').insertOne(curso);
    const res = await request(app).get(`/api/cursos/${curso._id}`).expect(200);

  
    expect(res.body).toMatchObject({ _id: curso._id.toString(), Nombre: 'Test', Tematica: ['JavaScript', 'Programación'], 
      Descripcion: 'D', Precio: 5, Duracion: 30});

    expect(typeof res.body.ImagenPortada).toBe('string');
    expect(typeof res.body.Archivos).toBe('string');
    expect(typeof res.body.FechaSubida).toBe('string');
    ;
  });

  it('404 → no existe', () =>
    request(app).get(`/api/cursos/${new ObjectId()}`)
      .expect(404, { message: 'Curso no encontrado' }));

  it('500 → id inválido', () =>
    request(app).get('/api/cursos/invalid').expect(500, { error: 'Error al buscar el curso' }));
});

describe('GET  /api/cursos/search/name/:value', () => {
  beforeEach(async () => {
    const now = new Date();
    const defaultImgB64 = Buffer.from('IMG').toString('base64');
    const defaultZipB64 = Buffer.from('ZIP').toString('base64');
    const imgBinary = Binary.createFromBase64(defaultImgB64, 0);
    const zipBinary = Binary.createFromBase64(defaultZipB64, 0);
    const docs = [
      {
        _id: new ObjectId(),
        Id_Tutor: new ObjectId(),
        Nombre: 'Alpha',
        Tematica: ['JavaScript', 'Programación'],
        Descripcion: 'Desc A',
        Precio: new Double(10.5),
        Duracion: new Int32(120),
        ImagenPortada: imgBinary,
        Archivos: zipBinary,
        FechaSubida: now
      },
      {
        _id: new ObjectId(),
        Id_Tutor: new ObjectId(),
        Nombre: 'Beta',
        Tematica: ['Python', 'Programación'],
        Descripcion: 'Desc B',
        Precio: new Double(20),
        Duracion: new Int32(90),
        ImagenPortada: imgBinary,
        Archivos: zipBinary,
        FechaSubida: now
      }
    ];
    await db.collection('Curso').insertMany(docs);
  });

  it('200 → busca parcial', async () => {
    const res = await request(app).get('/api/cursos/search/name/Al').expect(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].Nombre).toBe('Alpha');
  });

  it('404 → no coincide', () =>
    request(app).get('/api/cursos/search/name/ZZZ').expect(200, []));
});

describe('GET  /api/cursos/search/tutor/:Id_Tutor', () => {
  it('200 → filtra por tutor', async () => {
    const now = new Date();
    const defaultImgB64 = Buffer.from('IMG').toString('base64');
    const defaultZipB64 = Buffer.from('ZIP').toString('base64');
    const imgBinary = Binary.createFromBase64(defaultImgB64, 0);
    const zipBinary = Binary.createFromBase64(defaultZipB64, 0);
    const tutorId = new ObjectId();
    const docs = [
      {
        _id: new ObjectId(),
        Id_Tutor: tutorId,
        Nombre: 'Curso A',
        Tematica: ['JavaScript', 'Programación'],
        Descripcion: 'Desc A',
        Precio: new Double(10.5),
        Duracion: new Int32(120),
        ImagenPortada: imgBinary,
        Archivos: zipBinary,
        FechaSubida: now
      },
      {
        _id: new ObjectId(),
        Id_Tutor: new ObjectId(),
        Nombre: 'Curso B',
        Tematica: ['Python', 'Programación'],
        Descripcion: 'Desc B',
        Precio: new Double(20),
        Duracion: new Int32(90),
        ImagenPortada: imgBinary,
        Archivos: zipBinary,
        FechaSubida: now
      }
    ];
    await db.collection('Curso').insertMany(docs);

    const res = await request(app).get(`/api/cursos/search/tutor/${tutorId}`)
      .expect(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].Id_Tutor).toBe(tutorId.toString());
  });
});


describe('GET  /api/cursos/search/tematica/:array_tematicas', () => {
  beforeEach(async () => {
    const now = new Date();
    const defaultImgB64 = Buffer.from('IMG').toString('base64');
    const defaultZipB64 = Buffer.from('ZIP').toString('base64');
    const imgBinary = Binary.createFromBase64(defaultImgB64, 0);
    const zipBinary = Binary.createFromBase64(defaultZipB64, 0);
    const docs = [
      {
        _id: new ObjectId(),
        Id_Tutor: new ObjectId(),
        Nombre: 'Curso A',
        Tematica: ['JavaScript', 'Programación'],
        Descripcion: 'Desc A',
        Precio: new Double(10.5),
        Duracion: new Int32(120),
        ImagenPortada: imgBinary,
        Archivos: zipBinary,
        FechaSubida: now
      },
      {
        _id: new ObjectId(),
        Id_Tutor: new ObjectId(),
        Nombre: 'Curso B',
        Tematica: ['Python', 'Programación'],
        Descripcion: 'Desc B',
        Precio: new Double(20),
        Duracion: new Int32(90),
        ImagenPortada: imgBinary,
        Archivos: zipBinary,
        FechaSubida: now
      }
    ];
    await db.collection('Curso').insertMany(docs);
  });

  it('200 → filtra uno', async () => {
    const res = await request(app).get('/api/cursos/search/tematica/JavaScript, Programación').expect(200);
    expect(res.body).toHaveLength(1);
  });

  it('200 → filtra múltiples', async () => {
    const res = await request(app).get('/api/cursos/search/tematica/Programación').expect(200);
    expect(res.body).toHaveLength(2);
  });

  it('404 → no coincide', () =>
    request(app).get('/api/cursos/search/tematica/Ruby').expect(404, { message: 'No se encontraron cursos con estas temáticas' }));
});


describe('DELETE /api/cursos/:id', () => {
  it('200 → borrado lógico', async () => {
    const now = new Date();
    const defaultImgB64 = Buffer.from('IMG').toString('base64');
    const defaultZipB64 = Buffer.from('ZIP').toString('base64');
    const imgBinary = Binary.createFromBase64(defaultImgB64, 0);
    const zipBinary = Binary.createFromBase64(defaultZipB64, 0);
    const curso = {
      _id: new ObjectId(),
      Id_Tutor: new ObjectId(),
      Nombre: 'Test',
      Tematica: ['JavaScript', 'Programación'],
      Descripcion: 'D',
      Precio: new Double(5),
      Duracion: new Int32(30),
      ImagenPortada: imgBinary,
      Archivos: zipBinary,
      FechaSubida: now
    };
    await db.collection('Curso').insertOne(curso);

    const res = await request(app).delete(`/api/cursos/${curso._id}`)
      .expect(200, { message: 'Curso eliminado' });

    const after = await db.collection('Curso').findOne({ _id: curso._id });
    expect(after.Nombre).toBeNull();
    expect(after.Descripcion).toBeNull();
    expect(after.Tematica).toBeNull();
    expect(after.ImagenPortada).toBeNull();
    expect(after.FechaSubida).toBeNull();
  });
});

describe('PUT /api/cursos/:id', () => {
  it('200 → actualiza campos', async () => {
    const defaultImgB64 = Buffer.from('IMG').toString('base64');
    const defaultZipB64 = Buffer.from('ZIP').toString('base64');
    const imgBinary = Binary.createFromBase64(defaultImgB64, 0);
    const zipBinary = Binary.createFromBase64(defaultZipB64, 0);

    const curso = {
      _id: new ObjectId(),
      Id_Tutor: new ObjectId(),
      Nombre: 'Old',
      Tematica: ['JavaScript'],
      Descripcion: 'D',
      Precio: new Double(1),
      Duracion: new Int32(10),
      ImagenPortada: imgBinary,
      Archivos: zipBinary,
      FechaSubida: new Date()
    };
    await db.collection('Curso').insertOne(curso);

    const payload = {
      id: new ObjectId(),
      Nombre: 'New',
      Tematica: ['Python'],
      Descripcion: 'ND',
      Precio: '9.99',
      Duracion: '50',
      ImagenPortada: imgBinary,
      Archivos: zipBinary,
      FechaSubida: new Date().toISOString()
    };

    const res = await request(app)
      .put(`/api/cursos/${curso._id}`)
      .send(payload)
      .expect(200);

    expect(res.body.Nombre).toBe('New');
    expect(typeof res.body.Precio).toBe('number'); 
    expect(typeof res.body.Duracion).toBe('number'); 
    expect(res.body.Descripcion).toBe('ND');
    expect(res.body.Precio).toBe(9.99);
    expect(res.body.Duracion).toBe(50);
    expect(typeof res.body.ImagenPortada).toBe('string'); 
    expect(typeof res.body.Archivos).toBe('string'); 
    expect(typeof res.body.FechaSubida).toBe('string'); 
    expect(res.body.Tematica).toEqual(payload.Tematica);
  });

  it('404 → no existe', async () => {
    await request(app).put(`/api/cursos/${new ObjectId()}`)
      .send({ Nombre:'X' })
      .expect(404, { error: 'Curso no encontrado o sin cambios' });
  });
});

describe('GET  /api/cursos/:cursoId/download?usuarioId=', () => {
  it('403 → sin compra', async () => {
    const cursoId = new ObjectId();
    jest.spyOn(comprasModel, 'findComprasByUser').mockResolvedValue([]);
    await request(app).get(`/api/cursos/descargar/${cursoId}`)
      .expect(403, { error: 'No tienes acceso a descargar el curso' });
  });

  it('200 → descarga si compró', async () => {
    const cursoId = new ObjectId();
    const userId  = new ObjectId();
    const defaultZipB64 = Buffer.from('ZIP').toString('base64');
    const zipBinary = Binary.createFromBase64(defaultZipB64, 0);
    await db.collection('Curso').insertOne({
      _id: cursoId,
      Nombre: 'X',
      Archivos: zipBinary
    });
    jest.spyOn(comprasModel, 'findComprasByUser')
      .mockResolvedValue([{ Id_Contenido:[cursoId], Id_Usuario:userId }]);

    const res = await request(app)
      .get(`/api/cursos/descargar/${cursoId}`)
      .buffer()                       // ⇐ fuerza a Supertest a acumular el body en un Buffer
      .parse((res, callback) => {     
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end',    ()    => callback(null, Buffer.concat(chunks)));
      })
      .expect('Content-Type', 'application/zip')
      .expect(200);

    expect(res.body).toEqual(zipBinary.buffer);
  });
});

