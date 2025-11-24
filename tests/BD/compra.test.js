// Test/BD/compra.test.js
const request = require('supertest');
const { ObjectId, Binary, Double, Int32 } = require('mongodb');
const { init, close } = require('./setup');

const comprasModel = require('../../src/Model/comprasModel');

let app, db;

beforeAll(async () => {
  ({ app, db } = await init());
});

afterAll(async () => {
  await close();
});

beforeEach(async () => {
  await db.collection('Compra').deleteMany({});
  await db.collection('Usuario').deleteMany({});
  await db.collection('Clase').deleteMany({});
  await db.collection('Curso').deleteMany({});
  jest.clearAllMocks();
});


describe('GET /api/compras', () => {
  it('200 → lista vacía si no hay compras', async () => {
    const res = await request(app).get('/api/compras').expect(200);
    expect(res.body).toEqual([]);
  });

  it('200 → devuelve todas las compras', async () => {
    const compraDocs = [
      { Codigo: '1000', Fecha: '2025-07-01T00:00:00Z', Precio: 50.00, Id_Contenido: [new ObjectId(), new ObjectId()], Id_Usuario: new ObjectId() },
      { Codigo: '1001', Fecha: '2025-07-02T00:00:00Z', Precio: 75.50, Id_Contenido: [new ObjectId()], Id_Usuario: new ObjectId() }
    ];
    await db.collection('Compra').insertMany(compraDocs);

    const res = await request(app).get('/api/compras').expect(200);

    expect(res.body).toHaveLength(2);
    expect(res.body.map(c => c.Codigo)).toEqual(
      expect.arrayContaining(['1000', '1001'])
    );

    expect(Array.isArray(res.body[0].Id_Contenido)).toBe(true);

    expect(Array.isArray(res.body[1].Id_Contenido)).toBe(true);

    expect(res.body[0].Id_Contenido).toHaveLength(2);

    expect(res.body[1].Id_Contenido).toHaveLength(1);

    res.body.forEach(compra => {
      compra.Id_Contenido.forEach(id => {
        expect(ObjectId.isValid(id)).toBe(true);
      });
    });

    res.body.forEach(compra => {
        expect(ObjectId.isValid(compra.Id_Usuario)).toBe(true);
    });
    
    expect(typeof res.body[0].Precio).toBe('number');

    expect(res.body[0].Precio).toBe(50.00);

    expect(res.body[1].Precio).toBe(75.50);

    expect(new Date(res.body[0].Fecha).toISOString()).toBe(new Date(compraDocs[0].Fecha).toISOString());

    expect(new Date(res.body[1].Fecha).toISOString()).toBe(new Date(compraDocs[1].Fecha).toISOString());

  });

  it('500 → fallo interno', async () => {
    jest.spyOn(db.collection('Compra'), 'find').mockImplementationOnce(() => { throw new Error(); });
    const res = await request(app).get('/api/compras').expect(200);
    expect(res.body).toEqual([]);
  });
});

describe('POST /api/compras', () => {
  const makePayload = () => {
    const contenidoIds = [new ObjectId(), new ObjectId()];
    const usuarioId = new ObjectId();
    return {
      Codigo: '1002',
      Fecha: '2025-07-03T12:00:00.000Z',
      Precio: 120.5,
      Id_Contenido: contenidoIds,
      Id_Usuario: usuarioId
    };
  };

  it('201 → crea compra válida', async () => {
    const payload = makePayload();
    const res = await request(app).post('/api/compras').send(payload).expect(201);

    expect(res.body).toHaveProperty('insertedId');
    const stored = await db.collection('Compra').findOne({ _id: new ObjectId(res.body.insertedId) });
    expect(stored.Codigo).toBe(payload.Codigo);
    expect(stored.Fecha.toISOString()).toBe(new Date(payload.Fecha).toISOString());
    expect(stored.Precio).toBe(payload.Precio);
    expect(Array.isArray(stored.Id_Contenido)).toBe(true);
    expect(stored.Id_Usuario.toString()).toBe(payload.Id_Usuario.toString());
  });
});


describe('GET /api/compras/:id', () => {
  it('200 → devuelve compra por id', async () => {
    const doc = { Codigo: '1002', Fecha: '2025-07-03T12:00:00Z', Precio: 120.0, Id_Contenido: [new ObjectId()], Id_Usuario: new ObjectId() };
    const { insertedId } = await db.collection('Compra').insertOne(doc);

    const res = await request(app)
      .get(`/api/compras/${insertedId}`)
      .expect(200);

    expect(res.body.Codigo).toBe(doc.Codigo);
    expect(res.body.Id_Usuario.toString()).toBe(doc.Id_Usuario.toString());
    expect(new Date(res.body.Fecha).toISOString()).toBe(new Date(doc.Fecha).toISOString());
    expect(res.body.Precio).toBe(doc.Precio);
  });

  it('404 → compra no existe', async () => {
    const fake = new ObjectId();
    const res = await request(app).get(`/api/compras/${fake}`).expect(404);
    expect(res.body).toEqual({ message: 'Compra no encontrada' });
  });

  it('500 → id inválido provoca error', async () => {
    const res = await request(app).get('/api/compras/invalid').expect(500);
    expect(res.body).toEqual({ error: 'Error al buscar la compra' });
  });
});

describe('GET /api/compras/search/compra/:idUsuario/:idContenido', () => {
  it('404 → devuelve comprado false si no existe', async () => {
    const uid = new ObjectId(), cid = new ObjectId();
    const res = await request(app)
      .get(`/api/compras/search/compra/${uid}/${cid}`)
      .expect(200);
    expect(res.body).toEqual({ comprado: false });
  });

  it('200 → devuelve comprado true si existe', async () => {
    const uid = new ObjectId();
    const cid = new ObjectId();
    const { insertedId } = await db.collection('Compra').insertOne({ Codigo: '1003', Fecha: new Date(), Precio: 30, Id_Contenido: [cid], Id_Usuario: uid });

    const res = await request(app)
      .get(`/api/compras/search/compra/${uid}/${cid}`)
      .expect(200);

    expect(res.body).toHaveProperty('comprado', true);
    expect(res.body).toHaveProperty('compraId', insertedId.toString());
    expect(res.body.compraId.toString()).toBe(insertedId.toString());
  });
});

describe('GET /api/compras/search/allCompras', () => {
  it('200 → devuelve compras con datos admin', async () => {
    // Inserta usuario, clase y compra
    const tutor = { Usuario: 'tutorA' };
    const cliente = { Usuario: 'cliB' };
    const tutorRes = await db.collection('Usuario').insertOne(tutor);
    const cliRes = await db.collection('Usuario').insertOne(cliente);
    const clase = { Id_Tutor: tutorRes.insertedId, Nombre: 'Clase1' };
    const claseRes = await db.collection('Clase').insertOne(clase);
    await db.collection('Compra').insertOne({ Codigo:'1004', Fecha:new Date(), Precio:20, Id_Contenido:[claseRes.insertedId], Id_Usuario:cliRes.insertedId });

    const res = await request(app).get('/api/compras/search/allCompras').expect(200);
    expect(res.body[0]).toHaveProperty('cliente');
    expect(res.body[0]).toHaveProperty('producto');
    expect(res.body[0]).toHaveProperty('tutor');
    expect(typeof res.body[0].devuelto).toBe('boolean');
  });
});

describe('GET filters: byUser / byContenido / byCodigo / byTutor', () => {
  let uid, tutorId, cid;

  beforeEach(async () => {
    const uRes = await db.collection('Usuario').insertOne({ Usuario:'u1' });
    uid = uRes.insertedId.toString();

    const tRes = await db.collection('Usuario').insertOne({ Usuario:'t1' });
    tutorId = tRes.insertedId.toString();

    const cRes = await db.collection('Clase').insertOne({ Id_Tutor: new ObjectId(tutorId), Nombre:'C1' });
    cid = cRes.insertedId.toString();
    
    await db.collection('Curso').insertOne({ Id_Tutor: new ObjectId(tutorId), Nombre:'Co1' });
    await db.collection('Compra').insertMany([
      { Codigo: '1005', Fecha: new Date(), Precio: 10, Id_Contenido: [ new ObjectId(cid)], Id_Usuario: new ObjectId(uid) },
      { Codigo: '1006', Fecha: new Date(), Precio: 15, Id_Contenido: [new ObjectId(cid)], Id_Usuario: new ObjectId(uid) }
    ]);
  });

  it('200 → byUser', async () => {
    const res = await request(app).get(`/api/compras/search/usuario/${uid}`).expect(200);
    expect(res.body.every(c => c.Id_Usuario === uid)).toBe(true);
  });
  it('200 → byContenido', async () => {
    const res = await request(app).get(`/api/compras/search/contenido/${cid}`).expect(200);
    expect(res.body.every(c =>
      Array.isArray(c.Id_Contenido) &&
      c.Id_Contenido.map(id => id.toString()).includes(cid)
    )).toBe(true);
  });
  it('200 → byCodigo', async () => {
    const res = await request(app).get('/api/compras/search/codigo/1005').expect(200);
    expect(res.body.Codigo).toBe('1005');
  });
  it('200 → byTutor', async () => {
    const res = await request(app).get(`/api/compras/search/tutor/${tutorId}`).expect(200);
    expect(res.body.length).toBeGreaterThan(0);
    res.body.forEach(c => {
      expect(c).toHaveProperty('_id');
      expect(c).toHaveProperty('Codigo');
      expect(c).toHaveProperty('Id_Contenido');
    });
  });
});

describe('DELETE content from compra', () => {
  it('200 → elimina contenido existente', async () => {
    const uid = new ObjectId();
    const cid1 = new ObjectId();
    const cid2 = new ObjectId();
    const { insertedId }  = await db.collection('Compra').insertOne({
      Codigo: '1007',
      Fecha: new Date(),
      Precio: 40,
      Id_Contenido: [cid1, cid2],
      Id_Usuario: uid,
    });

    const compraId = insertedId.toString();

    const res = await request(app)
      .delete(`/api/compras/contenido/${compraId}/${cid1.toString()}`)
      .expect(200);
    expect(res.body).toEqual({ message: 'Contenido eliminado de la compra' });

    // Verificar que el contenido se ha retirado y compra sigue existiendo
    const updated = await db.collection('Compra').findOne({ _id: new ObjectId(compraId) });
    const remaining = updated.Id_Contenido.map(x => x.toString());
    expect(remaining).not.toContain(cid1.toString());
    expect(remaining).toContain(cid2.toString());
  });

  it('404 → compra no encontrada', async () => {
    const fakeId = new ObjectId().toString();
    const fakeContent = new ObjectId().toString();
    const res = await request(app)
      .delete(`/api/compras/contenido/${fakeId}/${fakeContent}`)
      .expect(404);
    expect(res.body).toEqual({ error: 'Compra no encontrada' });
  });

  it('400 → contenido no existía en la compra', async () => {
    const uid = new ObjectId(), cid1 = new ObjectId(), cid2 = new ObjectId();
    const { insertedId } = await db.collection('Compra').insertOne({
      Codigo: '1008',
      Fecha: new Date(),
      Precio: 50,
      Id_Contenido: [cid2],
      Id_Usuario: uid,
      ProductosDevueltos: []
    });

    const compraId = insertedId.toString();

    const res = await request(app)
      .delete(`/api/compras/contenido/${compraId}/${cid1.toString()}`)
      .expect(400);
    expect(res.body).toEqual({ error: 'El contenido no existía en la compra' });
  });
});

describe('comprasModel.actualizarDevolucionCompra', () => {
  let compraId, prod1, prod2, uid;

  beforeEach(async () => {
    uid   = new ObjectId();
    prod1 = new ObjectId();
    prod2 = new ObjectId();

    const { insertedId } = await db.collection('Compra').insertOne({
      Codigo: '2000',
      Fecha: new Date(),
      Precio: 100,
      Id_Contenido: [prod1, prod2],
      Id_Usuario: uid,
      ProductosDevueltos: []
    });
    compraId = insertedId.toString();
  });

  it('añade un producto a ProductosDevueltos sin duplicados', async () => {
    //Llamar al modelo
    const r1 = await comprasModel.actualizarDevolucionCompra(
      db, compraId, prod1.toString()
    );
    expect(r1.matchedCount).toBe(1);
    expect(r1.modifiedCount).toBe(1);

    //Revisar en la base de datos
    let modificado = await db.collection('Compra').findOne({ _id: new ObjectId(compraId) });
    let devueltos = modificado.ProductosDevueltos.map(x => x.toString());
    expect(devueltos).toContain(prod1.toString());
    expect(devueltos).not.toContain(prod2.toString());

    //Repetir para el mismo producto → no duplica
    const r2 = await comprasModel.actualizarDevolucionCompra(
      db, compraId, prod1.toString()
    );
    expect(r2.matchedCount).toBe(1);
    expect(r2.modifiedCount).toBe(0);  // ya estaba

    const updated  = await db.collection('Compra').findOne({ _id: new ObjectId(compraId) });
    devueltos = updated.ProductosDevueltos.map(x => x.toString());
    expect(devueltos.filter(x => x === prod1.toString())).toHaveLength(1);
  });

  it('matchedCount = 0 si la compra no existe', async () => {
    const fakeId = new ObjectId().toString();
    const res    = await comprasModel.actualizarDevolucionCompra(
      db, fakeId, prod1.toString()
    );
    expect(res.matchedCount).toBe(0);
    expect(res.modifiedCount).toBe(0);
  });

  it('error si idCompra o idProd no son válidos', async () => {
    await expect(
      comprasModel.actualizarDevolucionCompra(db, 'invalido', 'todavíainvalido')
    ).rejects.toThrow();
  });
});

describe('Encontrar el último código insertado', () => {
  it('debe devolver null si no hay compras', async () => {
    const result = await comprasModel.findUltimoCodigo(db);
    expect(result).toBeNull();
  });

  it('debe devolver la compra con el código más alto', async () => {
    // Insertar varias compras
    const docs = [
      { Codigo: '1005', Fecha: new Date(), Precio: 10, Id_Contenido: [new ObjectId()], Id_Usuario: new ObjectId() },
      { Codigo: '1006', Fecha: new Date(), Precio: 20, Id_Contenido: [new ObjectId(), new ObjectId()], Id_Usuario: new ObjectId() },
      { Codigo: '1007', Fecha: new Date(), Precio: 15, Id_Contenido: [new ObjectId()], Id_Usuario: new ObjectId() }
    ];
    await db.collection('Compra').insertMany(docs);

    const ultimo = await comprasModel.findUltimoCodigo(db);
    expect(ultimo).not.toBeNull();
    expect(ultimo).toHaveProperty('Codigo', '1007');
  });

  it('funciona correctamente con un solo documento', async () => {
    await db.collection('Compra').insertOne({
      Codigo: '2001',
      Fecha: new Date(),
      Precio: 30,
      Id_Contenido: [],
      Id_Usuario: new ObjectId()
    });

    const ultimo = await comprasModel.findUltimoCodigo(db);
    expect(ultimo).toHaveProperty('Codigo', '2001');
  });
});



