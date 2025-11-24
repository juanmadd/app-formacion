// tests/mensajes.test.js
const request = require('supertest');
const { ObjectId, Binary } = require('mongodb');
const { init, close } = require('./setup');

let app, db;

beforeAll(async () => {
  ({ app, db } = await init());
});

afterAll(async () => {
  await close();
});

beforeEach(async () => {
  // Limpiar colecciones
  await db.collection('Mensaje').deleteMany({});
  await db.collection('Usuario').deleteMany({});
  jest.clearAllMocks();
});


describe('GET /api/mensajes', () => {
    it('200 → lista vacía si no hay mensajes', async () => {
      const res = await request(app)
        .get('/api/mensajes')
        .expect('Content-Type', /json/)
        .expect(200);
      expect(res.body).toEqual([]);
    });

    it('200 → devuelve todos los mensajes', async () => {
      const fileBin = Binary.createFromBase64(Buffer.from('hello').toString('base64'), 0);
      const msg1 = { Id_Remitente: new ObjectId(), Asunto:'A', Contenido:'C', ArchivoAdjunto:null, Fecha:new Date() };
      const msg2 = { Id_Remitente: new ObjectId(), Asunto:'B', Contenido:'D', ArchivoAdjunto: {data: fileBin,contentType: 'text/plain', filename: 'hola.txt'}, Fecha:new Date() };
      await db.collection('Mensaje').insertMany([msg1, msg2]);

      const res = await request(app)
        .get('/api/mensajes')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(res.body).toHaveLength(2);
      expect(res.body.map(m => m.Asunto)).toEqual(expect.arrayContaining(['A','B']));
      expect(res.body.map(m => m.Contenido)).toEqual(expect.arrayContaining(['C','D']));
      res.body.forEach(m => {
        expect(ObjectId.isValid(m.Id_Remitente)).toBe(true);
      });
      res.body.forEach(m => {
        expect(new Date(m.Fecha).toString()).not.toBe('Invalid Date');
      }); 
      expect(res.body[0].ArchivoAdjunto).toBeNull();
      expect(res.body[1].ArchivoAdjunto).toHaveProperty('filename', 'hola.txt');
      expect(res.body[1].ArchivoAdjunto).toHaveProperty('contentType', 'text/plain');
      // el campo data llega como base64 string
      expect(typeof res.body[1].ArchivoAdjunto.data).toBe('string');
      expect(res.body[1].ArchivoAdjunto.data.startsWith('aGVsbG8='))  // "hello" en base64
        .toBe(true); 
      });
});

describe('POST /api/mensajes', () => {
    it('201 → crea mensaje sin archivo', async () => {
      // Insertar dos usuarios como destinatarios
      const u1 = (await db.collection('Usuario').insertOne({ Usuario:'u1', Id_Mensaje:[] })).insertedId;
      const u2 = (await db.collection('Usuario').insertOne({ Usuario:'u2', Id_Mensaje:[] })).insertedId;

      const payload = {
        Remitente: new ObjectId(),                      
        Destinatarios: JSON.stringify([u1, u2]), 
        Asunto: 'Hola',
        Contenido: 'Contenido test'
      };

      const res = await request(app)
        .post('/api/mensajes')
        .send(payload)
        .expect('Content-Type', /json/)
        .expect(201);
      expect(res.body).toHaveProperty('insertedId');

      // Comprobar que el mensaje existe
      const msg = await db.collection('Mensaje').findOne({ _id: new ObjectId(res.body.insertedId) });
      expect(msg.Asunto).toBe('Hola');
      expect(msg.Contenido).toBe('Contenido test');
      
      // Comprobar que los usuarios tienen el mensaje en su Id_Mensaje
      const u1doc = await db.collection('Usuario').findOne({ _id: u1 });
      expect(u1doc.Id_Mensaje.map(id => id.toString())).toContain(res.body.insertedId);
    });

    it('201 → crea mensaje con archivo adjunto', async () => {
      // Insertar un usuario como destinatario
      const u = (await db.collection('Usuario').insertOne({ Usuario:'dest', Id_Mensaje:[] })).insertedId;

      // Montar la petición multipart
      const res = await request(app)
        .post('/api/mensajes')
        .field('Remitente', new ObjectId().toString())
        .field('Destinatarios', JSON.stringify([u.toString()]))
        .field('Asunto', 'Con archivo')
        .field('Contenido', 'Texto')
        // Usamos un Buffer y le damos nombre y tipo
        .attach('Archivo', Buffer.from('ABC'), {
          filename: 'test.txt',
          contentType: 'text/plain'
        })
        .expect('Content-Type', /json/)
        .expect(201);

      expect(res.body).toHaveProperty('insertedId');

      // Comprobar que el mensaje en la BD tiene el archivo guardado
      const msg = await db.collection('Mensaje')
        .findOne({ _id: new ObjectId(res.body.insertedId) });

      expect(msg.ArchivoAdjunto).toBeDefined();
      expect(msg.ArchivoAdjunto.filename).toBe('test.txt');
      expect(msg.ArchivoAdjunto.contentType).toBe('text/plain');
    });

    it('400 → payload inválido', async () => {
      const res = await request(app)
        .post('/api/mensajes')
        .send({ foo: 'bar' })
        .expect(400);
      expect(res.body).toEqual({ error: 'Error al crear el mensaje' });
    });
});

describe('GET /api/mensajes/:id', () => {
    it('200 → devuelve mensaje con remitente y destinatarios', async () => {
      // Crear dos usuarios
      const remit = (await db.collection('Usuario').insertOne({ Usuario:'rem', Id_Mensaje:[] })).insertedId;
      const dest = (await db.collection('Usuario').insertOne({ Usuario:'des', Id_Mensaje:[] })).insertedId;
      // Crear el mensaje
      const { insertedId: mid } = await db.collection('Mensaje').insertOne({
        Id_Remitente: remit,
        Asunto: 'X',
        Contenido: 'Y',
        ArchivoAdjunto: null,
        Fecha: new Date()
      });
      // Enlazar al usuario destinatario
      await db.collection('Usuario').updateOne(
        { _id: dest },
        { $push: { Id_Mensaje: mid } }
      );

      const res = await request(app)
        .get(`/api/mensajes/${mid}`)
        .expect(200);
      expect(res.body).toEqual(expect.objectContaining({
        _id: mid.toString(),
        Id_Remitente: remit.toString(),
        Asunto: 'X',
        Contenido: 'Y',
        ArchivoAdjunto: null,
        Fecha: res.body.Fecha
      }));
    });

    it('404 → no existe', async () => {
      await request(app)
        .get(`/api/mensajes/${new ObjectId()}`)
        .expect(404, { message: 'Mensaje no encontrado' });
    });

    it('500 → id inválido', async () => {
      await request(app)
        .get('/api/mensajes/invalid-id')
        .expect(500, { error: 'Error al buscar el mensaje' });
    });
});


describe('GET /api/mensajes/:id/archivo', () => {
    it('200 → descarga archivo si existe', async () => {
      const rem = (await db.collection('Usuario').insertOne({ Usuario:'r', Id_Mensaje:[] })).insertedId;
      const fileBin = Binary.createFromBase64(Buffer.from('OK').toString('base64'), 0);
      const { insertedId: mid } = await db.collection('Mensaje').insertOne({
        Id_Remitente: rem,
        Asunto:'A', Contenido:'C', Fecha:new Date(),
        ArchivoAdjunto: { data:fileBin, contentType:'text/plain', filename:'f.txt' }
      });

      const res = await request(app)
        .get(`/api/mensajes/${mid}/archivo`)
        .expect('Content-Type', /plain/)
        .expect('Content-Disposition', /filename="f.txt"/)
        .expect(200);
      expect(res.text).toBe('OK');
    });

    it('404 → sin archivo', async () => {
      const rem = (await db.collection('Usuario').insertOne({ Usuario:'r2', Id_Mensaje:[] })).insertedId;
      const { insertedId: mid } = await db.collection('Mensaje').insertOne({
        Id_Remitente: rem,
        Asunto:'A', Contenido:'C', Fecha:new Date(),
        ArchivoAdjunto: null
      });
      await request(app)
        .get(`/api/mensajes/${mid}/archivo`)
        .expect(404, 'Sin archivo');
    });
});

describe('GET recibidos enviados y nuevos', () => {
  
  it('GET api/mensajes/search/recibidos/:id → mensajes recibidos', async () => {
    let u1, u2, m1, m2;

    u1 = (await db.collection('Usuario').insertOne({ Usuario:'u1', Id_Mensaje:[] })).insertedId;
    u2 = (await db.collection('Usuario').insertOne({ Usuario:'u2', Id_Mensaje:[] })).insertedId;
    // msg1 de u2 a u1
    m1 = (await db.collection('Mensaje').insertOne({
      Id_Remitente: u2, Asunto:'uno', Contenido:'...', Fecha:new Date('2025-01-01'),
      ArchivoAdjunto:null
    })).insertedId;
    await db.collection('Usuario').updateOne({ _id:u1 }, { $push:{ Id_Mensaje: m1 } });
    // msg2 de u1 a u2
    m2 = (await db.collection('Mensaje').insertOne({
      Id_Remitente: u1, Asunto:'dos', Contenido:'...', Fecha:new Date(),
      ArchivoAdjunto:null
    })).insertedId;
    await db.collection('Usuario').updateOne({ _id:u2 }, { $push:{ Id_Mensaje: m2 } });

    const res = await request(app)
        .get(`/api/mensajes/search/recibidos/${u1}`)
        .expect(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].Asunto).toBe('uno');
  });

  it('GET api/mensajes/search/enviados/:id → mensajes enviados', async () => {
    let u1, u2, m1, m2;

    u1 = (await db.collection('Usuario').insertOne({ Usuario:'u1', Id_Mensaje:[] })).insertedId;
    u2 = (await db.collection('Usuario').insertOne({ Usuario:'u2', Id_Mensaje:[] })).insertedId;
    // msg1 de u2 a u1
    m1 = (await db.collection('Mensaje').insertOne({
      Id_Remitente: u2, Asunto:'uno', Contenido:'...', Fecha:new Date('2025-01-01'),
      ArchivoAdjunto:null
    })).insertedId;
    await db.collection('Usuario').updateOne({ _id:u1 }, { $push:{ Id_Mensaje: m1 } });
    // msg2 de u1 a u2
    m2 = (await db.collection('Mensaje').insertOne({
      Id_Remitente: u1, Asunto:'dos', Contenido:'...', Fecha:new Date(),
      ArchivoAdjunto:null
    })).insertedId;
    await db.collection('Usuario').updateOne({ _id:u2 }, { $push:{ Id_Mensaje: m2 } });

    const res = await request(app)
        .get(`/api/mensajes/search/enviados/${u1}`)
        .expect(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].Asunto).toBe('dos');
  });

  it('GET api/mensajes/nuevos/:id?since=... → mensajes nuevos', async () => {
    let u1, u2, m1, m2;

    u1 = (await db.collection('Usuario').insertOne({ Usuario:'u1', Id_Mensaje:[] })).insertedId;
    u2 = (await db.collection('Usuario').insertOne({ Usuario:'u2', Id_Mensaje:[] })).insertedId;
    // msg1 de u2 a u1
    m1 = (await db.collection('Mensaje').insertOne({
      Id_Remitente: u2, Asunto:'uno', Contenido:'...', Fecha:new Date('2025-01-01'),
      ArchivoAdjunto:null
    })).insertedId;
    await db.collection('Usuario').updateOne({ _id:u1 }, { $push:{ Id_Mensaje: m1 } });
    // msg2 de u1 a u2
    m2 = (await db.collection('Mensaje').insertOne({
      Id_Remitente: u1, Asunto:'dos', Contenido:'...', Fecha:new Date(),
      ArchivoAdjunto:null
    })).insertedId;
    await db.collection('Usuario').updateOne({ _id:u2 }, { $push:{ Id_Mensaje: m2 } });

    const since = encodeURIComponent('2025-01-02T00:00:00.000Z');
    const res = await request(app)
        .get(`/api/mensajes/nuevos/${u1}?since=${since}`)
        .expect(200);
    expect(res.body).toEqual([]);
  });

  it('400 → faltan params en nuevos', async () => {
    let u1, u2, m1, m2;

    u1 = (await db.collection('Usuario').insertOne({ Usuario:'u1', Id_Mensaje:[] })).insertedId;
    u2 = (await db.collection('Usuario').insertOne({ Usuario:'u2', Id_Mensaje:[] })).insertedId;
    // msg1 de u2 a u1
    m1 = (await db.collection('Mensaje').insertOne({
      Id_Remitente: u2, Asunto:'uno', Contenido:'...', Fecha:new Date('2025-01-01'),
      ArchivoAdjunto:null
    })).insertedId;
    await db.collection('Usuario').updateOne({ _id:u1 }, { $push:{ Id_Mensaje: m1 } });
    // msg2 de u1 a u2
    m2 = (await db.collection('Mensaje').insertOne({
      Id_Remitente: u1, Asunto:'dos', Contenido:'...', Fecha:new Date(),
      ArchivoAdjunto:null
    })).insertedId;
    await db.collection('Usuario').updateOne({ _id:u2 }, { $push:{ Id_Mensaje: m2 } });

    await request(app)
        .get(`/api/mensajes/nuevos/${u1}`)
        .expect(400, { error: 'Falta parámetro since' });
    await request(app)
        .get(`/api/mensajes/nuevos/${u1}?since=foo`)
        .expect(400, { error: 'Fecha inválida' });
  });
});
  

describe('DELETE /api/mensajes/:id', () => {
    it('200 → elimina mensaje existente', async () => {
      const mid = (await db.collection('Mensaje').insertOne({
        Id_Remitente: new ObjectId(), Asunto:'X', Contenido:'Y', Fecha:new Date()
      })).insertedId;

      const res = await request(app)
        .delete(`/api/mensajes/${mid}`)
        .expect(200, { message: 'Mensaje eliminado' });

      const encontrado = await db.collection('Mensaje').findOne({_id: mid});

      expect(encontrado).toBeNull();
    });

    it('200 → no existe', async () => {
      await request(app)
        .delete(`/api/mensajes/${new ObjectId()}`)
        .expect(404, { message: 'Mensaje no encontrado' });
    });
});

