process.env.STRIPE_SECRET_KEY = 'sk_test_BD';

const { MongoMemoryServer } = require('mongodb-memory-server');
const { MongoClient }       = require('mongodb');
const express               = require('express');

const userRoutes = require('../../src/routes/userRoutes.js');
const pagoRoutes = require('../../src/routes/pagoRoutes')
const cursosRoutes = require('../../src/routes/cursosRoutes.js');
const clasesRoutes = require('../../src/routes/clasesRoutes.js');
const resennasRoutes = require('../../src/routes/resennasRoutes.js');
const sesionRoutes = require('../../src/routes/sesionRoutes.js');
const comprasRoutes = require('../../src/routes/comprasRoutes.js');
const productosRoutes = require('../../src/routes/productosRoutes.js');
const mensajesRoutes = require('../../src/routes/mensajesRoutes.js');

let mongod, connection, db, app;

async function init() {
  //Arrancar MongoDB en memoria, de esta forma no se modificará ninguna colección
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();

  //Conectar el cliente y extraer la db
  connection = await MongoClient.connect(uri);
  db = connection.db();

  //Montar Express e inyecta la referencia a la db
  app = express();
  app.use(express.json());
  app.locals.db = db;

  //Definir rutas de api a probar
  app.use('/api/users', userRoutes);
  app.use('/api/cursos', cursosRoutes);
  app.use('/api/productos', productosRoutes);
  app.use('/api/clases', clasesRoutes);
  app.use('/api/resennas', resennasRoutes);
  app.use('/api/sesiones', sesionRoutes);
  app.use('/api/compras', comprasRoutes);
  app.use('/api/mensajes', mensajesRoutes);
  app.use('/api/pago', pagoRoutes);

  //Mock global.fetch (si controllers hacen llamadas HTTP)
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({})
  });

  return { app, db };
}

async function close() {
  await connection.close();
  await mongod.stop();
}

module.exports = { init, close };

