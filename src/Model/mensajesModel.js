const getMensajeCollection = (db) => db.collection('Mensaje');
const ObjectId = require('mongodb').ObjectId;

//Seleccionar todos los mensajes
exports.getAllMensajes = async (db) => {
  return await getMensajeCollection(db).find().toArray();
};

//Insertar un mensaje
exports.createMensaje = async (db, mensajeData) => {
  return await getMensajeCollection(db).insertOne(mensajeData);
};

//Seleccionar un mensaje según Id
exports.getMensajeById = async (db, id) => {
  return await getMensajeCollection(db).findOne({ _id: new ObjectId(id) });
};

// Obtener mensajes enviados por un remitente específico
exports.findByRemitente = async (db, remitenteOid) => {
  return await getMensajeCollection(db).find({ Id_Remitente: remitenteOid }).toArray();
}

// Obtener varios mensajes por array de _id
exports.getByIds = async (db, ids) => {
  const oids = ids.map(id => new ObjectId(id));
  return await getMensajeCollection(db)
    .find({ _id: { $in: oids } })
    .toArray();
};

//Eliminar un mensaje pasandole el Id
exports.delete = async (db, id) => {
  return await getMensajeCollection(db).deleteOne({_id: new ObjectId(id) });
}

exports.deleteRemitenteByUser = async (db, id) => {
  return await getMensajeCollection(db).deleteMany({ Id_Remitente: new ObjectId(id) });
}
