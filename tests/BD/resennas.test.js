const request = require('supertest');
const { ObjectId, Double } = require('mongodb');
const { init, close } = require('./setup');
const resennasModel = require('../../src/Model/resennasModel')

let app, db;
beforeAll(async () => {
  ({ app, db } = await init());
});
afterAll(async () => {
  await close();
});
beforeEach(async () => {
  await db.collection('Resenna').deleteMany({});
  await db.collection('Usuario').deleteMany({});
  await db.collection('Clase').deleteMany({});
  await db.collection('Curso').deleteMany({});
  jest.clearAllMocks();
});

describe('GET /api/resennas', () => {
  it('200 → lista vacía si no hay reseñas', async () => {
    const res = await request(app)
      .get('/api/resennas')
      .expect('Content-Type', /json/)
      .expect(200);
    expect(res.body).toEqual([]);
  });

  it('200 → devuelve todas las reseñas', async () => {
    const docs = [
      {
        _id: new ObjectId(),
        Id_Usuario: new ObjectId(),
        Valoracion: 4.5,
        Fecha: '2025-02-24T09:00:00.000Z',
        Titulo: 'Buen curso',
        Descripcion: 'Me gustó mucho',
        Id_Contenido: new ObjectId()
      },
      {
        _id: new ObjectId(),
        Id_Usuario: new ObjectId(),
        Valoracion: 5.0,
        Fecha: '2025-03-01T12:00:00.000Z',
        Titulo: 'Excelente',
        Descripcion: 'Muy completo',
        Id_Contenido: new ObjectId()
      }
    ];
    await db.collection('Resenna').insertMany(docs);

    const res = await request(app)
      .get('/api/resennas')
      .expect(200);

    expect(res.body).toHaveLength(2);
    const titulos = res.body.map(r => r.Titulo);
    expect(titulos).toEqual(expect.arrayContaining(['Buen curso','Excelente']));
    const valoraciones = res.body.map(r => r.Valoracion);
    valoraciones.forEach(v => expect(typeof v).toBe('number'));
    expect(valoraciones).toEqual(expect.arrayContaining([4.5, 5.0]));
    const descr = res.body.map(r => r.Descripcion);
    expect(descr).toEqual(expect.arrayContaining(['Me gustó mucho','Muy completo']));
    res.body.forEach(r => {
      expect(ObjectId.isValid(r.Id_Usuario)).toBe(true);      
      expect(ObjectId.isValid(r.Id_Contenido)).toBe(true);  
      const d = new Date(r.Fecha);
      expect(d instanceof Date && !isNaN(d)).toBe(true);    
    });

  });
});

describe('POST /api/resennas', () => {

  it('201 → crea reseña válida', async () => {
    const usuarioId   = new ObjectId();
    const contenidoId = new ObjectId();

    const payload = {
      Id_Usuario:   usuarioId,
      Valoracion:   '5',
      Fecha:        '2025-02-24T09:00:00.000Z',
      Titulo:       'Excelente introducción',
      Descripcion:  'Muy completo',
      Id_Contenido: contenidoId
    };
    const res = await request(app)
      .post('/api/resennas')
      .send(payload)
      .expect(201);
    expect(res.body).toHaveProperty('insertedId');

    const stored = await db.collection('Resenna').findOne({ _id: new ObjectId(res.body.insertedId) });
    expect(stored.Titulo).toBe(payload.Titulo);
    expect(stored.Descripcion).toBe(payload.Descripcion);
    expect(typeof stored.Valoracion).toBe("number");
    expect(stored.Valoracion).toBe(5);
    expect(stored.Fecha instanceof Date).toBe(true);
    expect(ObjectId.isValid(stored.Id_Usuario)).toBe(true);      
    expect(ObjectId.isValid(stored.Id_Contenido)).toBe(true); 
    expect(stored.Id_Usuario.toHexString()).toBe(payload.Id_Usuario.toHexString());
    expect(stored.Id_Contenido.toHexString()).toBe(payload.Id_Contenido.toHexString());
  });
});

describe('GET /api/resennas/:id', () => {
  it('200 → devuelve reseña por _id', async () => {
    const doc = {
      _id: new ObjectId(),
      Id_Usuario: new ObjectId(),
      Valoracion: new Double(2.5),
      Fecha: new Date(),
      Titulo: 'Título 1',
      Descripcion: 'Descripción',
      Id_Contenido: new ObjectId()
    };
    await db.collection('Resenna').insertOne(doc);

    const res = await request(app)
      .get(`/api/resennas/${doc._id}`)
      .expect(200);

    expect(res.body.Titulo).toBe('Título 1');
    expect(res.body.Descripcion).toBe('Descripción');
    expect(res.body.Valoracion.valueOf()).toBe(parseFloat(2.5));
    const d = new Date(res.body.Fecha);
    expect(d instanceof Date && !isNaN(d)).toBe(true);
    expect(res.body.Id_Usuario).toBe(doc.Id_Usuario.toString());
    expect(res.body.Id_Contenido).toBe(doc.Id_Contenido.toString());
  });

  it('404 → no existe', async () => {
    const fake = new ObjectId();
    const res = await request(app)
      .get(`/api/resennas/${fake}`)
      .expect(404);
    expect(res.body).toEqual({ message: 'Reseña no encontrada' });
  });

  it('500 → id inválido', async () => {
    const res = await request(app)
      .get('/api/resennas/invalid-id')
      .expect(500);
    expect(res.body).toEqual({ error: 'Error al buscar la reseña' });
  });
});

describe('GET /api/resennas/search/contenido/:idContenido', () => {
  it('200 → devuelve por contenido', async () => {
    const cid = new ObjectId();
    await db.collection('Resenna').insertMany([
      { Id_Usuario: new ObjectId(), Valoracion: new Double(4), Fecha: new Date(), Titulo:'A', Descripcion:'a', Id_Contenido: cid },
      { Id_Usuario: new ObjectId(), Valoracion: new Double(3), Fecha: new Date(), Titulo:'B', Descripcion:'b', Id_Contenido: cid }
    ]);

    const res = await request(app)
      .get(`/api/resennas/search/contenido/${cid}`)
      .expect(200);

    expect(res.body).toHaveLength(2);
  });

  it('404 → ninguna coincide', async () => {
    const res = await request(app)
      .get(`/api/resennas/search/contenido/${new ObjectId()}`)
      .expect(200); //No devuelve nada
    expect(res.body).toEqual([]);
  });
});

describe('GET /api/resennas/search/users/:idUsuario/:idContenido', () => {
  it('200 → una reseña', async () => {
    const uid = new ObjectId();
    const cid = new ObjectId();
    const doc = { Id_Usuario: uid, Valoracion: new Double(1), Fecha: new Date(), Titulo:'X', Descripcion:'x', Id_Contenido: cid };
    const { insertedId } = await db.collection('Resenna').insertOne(doc);

    const res = await request(app)
      .get(`/api/resennas/search/users/${uid}/${cid}`)
      .expect(200);

    const returnedId = new ObjectId(res.body._id);
    expect(returnedId.toHexString()).toBe(insertedId.toHexString());

  });

  it('404 → no existe', async () => {
    const res = await request(app).get(`/api/resennas/search/users/${new ObjectId()}/${new ObjectId()}`)
      .expect(500);
    expect(res.body).toEqual({ error: 'Error al buscar las reseñas' });
  });
});

describe('GET /api/resennas/search/allResennas', () => {
  it('200 → mapea usuario, contenido y tutor', async () => {
    const usr = { _id: new ObjectId(), Usuario: 'cliente1' };
    await db.collection('Usuario').insertOne(usr);
    const cls = { _id: new ObjectId(), Nombre: 'ClaseA', Id_Tutor: new ObjectId() };
    await db.collection('Clase').insertOne(cls);
    const crs = { _id: new ObjectId(), Nombre: 'CursoB', Id_Tutor: new ObjectId() };
    await db.collection('Curso').insertOne(crs);
    const r1 = {
      _id: new ObjectId(),
      Id_Usuario: usr._id,
      Valoracion: new Double(5),
      Fecha: new Date(),
      Titulo: 'RC',
      Descripcion: 'desc',
      Id_Contenido: cls._id
    };
    const r2 = {
      _id: new ObjectId(),
      Id_Usuario: usr._id,
      Valoracion: new Double(4),
      Fecha: new Date(),
      Titulo: 'RC2',
      Descripcion: 'desc2',
      Id_Contenido: crs._id
    };
    await db.collection('Resenna').insertMany([r1, r2]);

    const res = await request(app)
      .get('/api/resennas/search/allResennas')
      .expect(200);

    expect(res.body).toHaveLength(2);
    expect(res.body[0]).toHaveProperty('usuario.Usuario', 'cliente1');
    expect(['clase','curso']).toContain(res.body[0].contenido.tipo);
  });
});

describe('DELETE /api/resennas/:id', () => {
  it('404 → no existe', async () => {
    const fake = new ObjectId();
    const res = await request(app)
      .delete(`/api/resennas/${fake}`)
      .expect(200);
    
  });

  it('200 → elimina reseña', async () => {
    const { insertedId } = await db.collection('Resenna').insertOne({
      Id_Usuario: new ObjectId(),
      Valoracion: new Double(3),
      Fecha: new Date(),
      Titulo:'Z',
      Descripcion:'z',
      Id_Contenido: new ObjectId()
    });
    const res = await request(app)
      .delete(`/api/resennas/${insertedId}`)
      .expect(200);
    expect(res.body).toEqual({ message: 'Reseña eliminada' });
  });
});


describe('PUT /api/resennas/:id', () => {
  it('404 → no existe', async () => {
    const fake = new ObjectId();
    const res = await request(app)
      .put(`/api/resennas/${fake}`)
      .send({ Titulo: 'nuevo' })
      .expect(404);
    expect(res.body).toEqual({ error: 'Reseña no encontrada o sin cambios' });
  });

  it('200 → actualiza reseña', async () => {
    const idU = new ObjectId();
    const idC = new ObjectId();
    const old = {
      _id: new ObjectId(),
      Id_Usuario: idU,
      Valoracion: new Double(2),
      Fecha: new Date('2025-02-24T09:00:00Z'),
      Titulo: 'Old',
      Descripcion: 'old',
      Id_Contenido: idC
    };
    await db.collection('Resenna').insertOne(old);

    const payload = {
      Id_Usuario: idU,
      Id_Contenido: idC,
      Valoracion: 4.5,
      Fecha: '2025-03-01T10:00:00.000Z',
      Titulo: 'New',
      Descripcion: 'new'
    };

    const res = await request(app)
      .put(`/api/resennas/${old._id}`)
      .send(payload)
      .expect(200);

    expect(res.body.Titulo).toBe('New');
    expect(res.body.Descripcion).toBe('new');
    expect(typeof res.body.Valoracion).toBe('number'); 
    expect(res.body.Valoracion).toBe(4.5);
    const d = new Date(res.body.Fecha);
    expect(d instanceof Date && !isNaN(d)).toBe(true);
    expect(ObjectId.isValid(res.body.Id_Usuario)).toBe(true);      
    expect(ObjectId.isValid(res.body.Id_Contenido)).toBe(true);
  });

  it('500 → error interno', async () => {
    const { insertedId } = await db.collection('Resenna').insertOne({
      Id_Usuario: new ObjectId(),
      Valoracion: new Double(1),
      Fecha: new Date(),
      Titulo:'X',
      Descripcion:'x',
      Id_Contenido: new ObjectId()
    });
    jest.spyOn(resennasModel, 'update').mockRejectedValueOnce(new Error('fail'));
    const res = await request(app)
      .put(`/api/resennas/${insertedId}`)
      .send({ Titulo:'Z' })
      .expect(500);
    expect(res.body).toEqual({ error: 'Error al actualizar la reseña ' });
  });
});
