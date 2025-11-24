const sesionModel = require('../Model/sesionModel.js');
const { ObjectId, Binary, Double, Int32 } = require('mongodb');

//Seleccionar todas las sesiones
exports.getAllSesion = async (req, res) => {
  try {
    const sesions = await sesionModel.getAllSesions(req.app.locals.db);
    res.json(sesions);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener las sesiones' });
  }
};

//Insertar una sesión
exports.createSesion = async (req, res) => {
  try {
    const { Parte, Nombre, Fecha, Enlace, Duracion }  = req.body;
    
    const partesInt = parseInt(Parte, 10);
    const duracionInt = parseInt(Duracion, 10);
       
    const newSesion = {
      Parte: new Int32(partesInt),
      Nombre,  
      Fecha: new Date(Fecha),
      Enlace,
      Duracion: new Int32(duracionInt), 
    }   
    
    const result = await sesionModel.createSesion(req.app.locals.db, newSesion);
    res.status(201).json({ insertedId: result.insertedId });
  } catch (error) {
    res.status(400).json({ error: 'Error al crear la sesión' });
  }
};

//Seleccionar una sesión según Id
exports.getById = async (req, res) => {
  try {
    const { id } = req.params; //Tomar el id de los parámetros pasados   
    const sesion = await sesionModel.getSesionById(req.app.locals.db, id);  //Enviamos la consulta mediante la función del modelo
    
    if(!sesion){  //No hay usuario
      return res.status(404).json({message: 'Sesion no encontrada' });
    }

    res.json(sesion); //Resultado

  }catch(error){  //Si  hay error en la consulta se muestra el mensaje de error
    res.status(500).json({ error: 'Error al buscar la sesión' });
  }
}

//Seleccionar todas las sesiones dado un array de Ids de sesiones de una clase
exports.getSesionByIds = async(req, res) => {
  try {
    const vectorIds = req.params.arrayIds;
    const rawIds = vectorIds.split(',').filter(id => id.trim() !== '');

     if (rawIds.length === 0) {
      return res.status(400).json({ message: 'No existen sesiones' });
    }

    //Convertir cada string en ObjectIds
    let vectorObjectIds;
    try{
      vectorObjectIds = rawIds.map(id => {
        return new ObjectId(id);
      });
    } catch(error){
      return res.status(400).json({message: error.message});
    }

    const sesiones = await sesionModel.findSesionByArrayIds(req.app.locals.db, vectorObjectIds);
    if(!sesiones || sesiones.length === 0){
       return res.status(404).json({message: 'Sesiones no encontradas' });
    }

    return res.json(sesiones);

  } catch (error) {
    res.status(500).json({ error: 'Error al obtener las sesiones' });
  }

}

//Seleccionar un usuario según su nombre o apellidos
exports.getSesionByName = async(req, res) => {
  try{
    const { value } = req.params; //tomar el valor desde la URL    
    const sesion = await sesionModel.findSesionByName(req.app.locals.db, value);

    if(!sesion || sesion.length === 0){
       return res.status(404).json({message: 'Sesion no encontrada' });
    }

    res.json(sesion); 

  } catch(error) {
    res.status(500).json({ error: 'Error al buscar la sesión' });
  }
};

//Eliminar una sesión pasandole el Id
exports.deleteAndReorder = async(req, res) => {
  try{
    const idstr = req.params.id; 
    const claseIdstr  = req.params.claseId;
    const claseSesionesstr = req.params.claseSesiones;

    const sesionId = new ObjectId(idstr);
    const idClase = new ObjectId(claseIdstr);

    const idsSesiones = claseSesionesstr.split(',').filter(s => s.trim() !== '');
    const sesionesClase = idsSesiones.map(x => new ObjectId(x));

    const result = await sesionModel.deleteAndReorder(req.app.locals.db, sesionId, idClase, sesionesClase);

    if(!result){
       return res.status(404).json({message: 'Sesión no encontrada' });
    }

    return res.json({ message: 'Sesión eliminada' }); 

  } catch(error) {
    console.error('Error en deleteAndReorder:', error);
    res.status(500).json({ error: 'Error al eliminar la sesión' });
  }
};

//Modificar una sesión pasandole el Id
exports.updateAndReorder = async(req, res) => {
  try{
    const sesionIdStr = req.params.id;
    const claseSesionesStr = req.params.claseSesiones;

    //Convertir a ObjectId el _id de sesion y los _ids de las sesiones de las clases
    const sesionId = new ObjectId(sesionIdStr);

    const ids = claseSesionesStr.split(',');
    const clasesSesiones = [];
    for(const i of ids){
      clasesSesiones.push(new ObjectId(i));
    }

    //Extraer del body los campos a actualizar
    const { Parte, Nombre, Enlace, Fecha, Duracion } = req.body;
    const parteInt = parseInt(Parte, 10);
    const duracionInt = parseInt(Duracion, 10);
    const fechaObj = new Date(Fecha);

    const sesionEnviar = {
      Parte:    parteInt,
      Nombre,
      Enlace,
      Fecha:    fechaObj,
      Duracion: duracionInt  
    }

    const result = await sesionModel.updateAndReorder(req.app.locals.db, sesionId, sesionEnviar, clasesSesiones);

    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'No se encontró la sesión con ese ID.' });
    }

    const sesionActualizada = await sesionModel.getSesionById(req.app.locals.db, sesionId);

     return res.status(200).json(sesionActualizada);

  } catch(error){
    console.error('Error en updateOneSession:', error);
    res.status(500).json({ error: 'Error al actualizar la sesión '});
  }
};

