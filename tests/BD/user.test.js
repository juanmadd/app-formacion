// Test/BD/users.test.js
const request = require('supertest');
const bcrypt  = require('bcrypt');
const { ObjectId, Binary } = require('mongodb');
const { init, close } = require('./setup');
const userModel = require('../../src/Model/userModel');
const mensajesModel = require('../../src/Model/mensajesModel');
const resennasModel = require('../../src/Model/resennasModel');
const clasesModel = require('../../src/Model/clasesModel');
const cursosModel = require('../../src/Model/cursosModel');


let app, db;

beforeAll(async () => {
  ({ app, db } = await init());
});

afterAll(async () => {
  await close();
});

beforeEach(async () => {
  // Limpiar la colección antes de cada test
  await db.collection('Usuario').deleteMany({});
  jest.clearAllMocks();
});

//Get All
describe('GET  /api/users', () => {
  it('200 → lista vacía si no hay usuarios', async () => {
    const res = await request(app)
      .get('/api/users')
      .expect('Content-Type', /json/)
      .expect(200);
    expect(res.body).toEqual([]);
  });

  const defaultImageBase64 = "data:image/png;base64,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";
  const imagenBinary = Binary.createFromBase64(defaultImageBase64, 0);

  it('200 → devuelve todos los usuarios sin filtro', async () => {

    const passHash = await bcrypt.hash('pass1234', 10);
    const nacimiento = new Date('1990-05-20T00:00:00.000Z');
    const creacion   = new Date('2025-07-06T15:30:00.000Z');
    
    // Insertar 3 usuarios
    const docs = [
      {
        _id: new ObjectId('67bde491368cc85a96d97b11'),
        Id_Mensaje: [],
        Nombre: 'Ana',
        Apellidos: 'García',
        Usuario: 'anaGarcia99',
        Contrasenna: passHash,
        Correo: 'ana@example.com',
        FechaNacimiento: nacimiento,
        Tipo: 'Cliente',
        ImagenPerfil: imagenBinary,
        FechaCreacion: creacion,
        Tematicas: ['JavaScript','Programación']
      },
      {
        _id: new ObjectId('67bde491368cc85a96d97b12'),
        Id_Mensaje: [],
        Nombre: 'Luis',
        Apellidos: 'Pérez',
        Usuario: 'luisP',
        Contrasenna: passHash,
        Correo: 'luis@example.com',
        FechaNacimiento: nacimiento,
        Tipo: 'Tutor',
        ImagenPerfil: imagenBinary,
        FechaCreacion: creacion,
        Tematicas: ['Python']
      },
      {
        _id: new ObjectId('67bde491368cc85a96d97b13'),
        Id_Mensaje: [],
        Nombre: 'Marta',
        Apellidos: 'López',
        Usuario: 'martaL',
        Contrasenna: passHash,
        Correo: 'marta@example.com',
        FechaNacimiento: nacimiento,
        Tipo: 'Cliente',
        ImagenPerfil: imagenBinary,
        FechaCreacion: creacion,
        Tematicas: ['JavaScript','Python']
      }
    ];

    await db.collection('Usuario').insertMany(docs);

    const res = await request(app)
      .get('/api/users')
      .expect(200);

    expect(res.body).toHaveLength(3);

    
    res.body.forEach((u, i) => {
      const original = docs[i];
      expect(u._id).toBe(original._id.toHexString());
      expect(Array.isArray(u.Id_Mensaje)).toBe(true);
      expect(u.Id_Mensaje).toEqual([]);
      expect(u.Nombre).toBe(original.Nombre);
      expect(u.Apellidos).toBe(original.Apellidos);
      expect(u.Usuario).toBe(original.Usuario);
      expect(u.Correo).toBe(original.Correo);
      expect(typeof u.FechaNacimiento).toBe('string');
      expect(!isNaN(Date.parse(u.FechaNacimiento))).toBe(true);
      expect(typeof u.FechaCreacion).toBe('string');
      expect(!isNaN(Date.parse(u.FechaCreacion))).toBe(true);
      expect(typeof u.ImagenPerfil).toBe('string');
      expect(u.ImagenPerfil.startsWith('dataimage/pngbase64')).toBe(true);
      expect(Array.isArray(u.Tematicas)).toBe(true);
      expect(u.Tematicas).toEqual(original.Tematicas);
    });  
  });

  it('200 → filtra por ?Tipo=Tutor', async () => {
    const passHash = await bcrypt.hash('pass1234', 10);
    const nacimiento = new Date('1990-05-20T00:00:00.000Z');
    const creacion   = new Date('2025-07-06T15:30:00.000Z');
    const docs = [
      {
        _id: new ObjectId('67bde491368cc85a96d97b11'),
        Id_Mensaje: [],
        Nombre: 'Ana',
        Apellidos: 'García',
        Usuario: 'anaGarcia99',
        Contrasenna: passHash,
        Correo: 'ana@example.com',
        FechaNacimiento: nacimiento,
        Tipo: 'Cliente',
        ImagenPerfil: imagenBinary,
        FechaCreacion: creacion,
        Tematicas: ['JavaScript','Programación']
      },
      {
        _id: new ObjectId('67bde491368cc85a96d97b12'),
        Id_Mensaje: [],
        Nombre: 'Luis',
        Apellidos: 'Pérez',
        Usuario: 'luisP',
        Contrasenna: passHash,
        Correo: 'luis@example.com',
        FechaNacimiento: nacimiento,
        Tipo: 'Tutor',
        ImagenPerfil: imagenBinary,
        FechaCreacion: creacion,
        Tematicas: ['Python']
      },
      {
        _id: new ObjectId('67bde491368cc85a96d97b13'),
        Id_Mensaje: [],
        Nombre: 'Marta',
        Apellidos: 'López',
        Usuario: 'martaL',
        Contrasenna: passHash,
        Correo: 'marta@example.com',
        FechaNacimiento: nacimiento,
        Tipo: 'Tutor',
        ImagenPerfil: imagenBinary,
        FechaCreacion: creacion,
        Tematicas: ['JavaScript','Python']
      }
    ];

    await db.collection('Usuario').insertMany(docs);

    const res = await request(app)
      .get('/api/users')
      .query({ Tipo: 'Tutor' })
      .expect(200);

    expect(res.body).toHaveLength(2);
    expect(res.body.every(u => u.Tipo === 'Tutor')).toBe(true);
  });
});

//Post

describe('POST /api/users', () => {
  const defaultImageBase64 = "data:image/png;base64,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";

  it('201 → crea usuario válido y devuelve insertedId', async () => {
    const payload = {
      Id_Mensaje: [],
      Nombre: 'Antonio',
      Apellidos: 'Gómez Sánchez',
      Usuario: 'Antonio_GS',
      Contrasenna: 'pass1234',
      Correo: 'antonio@example.com',
      FechaNacimiento: '1990-01-01T00:00:00.000Z',
      Tipo: 'Cliente',
      ImagenPerfil: defaultImageBase64,
      FechaCreacion: '2025-07-06T00:00:00.000Z',
      Tematicas: ['Programación','JavaScript','Python']
    };

    const res = await request(app)
      .post('/api/users')
      .send(payload)
      .expect('Content-Type', /json/)
      .expect(201);

    const insertedId = res.body.insertedId;
    expect(insertedId).toBeDefined();

    const stored = await db.collection('Usuario').findOne({ _id: new ObjectId(insertedId) });
    
    // Validamos que los campos almacenados en la BD coinciden:
    expect(stored._id.toString()).toBe(insertedId.toString());
    expect(stored.Id_Mensaje).toEqual([]);  
    expect(stored.Nombre).toBe('Antonio');
    expect(stored.Apellidos).toBe('Gómez Sánchez');
    expect(stored.Usuario).toBe('Antonio_GS');
    expect(stored.Correo).toBe('antonio@example.com');
    expect(stored.FechaNacimiento.toISOString()).toBe('1990-01-01T00:00:00.000Z');
    expect(stored.Tipo).toBe('Cliente');
    
    // La contraseña debe guardarse hasheada
    expect(stored.Contrasenna).not.toBe(payload.Contrasenna);
    expect(await bcrypt.compare(payload.Contrasenna, stored.Contrasenna)).toBe(true);

    // ImagenPerfil debe haberse convertido a Binary en la BD
    expect(typeof stored.ImagenPerfil).toBe('object');

    //Fecha Nacimiento
    expect(stored.FechaNacimiento).toBeInstanceOf(Date);
    expect(stored.FechaNacimiento.toISOString()).toBe('1990-01-01T00:00:00.000Z');

    // FechaCreacion
    expect(stored.FechaCreacion).toBeInstanceOf(Date);
    expect(stored.FechaCreacion.toISOString()).toBe('2025-07-06T00:00:00.000Z');

    // Temáticas
    expect(stored.Tematicas).toEqual(['Programación','JavaScript','Python']);
  });

  it('400 → error si Contrasenna no es string', async () => {
    const bad = {
      ...{ Id_Mensaje:[], Nombre:'Ana', Apellidos:'L', Usuario:'ana', Correo:'a@b.c', FechaNacimiento:'2000-01-01', Tipo:'Tutor', FechaCreacion:'2025-07-06', Tematicas:[] },
      Contrasenna: 12345
    };

    const res = await request(app)
      .post('/api/users')
      .send(bad)
      .expect(400);

    expect(res.body).toEqual({ error: 'Error al crear usuario' });
  });

  it('400 → error si payload incompleto', async () => {
    const res = await request(app)
      .post('/api/users')
      .send({ Usuario:'x' })   
      .expect(400);
    expect(res.body).toEqual({ error: 'Error al crear usuario' });
  });
});

//Get id

describe('GET  /api/users/:id', () => {
  it('200 → devuelve usuario por _id', async () => {
    
    const passHash = await bcrypt.hash('pass1234', 10);
    const nacimiento = new Date('1990-05-20T00:00:00.000Z');
    const creacion   = new Date('2025-07-06T15:30:00.000Z');
    const defaultImageBase64 = "data:image/png;base64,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";
    const imagenBinary = Binary.createFromBase64(defaultImageBase64, 0);

    const doc = {
      _id: new ObjectId(),
      Id_Mensaje: [],
      Nombre: 'Ana',
      Apellidos: 'García',
      Usuario: 'anaGarcia99',
      Contrasenna: passHash,
      Correo: 'ana@example.com',
      FechaNacimiento: nacimiento,
      Tipo: 'Cliente',
      ImagenPerfil: imagenBinary,
      FechaCreacion: creacion,
      Tematicas: ['JavaScript','Programación']
    };
    
    const { insertedId } = await db.collection('Usuario').insertOne(doc);

    const res = await request(app)
      .get(`/api/users/${insertedId}`)
      .expect('Content-Type', /json/)
      .expect(200);

    expect(res.body._id).toBe(doc._id.toHexString());
    expect(res.body.Id_Mensaje).toEqual([]);
    expect(res.body.Nombre).toBe(doc.Nombre);
    expect(res.body.Apellidos).toBe(doc.Apellidos);
    expect(res.body.Usuario).toBe(doc.Usuario);
    expect(res.body.Correo).toBe(doc.Correo);
    expect(res.body.Tematicas).toEqual(doc.Tematicas);

    // Fechas serializadas a ISO
    expect(res.body.FechaNacimiento).toBe(doc.FechaNacimiento.toISOString());
    expect(res.body.FechaCreacion).toBe(doc.FechaCreacion.toISOString());

    // ImagenPerfil viene como base64
    expect(typeof res.body.ImagenPerfil).toBe('string');
    expect(res.body.ImagenPerfil.startsWith('dataimage/pngbase64')).toBe(true);

  });

  it('404 → usuario no existe', async () => {
    const fakeId = new ObjectId();
    const res    = await request(app)
      .get(`/api/users/${fakeId}`)
      .expect(404);

    expect(res.body).toEqual({ message: 'Usuario no encontrado' });
  });

  it('500 → id inválido provoca error', async () => {
    const res = await request(app)
      .get('/api/users/invalid-id')
      .expect(500);

    expect(res.body).toEqual({ error: 'Error al buscar el usuario' });
  });
});


//Get email o user

describe('GET  /api/users/search/:value', () => {
  it('200 → busca por email', async () => {
    const passHash = await bcrypt.hash('pass1234', 10);
    const nacimiento = new Date('1990-05-20T00:00:00.000Z');
    const creacion   = new Date('2025-07-06T15:30:00.000Z');
    const defaultImageBase64 = "data:image/png;base64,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";
    const imagenBinary = Binary.createFromBase64(defaultImageBase64, 0);

    const doc = {
      _id: new ObjectId(),
      Id_Mensaje: [],
      Nombre: 'Ana',
      Apellidos: 'García',
      Usuario: 'anaGarcia99',
      Contrasenna: passHash,
      Correo: 'ana@example.com',
      FechaNacimiento: nacimiento,
      Tipo: 'Cliente',
      ImagenPerfil: imagenBinary,
      FechaCreacion: creacion,
      Tematicas: ['JavaScript','Programación']
    };

    await db.collection('Usuario').insertOne(doc);

    const res = await request(app)
      .get('/api/users/search/ana@example.com')
      .expect(200);

    expect(res.body.Nombre).toBe(doc.Nombre);
    expect(res.body.Apellidos).toBe(doc.Apellidos);
    expect(res.body.Usuario).toBe(doc.Usuario);
    expect(res.body.Correo).toBe(doc.Correo);
    expect(res.body.Tematicas).toEqual(doc.Tematicas);

    // Fechas serializadas a ISO
    expect(res.body.FechaNacimiento).toBe(doc.FechaNacimiento.toISOString());
    expect(res.body.FechaCreacion).toBe(doc.FechaCreacion.toISOString());

    // ImagenPerfil viene como base64
    expect(typeof res.body.ImagenPerfil).toBe('string');
    expect(res.body.ImagenPerfil.startsWith('dataimage/pngbase64')).toBe(true);
  });

  it('200 → busca por username', async () => {
    const passHash = await bcrypt.hash('pass1234', 10);
    const nacimiento = new Date('1990-05-20T00:00:00.000Z');
    const creacion   = new Date('2025-07-06T15:30:00.000Z');
    const defaultImageBase64 = "data:image/png;base64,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";
    const imagenBinary = Binary.createFromBase64(defaultImageBase64, 0);

    const doc = {
      _id: new ObjectId(),
      Id_Mensaje: [],
      Nombre: 'Ana',
      Apellidos: 'García',
      Usuario: 'anaGarcia99',
      Contrasenna: passHash,
      Correo: 'ana@example.com',
      FechaNacimiento: nacimiento,
      Tipo: 'Cliente',
      ImagenPerfil: imagenBinary,
      FechaCreacion: creacion,
      Tematicas: ['JavaScript','Programación']
    };

    await db.collection('Usuario').insertOne(doc);

    const res = await request(app)
      .get('/api/users/search/anaGarcia99')
      .expect(200);

    expect(res.body.Nombre).toBe(doc.Nombre);
    expect(res.body.Apellidos).toBe(doc.Apellidos);
    expect(res.body.Usuario).toBe(doc.Usuario);
    expect(res.body.Correo).toBe(doc.Correo);
    expect(res.body.Tematicas).toEqual(doc.Tematicas);

    // Fechas serializadas a ISO
    expect(res.body.FechaNacimiento).toBe(doc.FechaNacimiento.toISOString());
    expect(res.body.FechaCreacion).toBe(doc.FechaCreacion.toISOString());

    // ImagenPerfil viene como base64
    expect(typeof res.body.ImagenPerfil).toBe('string');
    expect(res.body.ImagenPerfil.startsWith('dataimage/pngbase64')).toBe(true);
  });

  it('404 → no encuentra', async () => {
    const res = await request(app)
      .get('/api/users/search/noexiste')
      .expect(404);

    expect(res.body).toEqual({ message: 'Usuario no encontrado' });
  });
});


//Get search

describe('GET  /api/users/search/:value', () => {
  beforeEach(async () => {
    const passHash = await bcrypt.hash('pass1234', 10);
    const nacimiento = new Date('1990-05-20T00:00:00.000Z');
    const creacion   = new Date('2025-07-06T15:30:00.000Z');
    const defaultImageBase64 = "data:image/png;base64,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";
    const imagenBinary = Binary.createFromBase64(defaultImageBase64, 0);

     const docs = [
      {
        _id: new ObjectId('67bde491368cc85a96d97b11'),
        Id_Mensaje: [],
        Nombre: 'Ana',
        Apellidos: 'García',
        Usuario: 'anaGarcia99',
        Contrasenna: passHash,
        Correo: 'ana@example.com',
        FechaNacimiento: nacimiento,
        Tipo: 'Tutor',
        ImagenPerfil: imagenBinary,
        FechaCreacion: creacion,
        Tematicas: ['JavaScript','Programación']
      },
      {
        _id: new ObjectId('67bde491368cc85a96d97b12'),
        Id_Mensaje: [],
        Nombre: 'Luis',
        Apellidos: 'Pérez',
        Usuario: 'luisPerez80',
        Contrasenna: passHash,
        Correo: 'luis@example.com',
        FechaNacimiento: nacimiento,
        Tipo: 'Tutor',
        ImagenPerfil: imagenBinary,
        FechaCreacion: creacion,
        Tematicas: ['Python']
      },
      {
        _id: new ObjectId('67bde491368cc85a96d97b13'),
        Id_Mensaje: [],
        Nombre: 'Marta',
        Apellidos: 'López',
        Usuario: 'martaLopez11',
        Contrasenna: passHash,
        Correo: 'marta@example.com',
        FechaNacimiento: nacimiento,
        Tipo: 'Tutor',
        ImagenPerfil: imagenBinary,
        FechaCreacion: creacion,
        Tematicas: ['JavaScript','Python']
      }
    ];
    await db.collection('Usuario').insertMany(docs);

  });

  it('200 → devuelve coincidencias por nombre/apellidos/email/usuario', async () => {
    const res = await request(app)
      .get('/api/users/search/name/Garc')
      .expect(200);

    expect(res.body).toHaveLength(1);
    const apes = res.body.map(u => u.Apellidos);
    expect(apes).toEqual(expect.arrayContaining(['García']));
  });

  it('200 → array vacío si no hay matches', async () => {
    const res = await request(app)
      .get('/api/users/search/name/zzz')
      .expect(200);
    expect(res.body).toEqual([]);
  });

  it('404 → No encontrado', async () => {
    jest.spyOn(db.collection('Usuario'), 'find').mockRejectedValueOnce(new Error());
    const res = await request(app)
      .get('/api/users/search/name')
      .expect(404);
    expect(res.body).toEqual({ message: 'Usuario no encontrado' });
  });
});

//Get temáticas

describe('GET  /api/users/search/tematicas/:array_tematicas', () => {
  beforeEach(async () => {
    const passHash = await bcrypt.hash('pass1234', 10);
    const nacimiento = new Date('1990-05-20T00:00:00.000Z');
    const creacion   = new Date('2025-07-06T15:30:00.000Z');
    const defaultImageBase64 = "data:image/png;base64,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";
    const imagenBinary = Binary.createFromBase64(defaultImageBase64, 0);

    const docs = [
      {
        _id: new ObjectId('67bde491368cc85a96d97b11'),
        Id_Mensaje: [],
        Nombre: 'Ana',
        Apellidos: 'García',
        Usuario: 'anaGarcia99',
        Contrasenna: passHash,
        Correo: 'ana@example.com',
        FechaNacimiento: nacimiento,
        Tipo: 'Tutor',
        ImagenPerfil: imagenBinary,
        FechaCreacion: creacion,
        Tematicas: ['JavaScript','Programación']
      },
      {
        _id: new ObjectId('67bde491368cc85a96d97b12'),
        Id_Mensaje: [],
        Nombre: 'Luis',
        Apellidos: 'Pérez',
        Usuario: 'luisPerez80',
        Contrasenna: passHash,
        Correo: 'luis@example.com',
        FechaNacimiento: nacimiento,
        Tipo: 'Tutor',
        ImagenPerfil: imagenBinary,
        FechaCreacion: creacion,
        Tematicas: ['Python']
      },
      {
        _id: new ObjectId('67bde491368cc85a96d97b13'),
        Id_Mensaje: [],
        Nombre: 'Marta',
        Apellidos: 'López',
        Usuario: 'martaLopez11',
        Contrasenna: passHash,
        Correo: 'marta@example.com',
        FechaNacimiento: nacimiento,
        Tipo: 'Tutor',
        ImagenPerfil: imagenBinary,
        FechaCreacion: creacion,
        Tematicas: ['JavaScript','Python']
      }
    ];
    await db.collection('Usuario').insertMany(docs);
  });

  it('200 → filtra tutores por temáticas', async () => {
    // Pedimos tutores que tengan al menos la temática 'JavaScript'
    const res = await request(app)
      .get('/api/users/search/tematicas/JavaScript')
      .expect(200);

    expect(res.body).toHaveLength(2);
    expect(res.body.map(u => u.Nombre)).toEqual(expect.arrayContaining(['Ana','Marta']));
  });

  it('200 → filtra tutores por "Python"', async () => {
    const res = await request(app)
      .get('/api/users/search/tematicas/Python')
      .expect(200);

    expect(res.body).toHaveLength(2);
    expect(res.body.map(u => u.Nombre))
      .toEqual(expect.arrayContaining(['Luis','Marta']));
  });

  it('200 → múltiples temáticas separadas por coma', async () => {
    const res = await request(app)
      .get('/api/users/search/tematicas/JavaScript,Python')
      .expect(200);

    expect(res.body).toHaveLength(3);
  });

  it('404 → ningún tutor coincide', async () => {
    const res = await request(app)
      .get('/api/users/search/tematicas/ruby')
      .expect(404);

    expect(res.body).toEqual({ message: 'No se encontraron tutores con estas temáticas' });
  });
});

//Delete
describe('DELETE /api/users/:id', () => {
  it('404 → usuario no existe', async () => {
    const fakeId = new ObjectId();
    const res = await request(app)
      .delete(`/api/users/${fakeId}`)
      .expect(404);

    expect(res.body).toEqual({ message: 'Usuario no encontrado' });
  });

  it('200 → elimina Cliente y borra mensajes y reseñas cuando mantenerDatos=false', async () => {
    const passHash = await bcrypt.hash('pass1234', 10);
    const nacimiento = new Date('1990-05-20T00:00:00.000Z');
    const creacion   = new Date('2025-07-06T15:30:00.000Z');
    const defaultImageBase64 = "data:image/png;base64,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";
    const imagenBinary = Binary.createFromBase64(defaultImageBase64, 0);

    const doc = {
      Id_Mensaje: [],
      Nombre: 'Ana',
      Apellidos: 'García',
      Usuario: 'anaGarcia99',
      Contrasenna: passHash,
      Correo: 'ana@example.com',
      FechaNacimiento: nacimiento,
      Tipo: 'Cliente',
      ImagenPerfil: imagenBinary,
      FechaCreacion: creacion,
      Tematicas: ['JavaScript','Programación']
    };

    const { insertedId } = await db.collection('Usuario').insertOne(doc);

    // mock de borrado de mensajes y reseñas
    jest.spyOn(mensajesModel, 'deleteRemitenteByUser').mockResolvedValue();
    jest.spyOn(resennasModel, 'deleteResennasByUser').mockResolvedValue();
    // mock del delete del modelo
    jest.spyOn(userModel, 'delete').mockResolvedValue({ deletedCount: 1 });

    const res = await request(app)
      .delete(`/api/users/${insertedId}?mantenerDatos=false`)
      .expect(200);

    expect(mensajesModel.deleteRemitenteByUser).toHaveBeenCalledWith(db, insertedId);
    expect(resennasModel.deleteResennasByUser).toHaveBeenCalledWith(db, insertedId);
    expect(userModel.delete).toHaveBeenCalledWith(db, insertedId);
    expect(res.body).toEqual({
      message: 'Usuario eliminado. Mensajes y reseñas se han eliminado'
    });
  });

  it('200 → elimina Tutor, hace peticiones a clases y cursos, y conserva datos si mantenerDatos=true', async () => {
    const passHash = await bcrypt.hash('pass1234', 10);
    const nacimiento = new Date('1990-05-20T00:00:00.000Z');
    const creacion   = new Date('2025-07-06T15:30:00.000Z');
    const defaultImageBase64 = "data:image/png;base64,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";
    const imagenBinary = Binary.createFromBase64(defaultImageBase64, 0);

    const doc = {
      Id_Mensaje: [],
      Nombre: 'Ana',
      Apellidos: 'García',
      Usuario: 'anaGarcia99',
      Contrasenna: passHash,
      Correo: 'ana@example.com',
      FechaNacimiento: nacimiento,
      Tipo: 'Tutor',
      ImagenPerfil: imagenBinary,
      FechaCreacion: creacion,
      Tematicas: ['JavaScript','Programación']
    };

    const { insertedId } = await db.collection('Usuario').insertOne(doc);

    // inserta algunas clases y cursos ficticios
    const claseIds = [new ObjectId(), new ObjectId()];
    const cursoIds = [new ObjectId()];
    jest.spyOn(userModel, 'getUserById').mockResolvedValue({ _id: insertedId, Tipo: 'Tutor' });
    jest.spyOn(clasesModel, 'findClaseByTutor').mockResolvedValue(
      claseIds.map(_id => ({ _id }))
    );
    jest.spyOn(cursosModel, 'findCursoByTutor').mockResolvedValue(
      cursoIds.map(_id => ({ _id }))
    );
    // mock de delete en userModel
    jest.spyOn(userModel, 'delete').mockResolvedValue({ deletedCount: 1 });

    const res = await request(app)
      .delete(`/api/users/${insertedId}?mantenerDatos=true`)
      .expect(200);

    // llamar a fetch una vez por cada clase y curso
    const totalFetch = claseIds.length + cursoIds.length;
    expect(global.fetch).toHaveBeenCalledTimes(totalFetch);
    // y no debe borrar mensajes ni reseñas
    expect(mensajesModel.deleteRemitenteByUser).not.toHaveBeenCalled();
    expect(resennasModel.deleteResennasByUser).not.toHaveBeenCalled();
    expect(res.body).toEqual({
      message: 'Usuario eliminado. Mensajes y reseñas se han conservado'
    });
  });

  it('500 → error interno', async () => {
    const { insertedId } = await db.collection('Usuario').insertOne({
      Nombre: 'Err',
      Tipo: 'Alumno'
    });
    // forzamos que getUserById lance error
    jest.spyOn(userModel, 'getUserById').mockRejectedValueOnce(new Error('DB fail'));

    const res = await request(app)
      .delete(`/api/users/${insertedId}`)
      .expect(500);

    expect(res.body).toEqual({ error: 'Error al eliminar el usuario' });
  });
});

//Update

describe('PUT /api/users/:id', () => {
    const nacimiento = new Date('1990-05-20T00:00:00.000Z');
    const creacion   = new Date('2025-07-06T15:30:00.000Z');
    const defaultImageBase64 = "data:image/png;base64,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";
    const imagenBinary = Binary.createFromBase64(defaultImageBase64, 0);

    async function preinsertUser(overrides = {}) {
      const SALT_ROUNDS = 10;
      const salt = await bcrypt.genSalt(SALT_ROUNDS);
      const passHash = await bcrypt.hash('pass1234', salt);

      const base = {
        Id_Mensaje: [],
        Nombre: 'Ana',
        Apellidos: 'García',
        Usuario: 'anaGarcia99',
        Contrasenna: passHash,
        Correo: 'ana@example.com',
        FechaNacimiento: nacimiento,
        Tipo: 'Tutor',
        ImagenPerfil: imagenBinary,
        FechaCreacion: creacion,
        Tematicas: ['JavaScript','Programación']
      };
      const doc = { ...base, ...overrides };
      const { insertedId } = await db.collection('Usuario').insertOne(doc);
      return insertedId;
    }

  it('404 → usuario no existe', async () => {
    const fakeId = new ObjectId();
    const res = await request(app)
      .put(`/api/users/${fakeId}`)
      .send({ Usuario: 'nuevo' })
      .expect(404);
    expect(res.body).toEqual({ error: 'Usuario no encontrado o sin cambios' });
  });

  it('400 → ninguno campo para actualizar', async () => {
    const id = await preinsertUser();
    const res = await request(app)
      .put(`/api/users/${id}`)
      .send({})
      .expect(400);
    expect(res.body).toEqual({ error: 'No se recibieron campos para actualizar' });
  });

  it('400 → ContrasennaNueva sin ContrasennaActual', async () => {
    const id = await preinsertUser();
    const res = await request(app)
      .put(`/api/users/${id}`)
      .send({ ContrasennaNueva: 'nueva' })
      .expect(400);
    expect(res.body).toEqual({
      error: 'No puedes enviar ContrasennaNueva sin validar la contraseña actual'
    });
  });

  it('400 → ContrasennaActual sin ContrasennaNueva', async () => {
    const id = await preinsertUser();
    const res = await request(app)
      .put(`/api/users/${id}`)
      .send({ ContrasennaActual: 'origPass' })
      .expect(400);
    expect(res.body).toEqual({
      error: 'Para cambiar la contraseña, debes enviar una nueva contraseña'
    });
  });

  it('500 → contraseña actual incorrecta', async () => {
    const id = await preinsertUser();
    const res = await request(app)
      .put(`/api/users/${id}`)
      .send({ ContrasennaActual: 'wrong', ContrasennaNueva: 'newpass' })
      .expect(500);
    expect(res.body).toEqual({ error: 'Error al actualizar el usuario ' });
  });

  it('500 → nueva contraseña igual a la anterior', async () => {
    //preinserta con hash de 'samepass'
    const sameHash = bcrypt.hash('samepass', 10);
    const id = await preinsertUser({ Contrasenna: sameHash });

    const res = await request(app)
      .put(`/api/users/${id}`)
      .send({ ContrasennaActual: 'samepass', ContrasennaNueva: 'samepass' })
      .expect(500);
    expect(res.body).toEqual({
      error: 'Error al actualizar el usuario '
    });
  });

  it('200 → actualiza solo Usuario', async () => {
    const id = await preinsertUser({ Usuario: 'oldUser' });
    const res = await request(app)
      .put(`/api/users/${id}`)
      .send({ Usuario: 'nuevoUser' })
      .expect(200);
    expect(res.body.Usuario).toBe('nuevoUser');
    const doc = await db.collection('Usuario').findOne({ _id: id });
    expect(doc.Usuario).toBe('nuevoUser');
  });

  it('200 → cambia contraseña, imagen y temáticas', async () => {
    const SALT_ROUNDS = 10;
    const salt = await bcrypt.genSalt(SALT_ROUNDS);

    const contrasennaantigua = 'Ag_282800';
    const contrasennanueva = 'Nueva_282800';
    const hash = await bcrypt.hash(contrasennaantigua, salt)

    const doc = {
      Id_Mensaje: [],
      Nombre: 'Ana',
      Apellidos: 'García',
      Usuario: 'anaGarcia99',
      Contrasenna: hash,
      Correo: 'ana@example.com',
      FechaNacimiento: nacimiento,
      Tipo: 'Tutor',
      ImagenPerfil: imagenBinary,
      FechaCreacion: creacion,
      Tematicas: ['one']
    };

    const { insertedId } = await db.collection('Usuario').insertOne(doc);

    const stored = await db.collection('Usuario').findOne({ _id: insertedId });
    jest.spyOn(userModel, 'getUserById').mockResolvedValueOnce(stored);

    const res = await request(app)
      .put(`/api/users/${insertedId}`)
      .send({
        ContrasennaActual: contrasennaantigua,
        ContrasennaNueva: contrasennanueva,
        ImagenPerfil: defaultImageBase64,
        Tematicas: ['one', 'two']
      })
      .expect(200);

    const updated = await db.collection('Usuario').findOne({ _id: insertedId });

    expect(await bcrypt.compare(contrasennanueva, updated.Contrasenna)).toBe(true);
    expect(updated.ImagenPerfil).toBeInstanceOf(Binary);
    expect(updated.Tematicas).toEqual(['one','two']);
  });

  it('500 → error interno', async () => {
    const id = await preinsertUser();
    jest.spyOn(userModel, 'update').mockRejectedValueOnce(new Error('fail'));

    const res = await request(app)
      .put(`/api/users/${id}`)
      .send({ Usuario: 'cualquier' })
      .expect(500);
    expect(res.body).toEqual({ error: 'Error al actualizar el usuario ' });
  });
});