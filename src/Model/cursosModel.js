const getCursoCollection = (db) => db.collection('Curso');
const { ObjectId, Binary, Double, Int32 } = require('mongodb');

//Seleccionar todos los cursos
exports.getAllCursos = async (db) => {
  return await getCursoCollection(db).find().toArray();
};

//Insertar un curso
exports.createCurso = async (db, cursoData) => {
  return await getCursoCollection(db).insertOne(cursoData);
};

//Seleccionar un curso según Id
exports.getCursoById = async (db, id) => {
  return await getCursoCollection(db).findOne({ _id: new ObjectId(id) });
};

//Seleccionar un curso según su nombre o apellidos
exports.findCursoByName = async (db, input) => {
  const regex = new RegExp(input, "i"); // "i" para insensible a mayúsculas/minúsculas
  return await getCursoCollection(db).find({ Nombre: { $regex: regex } }).toArray();
}

//Seleccionar una clase según el tutor que lo ha creado
exports.findCursoByTutor = async (db, Id_Tutor) => {
  return await getCursoCollection(db).find({ Id_Tutor: new ObjectId(Id_Tutor) }).toArray();
}

//Selecciona clases con temática similar a las proporcionadas
exports.findCursosByTematica = async (db, array_tematicas) => {
  return await getCursoCollection(db).find({
    Tematica: { $in: array_tematicas }
  }).toArray();
};

//Eliminar un curso pasandole el Id
exports.delete = async (db, id) => {
  const _id = new ObjectId(id);

  const result = await getCursoCollection(db).deleteOne({ _id });

  return result.deletedCount;
};

exports.deleteLogico = async (db, id, updateData) => {
  const _id = new ObjectId(id);
  const resultado = await getCursoCollection(db).updateOne(
    { _id },
    { $set: updateData }
  );
  
  if (resultado.matchedCount === 0) {
    return null;
  }
  
  const actualizado = await getCursoCollection(db).findOne({ _id });

  return actualizado;
}


//Modificar un curso pasandole el Id
exports.update = async(db, id, updateData) => {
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

  let zipBinary = null;
  if (typeof updateData.Archivos === 'string' && updateData.Archivos.length > 0) {
    let rawZip = updateData.Archivos;
    if (rawZip.startsWith('data:')) {
      rawZip = rawZip.split(',')[1];
    }
    try {
      const zipBuffer = Buffer.from(rawZip, 'base64');
      zipBinary = new Binary(zipBuffer);
    } catch (e) {
      console.error('Error al convertir Archivos a Binary:', e);
    }
  }

  const precioNum = parseFloat(updateData.Precio);
  const duracionInt = parseInt(updateData.Duracion, 10);

  const cuerpo = {
    $set: {
      Id_Tutor: new ObjectId(updateData.id), 
      Nombre: updateData.Nombre, 
      Tematica: updateData.Tematica, 
      Descripcion: updateData.Descripcion, 
      Precio: new Double(precioNum),
      Duracion: new Int32(duracionInt), 
      ...(imgBinary !== null && { ImagenPortada: imgBinary }),
      FechaSubida: new Date(updateData.FechaSubida),
      ...(zipBinary !== null && { Archivos: zipBinary })


    }
  };

  const resultado = await getCursoCollection(db).updateOne(filtro, cuerpo);
  if (resultado.matchedCount === 0) {
    return null;
  }
  

  const actualizado = await getCursoCollection(db).findOne(filtro);

  return actualizado;
};