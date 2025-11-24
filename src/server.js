'use strict';

const express = require('express');
const app = express();
const logger = require('morgan');
const http = require('http');
const path = require('path');
const cors = require('cors');
const { MongoClient } = require('mongodb');
require('dotenv').config();
const PORT = process.env.PORT || 8080;
const baseAPI = '/api/v1';
const userRoutes = require('./routes/userRoutes.js');
const cursosRoutes = require('./routes/cursosRoutes.js');
const clasesRoutes = require('./routes/clasesRoutes.js');
const resennasRoutes = require('./routes/resennasRoutes.js');
const sesionRoutes = require('./routes/sesionRoutes.js');
const comprasRoutes = require('./routes/comprasRoutes.js');
const productosRoutes = require('./routes/productosRoutes.js');
const mensajesRoutes = require('./routes/mensajesRoutes.js');
const pagoRoutes = require('./routes/pagoRoutes.js')
const Stripe = require('stripe');

//Middleware
app.use(express.json({ limit: '60mb' }));
app.use(express.urlencoded({
  limit: '60mb',
  extended: true
}));
app.use(logger('dev'));
app.use(cors());

//Iniciar Stripe para realizar pagos
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)

// Conexión única y reusable en serverless:
const connectPromise = MongoClient.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(client => {
  console.log('MongoDB conectado');
  return client.db('app_formacion');
}).catch(err => {
  console.error('Error conectando a MongoDB:', err);
  throw err;
});

// Middleware que inyecta req.db solo cuando /api/...:
app.use('/api', async (req, res, next) => {
  try {
    const db = await connectPromise;
    // Inyecta en app.locals para que los controladores existentes sigan funcionando
    app.locals.db = db;
    next();
  } catch {
    res.status(500).json({ error: 'No se pudo conectar a la base de datos' });
  }
});

//Definir rutas de la API
app.use('/api/users', userRoutes);
app.use('/api/cursos', cursosRoutes);
app.use('/api/productos', productosRoutes);
app.use('/api/clases', clasesRoutes);
app.use('/api/resennas', resennasRoutes);
app.use('/api/sesiones', sesionRoutes);
app.use('/api/compras', comprasRoutes);
app.use('/api/mensajes', mensajesRoutes);
app.use('/api/pago', pagoRoutes);

// Servir frontend estático en producción
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../build')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../build', 'index.html'));
  });
}

// Solo para local: arrancar servidor
if (require.main === module) {
  app.listen(PORT, () => console.log(`Servidor corriendo en puerto ${PORT}`));
}

// Exportar app para Vercel serverless
module.exports = app;
