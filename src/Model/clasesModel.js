const getClaseCollection = (db) => db.collection('Clase');
const { ObjectId, Binary, Double, Int32 } = require('mongodb');

//Seleccionar todas las clases
exports.getAllClases = async (db) => {
  return await getClaseCollection(db).find().toArray();
};

//Insertar una clase
exports.createClase = async (db, claseData) => {
  return await getClaseCollection(db).insertOne(claseData);
};

//Seleccionar una clase según Id
exports.getClaseById = async (db, id) => {
  return await getClaseCollection(db).findOne({ _id: new ObjectId(id) });
};


//Seleccionar una clase según su nombre
exports.findClaseByName = async (db, input) => {
  const regex = new RegExp(input, "i"); // "i" para insensible a mayúsculas/minúsculas
  return await getClaseCollection(db).find({ Nombre: { $regex: regex } }).toArray();
}

//Seleccionar una clase según el tutor que lo ha creado
exports.findClaseByTutor = async (db, Id_Tutor) => {
  return await getClaseCollection(db).find({ Id_Tutor: new ObjectId(Id_Tutor) }).toArray();
}

//Selecciona clases con temática similar a las proporcionadas
exports.findClasesByTematica = async (db, array_tematicas) => {
  return await getClaseCollection(db).find({
    Tematica: { $in: array_tematicas }
  }).toArray();
};

//Eliminar una clase pasandole el Id
exports.delete = async (db, id) => {
  const _id = new ObjectId(id);
  const result = await getClaseCollection(db).deleteOne({ _id });
  return result.deletedCount;
}

//Eliminado lógico pasando el id
exports.deleteLogico = async (db, id, updateData) => {
  const _id = new ObjectId(id);
  const resultado = await getClaseCollection(db).updateOne(
    { _id },
    { $set: updateData }
  );
  
  if (resultado.matchedCount === 0) {
    return null;
  }
  
  const actualizado = await getClaseCollection(db).findOne({ _id });

  return actualizado;
}

//Modificar una clase pasandole el Id
exports.update = async (db, id, updateData) => {
  const filtro = {_id : new ObjectId(id)};

  let imgBinary = null;
  if (typeof updateData.ImagenPortada === 'string' && updateData.ImagenPortada.length > 0) {
    let raw = updateData.ImagenPortada;
    if (raw.startsWith('data:')) {
      raw = raw.split(',')[1]; 
    }
    try {
      const imgBuffer = Buffer.from(raw, 'base64');
      imgBinary = new Binary(imgBuffer);
    } catch (e) {
      console.error('Error al convertir ImagenPortada a Binary:', e);
    }
  }
  
  const precioNum = parseFloat(updateData.Precio);
  const plazasNum = parseInt(updateData.Plazas, 10);

  const cuerpo = {
    $set: {
      Id_Sesion: updateData.ArrayIdSesiones.map(x => new ObjectId(x)),
      Id_Tutor: new ObjectId(updateData.id), 
      Nombre: updateData.Nombre, 
      Tematica: updateData.Tematica, 
      Descripcion: updateData.Descripcion, 
      Precio: new Double(precioNum),
      FechaInicio: new Date(updateData.FechaInicio), 
      FechaFin: new Date(updateData.FechaFin), 
      Particular: Boolean(updateData.Particular), 
      ...(imgBinary !== null && { ImagenPortada: imgBinary }),
      FechaSubida: new Date(updateData.FechaSubida),
      Plazas: new Int32(plazasNum),
    }
  };

  const resultado = await getClaseCollection(db).updateOne(filtro, cuerpo);
  if (resultado.matchedCount === 0) {
    return null;
  }
  

  const actualizado = await getClaseCollection(db).findOne(filtro);

  return actualizado;
};

//Modificamos Id_Sesion de la clase cuyo id se ha pasado
exports.updateSesiones = async (db, id, arrayIdSesiones) => {
  const filtro = {_id : new ObjectId(id)};
  const objectIds = arrayIdSesiones.map((x) => new ObjectId(x));

  //Modificamos tan solo Id_Sesion de clase
  const updateDoc = {
    $push: {
      Id_Sesion: { $each: objectIds }
    }
  };

  const resultado = await getClaseCollection(db).updateOne(filtro, updateDoc);
  return resultado;

}