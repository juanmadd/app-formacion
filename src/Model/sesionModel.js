const getSesionCollection = (db) => db.collection('Sesion');
const getClaseCollection = (db) => db.collection('Clase');
const { ObjectId, Binary, Double, Int32 } = require('mongodb');

//Seleccionar todas las sesiones
exports.getAllSesions = async (db) => {
  return await getSesionCollection(db).find().toArray();
};

//Insertar una sesión
exports.createSesion = async (db, sesionData) => {
  return await getSesionCollection(db).insertOne(sesionData);
};

//Seleccionar una sesión según Id
exports.getSesionById = async (db, id) => {
  return await getSesionCollection(db).findOne({ _id: new ObjectId(id) });
};

//Seleccionar sesiones dado un array de _id de sesiones
exports.findSesionByArrayIds = async (db, arrayIds) => {
  return await getSesionCollection(db).find({
    _id: { $in: arrayIds}
  }).toArray();
}

//Seleccionar una sesión según su nombre
exports.findSesionByName = async(db, input) => {
  const regex = new RegExp(input, "i"); // "i" para insensible a mayúsculas/minúsculas
  return await getSesionCollection(db).find({
    $or: [
      { Nombre: { $regex: regex } }
    ]
  }).toArray();
}

//Eliminar una sesión pasandole el Id
exports.deleteAndReorder = async (db, sesionId, claseId, claseSesionesIds) => {
  //Recuperar la sesión para conocer la Parte que tenía 
  const sesionaEliminar = await getSesionCollection(db).findOne({_id: sesionId});
  if (!sesionaEliminar) {
    return null;
  }

  const oldParte = sesionaEliminar.Parte;
  //Eliminar la sesión de Sesion
  const deleteRes = await getSesionCollection(db).deleteOne({ _id: sesionId });
   if (deleteRes.deletedCount === 0) {
    return null;
  }

  //Retirar el _id de la sesión eliminada del array Id_Sesion de clase
  await getClaseCollection(db).updateOne(
    { _id: claseId},
    { $pull: {Id_Sesion: sesionId } }
  );

  //Reordenar las partes de las demás sesiones
  const restantes = claseSesionesIds.filter(id => !id.equals(sesionId)).map(x => new ObjectId(x));

  const resultShift = await getSesionCollection(db).updateMany(
      {
        _id:   { $in: restantes },
        Parte: { $gt: oldParte }
      },
      { $inc: { Parte: -1 } }
  );
  //const numMatched  = resultShift.matchedCount;
  //const numMod = resultShift.modifiedCount;

  return sesionaEliminar;
}


//Modificar una sesión pasandole el Id
exports.updateAndReorder = async(db, id, updateData, sesionesId) => {
    //Recuperar la sesión original (conseguir oldParte)
    const sesOriginal = await getSesionCollection(db).findOne({ _id: new ObjectId(id) });
    if (!sesOriginal) {
      return { matchedCount: 0, modifiedCount: 0 };
    }
    const oldParte = sesOriginal.Parte;
    const newParte = parseInt(updateData.Parte, 10);
    
    let numMatched = 0;
    let numMod = 0;

    if(newParte !== oldParte){
      let resultShift;
      if (newParte < oldParte) {
        resultShift = await getSesionCollection(db).updateMany(
          {
            _id:   { $in: sesionesId.map(x => new ObjectId(x)), $ne: new ObjectId(id) },
            Parte: { $gte: newParte, $lt: oldParte }
          },
          { $inc: { Parte: 1 } }
        );
      } 
      else {
        resultShift = await getSesionCollection(db).updateMany(
          {
            _id:   { $in: sesionesId.map(x => new ObjectId(x)), $ne: new ObjectId(id) },
            Parte: { $gt: oldParte, $lte: newParte }
          },
          { $inc: { Parte: -1 } }
        );
      }
      numMatched += resultShift.matchedCount;
      numMod += resultShift.modifiedCount;
    }

    //Actualizar la sesión con _id id con TODOS los atributos de updateData
    const updateSesion = await getSesionCollection(db).updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          Parte:    updateData.Parte,
          Nombre:   updateData.Nombre,
          Enlace:   updateData.Enlace,
          Fecha:    updateData.Fecha,
          Duracion: updateData.Duracion
        }
      }
    );
      
    numMatched += updateSesion.matchedCount;
    numMod += updateSesion.modifiedCount;

    return { matchedCount: numMatched,modifiedCount: numMod  };
  
};