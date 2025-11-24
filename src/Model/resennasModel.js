const getResennaCollection = (db) => db.collection('Resenna');
const ObjectId = require('mongodb').ObjectId;
const Double = require('mongodb').Double;

//Seleccionar todas las reseñas
exports.getAllResennas = async (db) => {
  return await getResennaCollection(db).find().toArray();
};

//Insertar una reseña
exports.createResenna = async (db, resennaData) => {
  return await getResennaCollection(db).insertOne(resennaData);
};

//Seleccionar una reseña según Id
exports.getResennaById = async (db, id) => {
  return await getResennaCollection(db).findOne({ _id: new ObjectId(id) });
};


//Seleccionar una reseña según el Id_Contenido
exports.getResennasByIdContenido = async (db, id_Contenido) => {
  return await getResennaCollection(db).find({ Id_Contenido: new ObjectId(id_Contenido) }).toArray();
}

exports.getResennasByIdUserIdContenido = async (db, idUsuario, idContenido) => {
  return await getResennaCollection(db).findOne({Id_Usuario: new ObjectId(idUsuario), Id_Contenido: new ObjectId(idContenido) });
};


//Eliminar una reseña pasandole el Id
exports.delete = async (db, id) => {
  return await getResennaCollection(db).deleteOne({_id: new ObjectId(id) });
};

exports.deleteResennasByUser = async (db,id) => {
  return await getResennaCollection(db).deleteMany({Id_Usuario: new ObjectId(id)});
}


//Modificar una reseña pasandole el Id
exports.update = async (db, id, updateData) => {
  const filtro = { _id: new ObjectId(id) };

  const cuerpo = {
    $set: {
      Id_Usuario: new ObjectId(updateData.Id_Usuario),
      Id_Contenido: new ObjectId(updateData.Id_Contenido),
      Fecha: new Date(updateData.Fecha),
      Titulo: updateData.Titulo,
      Descripcion: updateData.Descripcion,
      Valoracion: new Double(updateData.Valoracion)
    }
  }; 
  
  const resultado = await getResennaCollection(db).updateOne(filtro, cuerpo);
  if (resultado.matchedCount === 0) {
    return null;
  }
  
  const actualizado = await getResennaCollection(db).findOne(filtro);

  return actualizado;
};