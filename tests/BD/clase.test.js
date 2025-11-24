// Test/BD/clase.test.js
const request = require('supertest');
const { ObjectId, Binary, Double, Int32 } = require('mongodb');
const { init, close } = require('./setup');
const sesionModel  = require('../../src/Model/sesionModel');
const clasesModel = require('../../src/Model/clasesModel');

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
  await db.collection('Clase').deleteMany({});
  jest.clearAllMocks();
});


describe('GET  /api/clases', () => {
  it('200 → lista vacía si no hay clases', async () => {
    const res = await request(app)
      .get('/api/clases')
      .expect('Content-Type', /json/)
      .expect(200);
    expect(res.body).toEqual([]);
  });

  it('200 → devuelve todos las clases', async () => {
    const defaultImgB64 = Buffer.from('IMG').toString('base64');
    const imgBinary = Binary.createFromBase64(defaultImgB64, 0);
    const docs = [
      {
        _id: new ObjectId(),
        Id_Sesion: [new ObjectId(), new ObjectId()],
        Id_Tutor: new ObjectId(),
        Nombre: 'Clase A',
        Tematica: ['JavaScript', 'Programación'],
        Descripcion: 'Desc A',
        Precio: new Double(10.5),
        FechaInicio: new Date('2025-03-01'),
        FechaFin:   new Date('2025-03-31'),
        Particular: false,
        ImagenPortada: imgBinary,
        FechaSubida: new Date('2025-01-01T00:00:00Z'),
        Plazas: new Int32(20)
      },
      {
        _id: new ObjectId(),
        Id_Sesion: [new ObjectId()],
        Id_Tutor: new ObjectId(),
        Nombre: 'Clase B',
        Tematica: ['Python', 'Programación'],
        Descripcion: 'Desc B',
        Precio: new Double(20),
        FechaInicio: new Date('2025-03-01'),
        FechaFin:   new Date('2025-03-31'),
        Particular: false,
        ImagenPortada: imgBinary,
        FechaSubida: new Date('2025-01-01T00:00:00Z'),
        Plazas: new Int32(20)
      }
    ];
    await db.collection('Clase').insertMany(docs);

    const res = await request(app).get('/api/clases').expect(200);

    expect(res.body).toHaveLength(2);
    expect(res.body.map(c => c.Nombre))
      .toEqual(expect.arrayContaining(['Clase A','Clase B']));

    // Comprobar esquema y tipos
    res.body.forEach((c, i) => {
      // _id y Id_Tutor vienen como strings
      expect(ObjectId.isValid(c._id)).toBe(true);
      expect(ObjectId.isValid(c.Id_Tutor)).toBe(true);

      // Id_Sesion es array de strings 
      expect(Array.isArray(c.Id_Sesion)).toBe(true);
      c.Id_Sesion.forEach(id =>
        expect(ObjectId.isValid(id)).toBe(true)
      );

      // Tematica conserva los valores
      expect(Array.isArray(c.Tematica)).toBe(true);
      expect(c.Tematica).toEqual(docs[i].Tematica);

      // Precio se convierte a número
      expect(typeof c.Precio).toBe('number');
      expect(c.Precio).toBeCloseTo(docs[i].Precio.valueOf());

      // Fechas son ISO strings válidas
      expect(new Date(c.FechaInicio).toString()).not.toBe('Invalid Date');
      expect(new Date(c.FechaFin).toString()).not.toBe('Invalid Date');
      expect(new Date(c.FechaSubida).toString()).not.toBe('Invalid Date');

      // Particular boolean
      expect(typeof c.Particular).toBe('boolean');

      // ImagenPortada serializa el Binary
      expect(typeof c.ImagenPortada).toBe('string');

      // Plazas es un número entero
      expect(typeof c.Plazas).toBe('number');
      expect(c.Plazas).toBe(docs[i].Plazas.valueOf());
    });  
  });
});

describe('POST /api/clases', () => {
  it('201 → crea clase con sesiones e imagen de portada', async () => {
    const tutorId = new ObjectId();
    const sesiones = [
      { Parte:'1', Nombre:'S1', Fecha:new Date('2025-05-01'), Enlace:'https://meet.google.com/icp-rhjf-dqv', Duracion:'30' },
      { Parte:'2', Nombre:'S2', Fecha:new Date('2025-05-08'), Enlace:'https://meet.google.com/icp-rhjf-dqv', Duracion:'45' }
    ];
    const imgB64 = 'data:image/png;base64,' + Buffer.from('xyz').toString('base64');
    const payload = {
      sesiones,
      id: tutorId,
      Nombre: 'Nueva Clase',
      Tematica: ['JavaScript','Programación'],
      Descripcion: 'Test Clase',
      Precio: 49.5,
      FechaInicio: '2025-06-01',
      FechaFin:   '2025-06-30',
      Particular: false,
      ImagenPortada: imgB64,
      Plazas: '10'
    };

    const res = await request(app)
      .post('/api/clases')
      .send(payload)
      .expect('Content-Type', /json/)
      .expect(201);

    expect(res.body).toHaveProperty('insertedId');
    const clase = await db.collection('Clase').findOne({ _id:new ObjectId(res.body.insertedId) });
    expect(clase.Nombre).toBe('Nueva Clase');
    expect(Array.isArray(clase.Id_Sesion)).toBe(true);
    clase.Id_Sesion.forEach(id =>
        expect(ObjectId.isValid(id)).toBe(true)
    );
    expect(clase.Id_Sesion).toHaveLength(2);
    expect(Array.isArray(clase.Tematica)).toBe(true);
    expect(clase.Tematica).toHaveLength(2);
    expect(clase.Tematica).toEqual(['JavaScript','Programación']);
    expect(clase.ImagenPortada).toBeInstanceOf(Binary);
    expect(typeof clase.Precio).toBe('number');
    expect(clase.Precio).toBe(49.5);
    expect(typeof clase.Plazas).toBe('number');
    expect(clase.Plazas).toBe(10);
    expect(clase.FechaInicio).toBeInstanceOf(Date);
    expect(clase.FechaFin).toBeInstanceOf(Date);
    expect(clase.FechaSubida).toBeInstanceOf(Date);
  });

  it('400 → error en payload inválido', async () => {
    const res = await request(app)
      .post('/api/clases')
      .send({ sesiones:[], id:'foo' })
      .expect(400);
    expect(res.body).toEqual({ error: 'Error al crear la clase' });
  });
});

describe('GET /api/clases/:id', () => {
  it('200 → devuelve clase por _id', async () => {
    const doc = {
      Nombre:'Clase', 
      Id_Sesion:[],
      Id_Tutor:new ObjectId(),
      Tematica:['Programación'], 
      Descripcion:'Descripción',
      Precio:new Double(5),
      FechaInicio:new Date('2025-07-01'),
      FechaFin:new Date('2025-07-31'),
      Particular:true,
      ImagenPortada:null,
      FechaSubida:new Date(),
      Plazas:new Int32(5)
    };
    const { insertedId } = await db.collection('Clase').insertOne(doc);

    const res = await request(app)
      .get(`/api/clases/${insertedId}`)
      .expect('Content-Type', /json/)
      .expect(200);

    expect(res.body._id.toString()).toBe(insertedId.toString());
    expect(res.body.Nombre).toBe('Clase');
  });

  it('404 → no existe', async () => {
    const res = await request(app)
      .get(`/api/clases/${new ObjectId()}`)
      .expect(404);
    expect(res.body).toEqual({ message: 'Clase no encontrada' });
  });

  it('500 → id inválido', async () => {
    const res = await request(app)
      .get('/api/clases/invalid-id')
      .expect(500);
    expect(res.body).toEqual({ error: 'Error al buscar la clase' });
  });
});

describe('GET /api/clases/search/name/:value', () => {
  beforeEach(async () => {
    const defaultImgB64 = Buffer.from('IMG').toString('base64');
    const imgBinary = Binary.createFromBase64(defaultImgB64, 0);
    const docs = [
      {
        _id: new ObjectId(),
        Id_Sesion: [new ObjectId(), new ObjectId()],
        Id_Tutor: new ObjectId(),
        Nombre: 'Alpha',
        Tematica: ['JavaScript', 'Programación'],
        Descripcion: 'Desc A',
        Precio: new Double(10.5),
        FechaInicio: new Date('2025-03-01'),
        FechaFin:   new Date('2025-03-31'),
        Particular: false,
        ImagenPortada: imgBinary,
        FechaSubida: new Date('2025-01-01T00:00:00Z'),
        Plazas: new Int32(20)
      },
      {
        _id: new ObjectId(),
        Id_Sesion: [new ObjectId()],
        Id_Tutor: new ObjectId(),
        Nombre: 'Beta',
        Tematica: ['Python', 'Programación'],
        Descripcion: 'Desc B',
        Precio: new Double(20),
        FechaInicio: new Date('2025-03-01'),
        FechaFin:   new Date('2025-03-31'),
        Particular: false,
        ImagenPortada: imgBinary,
        FechaSubida: new Date('2025-01-01T00:00:00Z'),
        Plazas: new Int32(20)
      }
    ];
    await db.collection('Clase').insertMany(docs);
  });

  it('200 → busca por nombre parcial', async () => {
    const res = await request(app)
      .get('/api/clases/search/name/Alp')
      .expect(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].Nombre).toBe('Alpha');
  });

  it('200 → no coincide', async () => {
    const res = await request(app)
      .get('/api/clases/search/name/zzz')
      .expect(200);
    expect(res.body).toEqual([]);
  });
});

describe('GET /api/clases/tutor/:Id_Tutor', () => {
  const tutorId = new ObjectId();
  beforeEach(async () => {
    const docs = [
      {
        _id: new ObjectId(),
        Id_Sesion: [new ObjectId(), new ObjectId()],
        Id_Tutor: tutorId,
        Nombre: 'Alpha',
        Tematica: ['JavaScript', 'Programación'],
        Descripcion: 'Desc A',
        Precio: new Double(10.5),
        FechaInicio: new Date('2025-03-01'),
        FechaFin:   new Date('2025-03-31'),
        Particular: false,
        ImagenPortada: new Binary(Buffer.from('imgA'), 0),
        FechaSubida: new Date('2025-01-01T00:00:00Z'),
        Plazas: new Int32(20)
      },
      {
        _id: new ObjectId(),
        Id_Sesion: [new ObjectId()],
        Id_Tutor: new ObjectId(),
        Nombre: 'Beta',
        Tematica: ['Python', 'Programación'],
        Descripcion: 'Desc B',
        Precio: new Double(20),
        FechaInicio: new Date('2025-03-01'),
        FechaFin:   new Date('2025-03-31'),
        Particular: false,
        ImagenPortada: new Binary(Buffer.from('imgA'), 0),
        FechaSubida: new Date('2025-01-01T00:00:00Z'),
        Plazas: new Int32(20)
      }
    ];
    await db.collection('Clase').insertMany(docs);
  });

  it('200 → filtra por tutor', async () => {
    const res = await request(app)
      .get(`/api/clases/search/tutor/${tutorId}`)
      .expect(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].Id_Tutor.toString()).toBe(tutorId.toString());
    expect(res.body[0].Nombre).toBe('Alpha');
  });

  it('200 → sin clases', async () => {
    const res = await request(app)
      .get(`/api/clases/search/tutor/${new ObjectId()}`)
      .expect(200);
    expect(res.body).toEqual([]);
  });
});

describe('GET /api/clases/search/tematica/:array_tematicas', () => {
  beforeEach(async () => {
    const docs = [
      {
        _id: new ObjectId(),
        Id_Sesion: [new ObjectId(), new ObjectId()],
        Id_Tutor: new ObjectId(),
        Nombre: 'Alpha',
        Tematica: ['JavaScript', 'Programación'],
        Descripcion: 'Desc A',
        Precio: new Double(10.5),
        FechaInicio: new Date('2025-03-01'),
        FechaFin:   new Date('2025-03-31'),
        Particular: false,
        ImagenPortada: new Binary(Buffer.from('imgA'), 0),
        FechaSubida: new Date('2025-01-01T00:00:00Z'),
        Plazas: new Int32(20)
      },
      {
        _id: new ObjectId(),
        Id_Sesion: [new ObjectId()],
        Id_Tutor: new ObjectId(),
        Nombre: 'Beta',
        Tematica: ['Python', 'Programación'],
        Descripcion: 'Desc B',
        Precio: new Double(20),
        FechaInicio: new Date('2025-03-01'),
        FechaFin:   new Date('2025-03-31'),
        Particular: false,
        ImagenPortada: new Binary(Buffer.from('imgA'), 0),
        FechaSubida: new Date('2025-01-01T00:00:00Z'),
        Plazas: new Int32(20)
      }
    ];
    await db.collection('Clase').insertMany(docs);
  });

  it('200 → filtra por temáticas', async () => {
    const res = await request(app)
      .get('/api/clases/search/tematica/Programación')
      .expect(200);
    expect(res.body).toHaveLength(2);
    expect(res.body.map(c => c.Nombre))
      .toEqual(expect.arrayContaining(['Alpha','Beta']));
  });

  it('200 → filtra por temáticas', async () => {
    const res = await request(app)
      .get('/api/clases/search/tematica/Python, Programación')
      .expect(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].Nombre).toBe('Beta')
  });

  it('404 → no coincide', async () => {
    const res = await request(app)
      .get('/api/clases/search/tematica/Z')
      .expect(404);
    expect(res.body).toEqual({ message: 'No se encontraron clases con estas temáticas' });
  });
});

describe('DELETE /api/clases/:id', () => {
  it('404 → no existe', async () => {
    const res = await request(app)
      .delete(`/api/clases/${new ObjectId()}`)
      .expect(404);
    expect(res.body).toEqual({ message: 'Clase no encontrada' });
  });

  it('200 → eliminación lógica + borrado de sesiones', async () => {
    const ses = await db.collection('Sesion').insertOne({
      Parte:new Int32(1), Nombre:'S', Fecha:new Date(), Enlace:'https://meet.google.com/icp-rhjf-dqv', Duracion:new Int32(10)
    });
    const clase = {
      _id: new ObjectId(),
      Id_Sesion: [ses.insertedId],
      Id_Tutor: new ObjectId(),
      Nombre:'Clase',
      Tematica:['Programación'], 
      Descripcion:'D',
      Precio:new Double(1),
      FechaInicio:new Date("2025-07-01"), 
      FechaFin:new Date("2025-07-10"),
      Particular:false, 
      ImagenPortada:new Binary(Buffer.from('imgA'), 0),
      FechaSubida:new Date("2025-07-01"), 
      Plazas:new Int32(5)
    };
    await db.collection('Clase').insertOne(clase);

    // Mocks
    jest.spyOn(sesionModel, 'deleteAndReorder').mockResolvedValue();
    jest.spyOn(clasesModel, 'deleteLogico').mockResolvedValue({ ...clase, Nombre:null, Descripcion:null, ImagenPortada:null, FechaSubida:null, Tematica:null });

    const res = await request(app)
      .delete(`/api/clases/${clase._id}`)
      .expect(200);

    expect(res.body).toEqual({ message: 'Clase y sus sesiones eliminadas' });
    expect(sesionModel.deleteAndReorder).toHaveBeenCalledTimes(clase.Id_Sesion.length);
    const idRuta = clase._id.toString();
    clase.Id_Sesion.forEach(sesionId => {
      expect(sesionModel.deleteAndReorder).toHaveBeenCalledWith(
        db,
        sesionId,
        idRuta,
        clase.Id_Sesion
      );
    });
  });
});

describe('PUT /api/clases/:id', () => {
  it('404 → clase no existe', async () => {
    const res = await request(app)
      .put(`/api/clases/${new ObjectId()}`)
      .send({ Nombre:'Z' })
      .expect(500);
    expect(res.body).toEqual({ error: 'Error al actualizar la clase ' });
  });

  it('200 → actualiza todos los campos', async () => {
    const id = new ObjectId();
    await db.collection('Clase').insertOne({
      _id: id,
      Id_Sesion:[], 
      Id_Tutor: new ObjectId(),
      Nombre:'Old', 
      Tematica:['Programación'], 
      Descripcion:'D',
      Precio:new Double(5), 
      FechaInicio:new Date('2025-07-01'),
      FechaFin:new Date('2025-07-31'),
      Particular:false,
      ImagenPortada:new Binary(Buffer.from('imgA'), 0),
      FechaSubida:new Date('2025-01-01T00:00:00Z'),
      Plazas:new Int32(5)
    });

    const img = 'data:image/png;base64,'+Buffer.from('upd').toString('base64');
    const payload = {
      ArrayIdSesiones: [],
      Nombre:'New',
      Tematica:['Programación', 'JavaScript'],
      Descripcion:'ND',
      Precio:'9.5',
      FechaInicio:'2025-08-01',
      FechaFin:'2025-08-31',
      Particular:true,
      ImagenPortada: img,
      FechaSubida:'2025-09-01T00:00:00Z',
      Plazas:'12'
    };

    const res = await request(app)
      .put(`/api/clases/${id}`)
      .send(payload)
      .expect(200);

    expect(res.body._id.toString()).toBe(id.toString());
    expect(res.body.Nombre).toBe('New');
    expect(res.body.Plazas).toBe(12);
    expect(res.body.ImagenPortada).toBeDefined();
  });
});

describe('PUT /api/clases/sesion/:id/sesiones', () => {
  let claseId;
  beforeEach(async () => {
    // Crear una clase vacía
    const { insertedId } = await db.collection('Clase').insertOne({
      Id_Sesion: [],
      Id_Tutor: new ObjectId(),
      Nombre: 'TestClase',
      Tematica: ['Programación'],
      Descripcion: 'D',
      Precio: new Double(10),
      FechaInicio: new Date(),
      FechaFin: new Date(),
      Particular: false,
      ImagenPortada: null,
      FechaSubida: new Date(),
      Plazas: new Int32(5)
    });
    claseId = new ObjectId(insertedId);
  });

  it('200 → inserta sesiones y devuelve documentos completos', async () => {
    const sesiones = [
      { Parte:'1', Nombre:'S1', Fecha:new Date('2025-10-01'), Enlace:'https://meet.google.com/icp-rhjf-dqv', Duracion:'30' },
      { Parte:'2', Nombre:'S2', Fecha:new Date('2025-10-08'), Enlace:'https://meet.google.com/icp-rhjf-dqv', Duracion:'45' }
    ];

    const res = await request(app)
      .put(`/api/clases/sesion/${claseId}/sesiones`)
      .send({ sesiones })
      .expect(200);

    // Devuelve array con las mismas sesiones (con _id)
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(2);
    res.body.forEach(s => {
      expect(s).toHaveProperty('_id');
      expect(['S1','S2']).toContain(s.Nombre);
    });

    // Y la clase se actualiza
    const clase = await db.collection('Clase').findOne({ _id: new ObjectId(claseId) });
    expect(clase.Id_Sesion).toHaveLength(2);
    const returnedIds = res.body.map(s => s._id);
    expect(clase.Id_Sesion.map(id => id.toString()))
     .toEqual(expect.arrayContaining(returnedIds));
  });

  it('404 → clase no encontrada or updateSesiones.matchedCount===0', async () => {
    // Simular que no existe la clase
    jest.spyOn(clasesModel, 'updateSesiones').mockResolvedValueOnce({ matchedCount: 0 });
    const sesiones = [{ Parte:'1', Nombre:'X', Fecha:new Date('2025-10-01'), Enlace:'https://meet.google.com/icp-rhjf-dqv', Duracion:'10' }];

    const res = await request(app)
      .post(`/api/clases/sesion/${new ObjectId()}/sesiones`)
      .send({ sesiones })
      .expect(404);

    expect(res.body).toEqual({});
  });
});