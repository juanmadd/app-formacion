const clasesModel = require('../Model/clasesModel.js');
const sesionModel = require('../Model/sesionModel.js');
const { ObjectId, Binary, Double, Int32 } = require('mongodb');


//Seleccionar todas las clases
exports.getAllClases = async (req, res) => {
  try {
    const clases = await clasesModel.getAllClases(req.app.locals.db);
    res.json(clases);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener las clases' });
  }
};

//Insertar una clase
exports.createClase = async (req, res) => {
  try {

    //Modificar con los datos de las clases
    const {sesiones, id, Nombre, Tematica, Descripcion, Precio, FechaInicio, FechaFin, Particular, ImagenPortada, Plazas}  = req.body;
    
    //Insertar datos de sesiones en Sesion
    const Id_Sesion = [];
    for (const s of sesiones) {
      const partesInt = parseInt(s.Parte, 10);
      const duracionInt = parseInt(s.Duracion, 10);

      const sesObj = {
        Parte:    new Int32(partesInt),
        Nombre:   s.Nombre,
        Fecha:    new Date(s.Fecha),
        Enlace:   s.Enlace,
        Duracion: new Int32(duracionInt)
      };
      const resultSes = await sesionModel.createSesion(req.app.locals.db, sesObj);
      Id_Sesion.push(resultSes.insertedId);
    }


    //Imagen de portada
    let imgB64 = ImagenPortada || '';
    if (imgB64.startsWith('data:')) imgB64 = imgB64.split(',')[1];
    const imgBuffer = imgB64 ? Buffer.from(imgB64, 'base64') : null;
    const imgBinary = imgBuffer ? new Binary(imgBuffer) : null;

    const precioNum = parseFloat(Precio);

    const plazasInt = parseInt(Plazas, 10);
   
    //Datos a enviar
    const newClase = {
      Id_Sesion: Id_Sesion.map(id => new ObjectId(id)),
      Id_Tutor: new ObjectId(id),
      Nombre, 
      Tematica, 
      Descripcion, 
      Precio: new Double(precioNum),
      FechaInicio: new Date(FechaInicio), 
      FechaFin: new Date(FechaFin), 
      Particular: Boolean(Particular), 
      ImagenPortada: imgBinary, 
      FechaSubida: new Date(),
      Plazas: new Int32(plazasInt),
    }   
    
    const result = await clasesModel.createClase(req.app.locals.db, newClase);
    res.status(201).json({ insertedId: result.insertedId });
  } catch (error) {
    res.status(400).json({ error: 'Error al crear la clase' });
  }
};

//Seleccionar una clase según Id
exports.getById = async (req, res) => {
  try {
    const { id } = req.params; //Tomar el id de los parámetros pasados   
    const clase = await clasesModel.getClaseById(req.app.locals.db, id);  //Enviamos la consulta mediante la función del modelo
    
    if(!clase){  //No hay clase
      return res.status(404).json({message: 'Clase no encontrada' });
    }

    res.json(clase); //Resultado

  }catch(error){  //Si  hay error en la consulta se muestra el mensaje de error
    res.status(500).json({ error: 'Error al buscar la clase' });
  }
}

//Seleccionar una clase según su nombre 
exports.getClaseByName = async (req, res) => {
  try{
    const { value } = req.params; //tomar el valor desde la URL    
    const clase = await clasesModel.findClaseByName(req.app.locals.db, value);

    if(!clase){
       return res.status(404).json({message: 'Clase no encontrada' });
    }

    res.json(clase); 

  } catch(error) {
    res.status(500).json({ error: 'Error al buscar la clase' });
  }
};


//Seleccionar clases según el tutor que lo ha subido
exports.getClaseByTutor = async (req, res) => {
  try{
    const { Id_Tutor } = req.params; //tomar el valor desde la URL    
    const clases = await clasesModel.findClaseByTutor(req.app.locals.db, Id_Tutor);

    if(!clases){
       return res.status(404).json({message: 'Clases no encontradas' });
    }

    res.json(clases); 

  } catch(error) {
    res.status(500).json({ error: 'Error al buscar las clases' });
  }
};

//Seleccionar clases con temáticas similares
exports.getClaseByTematica = async (req, res) => {
  try{
      const { array_tematicas } = req.params;
      const tematicas = array_tematicas.split(',');
  
      //Llamar al método del modelo para buscar clases con al menos una temática de la lista
      const clases = await clasesModel.findClasesByTematica(req.app.locals.db, tematicas);
  
      if (!clases || clases.length === 0) {
        return res.status(404).json({ message: 'No se encontraron clases con estas temáticas' });
      }
  
      res.json(clases);
    } catch (error) {
      res.status(500).json({ error: 'Error al buscar clases por temática' });
    }
};

//Eliminar una clase pasandole el Id
exports.delete = async (req, res) => {
  try{
    const { id } = req.params; //tomar el valor desde la URL
    

    const clase = await clasesModel.getClaseById(req.app.locals.db, id);
    if (!clase) {
      return res.status(404).json({ message: 'Clase no encontrada' });
    }

    //Eliminar sesiones de la clase
    if (Array.isArray(clase.Id_Sesion)) {
      for (const sesionId of clase.Id_Sesion) {
        await sesionModel.deleteAndReorder(req.app.locals.db, sesionId, id, clase.Id_Sesion);
      }
    }

    const updateCampos = {
      Id_Sesion: null,
      Nombre: null,
      Tematica: null,
      Descripcion: null,
      FechaInicio: null,
      FechaFin: null,
      Particular: null,
      ImagenPortada: null,
      FechaSubida: null,
      Plazas:null
    }

    //Eliminar la clase
    const result = await clasesModel.deleteLogico(req.app.locals.db, id, updateCampos);

    if(!result){
       return res.status(404).json({message: 'Clase no encontrada' });
    }

    res.json({ message: 'Clase y sus sesiones eliminadas' }); 

  } catch(error) {
    res.status(500).json({ error: 'Error al eliminar la clase' });
  }
};

//Modificar una clase pasandole el Id
exports.update = async (req, res) => {
  try{
    const updated = await clasesModel.update(req.app.locals.db, req.params.id, req.body);
    if(!updated){
      return res.status(404).json({ error: 'Clase no encontrada o sin cambios'})
    }
    res.json(updated);

  } catch(error){
    res.status(500).json({ error: 'Error al actualizar la clase '});
  }
};

exports.insertAndUpdate = async (req, res) => {
  try{
    const idClase = new ObjectId(req.params.id);
    const sesiones = req.body.sesiones;

    //Insertar datos de sesiones en Sesion
    const Id_Sesion = [];
    for (const s of sesiones) {
      const partesInt = parseInt(s.Parte, 10);
      const duracionInt = parseInt(s.Duracion, 10);

      const sesObj = {
        Parte:    new Int32(partesInt),
        Nombre:   s.Nombre,
        Fecha:    new Date(s.Fecha),
        Enlace:   s.Enlace,
        Duracion: new Int32(duracionInt)
      };
      const resultSes = await sesionModel.createSesion(req.app.locals.db, sesObj);
      Id_Sesion.push(resultSes.insertedId);
    }

    const updateArray = await clasesModel.updateSesiones(req.app.locals.db, idClase, Id_Sesion);

    if(!updateArray){
      return res.status(404).json({ error: 'Clase no encontrada o sin cambios'})
    }

    //Recuperar los documentos completos de las sesiones insertadas
    const sesionesInsertadas = await sesionModel.findSesionByArrayIds(req.app.locals.db, Id_Sesion)
    //res.json(updateArray);
    return res.status(200).json(sesionesInsertadas);

  } catch(error){
        res.status(500).json({ error: 'Error al actualizar la clase '});
  }

}
