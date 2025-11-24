const getUsersCollection = (db) => db.collection('Usuario');
const comprasModel = require('../Model/comprasModel.js');
const productosModel = require('../Model/productosModel.js')
const ObjectId = require('mongodb').ObjectId;

//Seleccionar todos los usuarios
exports.getAllUsers = async (db, filtro = {}) => {
  return await getUsersCollection(db).find(filtro).toArray();
};

//Insertar un usuario
exports.createUser = async (db, userData) => {
  return await getUsersCollection(db).insertOne(userData);
};

//Seleccionar un usuario según Id
exports.getUserById = async (db, id) => {
  return await getUsersCollection(db).findOne({ _id: new ObjectId(id) });
};

//Seleccionar un usuario según email o user
exports.findUserByEmailorUsername = async(db, input) => {
  return await getUsersCollection(db).findOne({
    $or: [
      { Correo: input }, 
      { Usuario: input }
    ]
  });
};

//Seleccionar un usuario según su nombre, apellidos, email o usuario
exports.findUserByNameorLastname = async(db, input) => {
  const regex = new RegExp(input, "i"); // "i" para insensible a mayúsculas/minúsculas
  return await getUsersCollection(db).find({
    $or: [
      { Nombre: { $regex: regex } }, 
      { Apellidos: { $regex: regex } },
      { Correo: { $regex: regex } },
      { Usuario: {$regex: regex }}
    ]
  }).toArray();
}

//Selecciona tutores con temática similar a las proporcionadas
exports.findTutoresByTematica = async (db, array_tematicas) => {
  return await getUsersCollection(db).find({
    Tematicas: { $in: array_tematicas }
  }).toArray();
};

//Consultar detalles de un tutor
exports.getDetalleTutor = async (db, tutorId) => {
  //Datos básicos del tutor
  const tutor = await getUsersCollection(db).findOne({ _id: new ObjectId(tutorId) });
  if (!tutor) return null;

  //Recuperar IDs de sus cursos y clases
  const cursos = await db
    .collection("Curso")
    .find({ Id_Tutor: new ObjectId(tutorId) })
    .toArray();

  const clases = await db
    .collection("Clase")
    .find({ Id_Tutor: new ObjectId(tutorId) })
    .toArray();

  //Invocar getProductoDetalle para cada producto
  const detallesproductos = await Promise.all(
    [...cursos, ...clases].map((doc) =>
      productosModel.getProductoDetalle(db, doc._id)
    )
  );

  //Aplanar detalles en un producto + extra
  const productos = detallesproductos
    .filter(Boolean)
    .map(d => ({
      ...d.producto,
      tutor: d.tutor, 
      resennas: d.resennas,                 
      rating: d.rating,
      productosRelacionados: d.productosRelacionados,                
      sesiones: d.sesiones,           
      archivos: d.archivos,           
    }));
  

  //Calcular rating global y número de reseñas
  const numResennas = productos.reduce(
    (sum, p) => sum + (p.resennas?.length || 0),0
  );

  // Filtrar productos que tienen al menos una reseña (rating > 0)
  const productosValorados = productos.filter(p => (p.resennas?.length || 0) > 0);

  const ratingGlobal = productosValorados.length > 0
      ? productosValorados.reduce((sum, p) => sum + p.rating, 0) / productosValorados.length
      : 0;

  //Número de ventas
  const compras = await comprasModel.findComprasByTutor(db, tutorId);
  const numVentas = compras.length;

  //Tutores relacionados (por temáticas)
  const tematicas = Array.isArray(tutor.Tematicas) ? tutor.Tematicas : [];
  let tutoresRelacionados = [];
  if (tematicas.length) {
    tutoresRelacionados = await getUsersCollection(db).find(
        {
          Tematicas: { $in: tematicas },
          _id: { $ne: new ObjectId(tutorId) },
        }
      ).toArray();
  }

  return {
    tutor,
    productos,
    ratingGlobal,
    numResennas,
    numVentas,
    tutoresRelacionados,
  };
}


//Eliminar un usuario pasandole el Id
exports.delete = async (db, id) => {
  return await getUsersCollection(db).deleteOne({_id: new Object(id) });
}

//Insertar mensajes 
exports.pushMensajeRecibido = async(db, userId, mensajeId) => {
  return await getUsersCollection(db).updateOne(
    { _id: new ObjectId(userId) },
    { $push: { Id_Mensaje: new ObjectId(mensajeId) } }
  );
};


//Modificar un usuario pasandole el Id
exports.update = async(db, id, updateData) => {
  const filtro = {_id : new ObjectId(id)};

  const resultado = await getUsersCollection(db).updateOne(
    filtro,
    { $set: updateData }
  );

  if (resultado.matchedCount === 0) {
    return null;
  }
  
  const actualizado = await getUsersCollection(db).findOne(filtro);

  return actualizado;
};

