const cursosModel = require('../Model/cursosModel.js');
const fs            = require('fs');
const path          = require('path');
const { ObjectId, Binary, Double, Int32 } = require('mongodb');
const comprasModel = require('../Model/comprasModel.js');

//Seleccionar todos los cursos
exports.getAllCursos = async (req, res) => {
  try {
    const cursos = await cursosModel.getAllCursos(req.app.locals.db);
    res.json(cursos);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener los cursos' });
  }
};

//Insertar un curso
exports.createCurso = async (req, res) => {
  try {

    //Modificar con los datos de los cursos
    const {id, Nombre, Tematica, Descripcion, Precio, Duracion, ImagenPortada, Archivos}  = req.body;
    
    //Imagen de portada
    let imgB64 = ImagenPortada || '';
    if (imgB64.startsWith('data:')) imgB64 = imgB64.split(',')[1];
    const imgBuffer = imgB64 ? Buffer.from(imgB64, 'base64') : null;
    const imgBinary = imgBuffer ? new Binary(imgBuffer) : null;

    //Archivos zip
    let zipB64 = Archivos || '';
    if (zipB64.startsWith('data:')) zipB64 = zipB64.split(',')[1];
    const zipBuffer = zipB64 ? Buffer.from(zipB64, 'base64') : null;
    const zipBinary = zipBuffer ? new Binary(zipBuffer) : null;

    const precioNum = parseFloat(Precio);
    if (Number.isNaN(precioNum)) throw new Error('Precio inválido');

    const duracionInt = parseInt(Duracion, 10);
    if (!Number.isInteger(duracionInt)) throw new Error('Duración inválida');

    //Datos a enviar
    const newCurso = {
      Id_Tutor: new ObjectId(id), 
      Nombre, 
      Tematica, 
      Descripcion, 
      Precio: new Double(precioNum),
      Duracion: new Int32(duracionInt), 
      ImagenPortada: imgBinary,
      FechaSubida: new Date(),
      Archivos: zipBinary,
    }  
        
    const result = await cursosModel.createCurso(req.app.locals.db, newCurso);
    res.status(201).json({ insertedId: result.insertedId });
  } catch (error) {
    console.error('fallo en createCurso:', error);
    res.status(400).json({ error: 'Error al crear el curso' });
  }
};

//Seleccionar un curso según Id
exports.getById = async (req, res) => {
  try {
    const { id } = req.params; //Tomar el id de los parámetros pasados   
    const curso = await cursosModel.getCursoById(req.app.locals.db, id);  //Enviamos la consulta mediante la función del modelo
    
    if(!curso){  //No hay curso
      return res.status(404).json({message: 'Curso no encontrado' });
    }

    res.json(curso); //Resultado

  }catch(error){  //Si  hay error en la consulta se muestra el mensaje de error
    res.status(500).json({ error: 'Error al buscar el curso' });
  }
}

//Seleccionar un curso según su nombre 
exports.getCursoByName = async (req, res) => {
  try{
    const { value } = req.params; //tomar el valor desde la URL    
    const curso = await cursosModel.findCursoByName(req.app.locals.db, value);

    if(!curso){
       return res.status(404).json({message: 'Curso no encontrado' });
    }

    res.json(curso); 

  } catch(error) {
    res.status(500).json({ error: 'Error al buscar el curso' });
  }
};

//Seleccionar una clase según el tutor que lo ha subido
exports.getCursoByTutor = async (req, res) => {
  try{
    const { Id_Tutor } = req.params; //tomar el valor desde la URL    
    const cursos = await cursosModel.findCursoByTutor(req.app.locals.db, Id_Tutor);

    if(!cursos){
       return res.status(404).json({message: 'cursos no encontradas' });
    }

    res.json(cursos); 

  } catch(error) {
    res.status(500).json({ error: 'Error al buscar los cursos' });
  }
};

//Seleccionar clases con temáticas similares
exports.getCursosByTematica = async (req, res) => {
  try{
    const { array_tematicas } = req.params;
    const tematicas = array_tematicas.split(',');

    //Llamar al método del modelo para buscar cursos con al menos una temática de la lista
    const cursos = await cursosModel.findCursosByTematica(req.app.locals.db, tematicas);

    if (!cursos || cursos.length === 0) {
      return res.status(404).json({ message: 'No se encontraron cursos con estas temáticas' });
    }

    res.json(cursos);
  } catch (error) {
    res.status(500).json({ error: 'Error al buscar cursos por temática' });
  }
};

exports.descargarCurso = async (req, res) => {
  try{
    const { cursoId } = req.params;
    const { usuarioId } = req.query;
    
    //Verificar que el usuario compró el curso
    const comprasUsuario = await comprasModel.findComprasByUser(req.app.locals.db, usuarioId);
    const cursoComprado = comprasUsuario.some(compra => 
      Array.isArray(compra.Id_Contenido) && 
      compra.Id_Contenido.find(id => id.toString() === cursoId.toString())
    );

    if(!cursoComprado) return res.status(403).json({ error: 'No tienes acceso a descargar el curso'});
  
    const curso = await cursosModel.getCursoById(req.app.locals.db, cursoId);
    if(!curso) return res.status(404).json({ error: 'Curso no encontrado' });
    
    if(!curso.Archivos) return res.status(404).json({error: 'No hay archivo para descargar'});

    //Convertir el Binary a Buffer de Node
    const bsonBin = curso.Archivos;
    const buf = Buffer.isBuffer(bsonBin.buffer) ? bsonBin.buffer : Buffer.from(bsonBin.buffer);
  
    const nombreFichero = `${curso.Nombre.replace(/\s+/g, '_')}.zip`;

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${nombreFichero}"`
    );
    res.setHeader('Content-Length', buf.length);

    return res.end(buf);
  } catch(error) {
    console.error('Error en descargarCurso: ', error);
    return res.status(500).json({ error: 'Error al procesar la descarga'});
  }
};

//Eliminar un curso pasandole el Id
exports.delete = async (req, res) => {
  try{
    const { id } = req.params; //tomar el valor desde la URL

    const curso = await cursosModel.getCursoById(req.app.locals.db, id);
    if (!curso) {
      return res.status(404).json({ message: 'Curso no encontrado' });
    }

    const updateCampos = {
      Nombre: null,
      Tematica: null,
      Descripcion: null,
      Duracion: null,
      ImagenPortada: null,
      FechaSubida: null,
    };
    
    const result = await cursosModel.deleteLogico(req.app.locals.db, id, updateCampos);
    if(!result){
       return res.status(404).json({message: 'Curso no encontrado' });
    }

    res.json({ message: 'Curso eliminado' }); 

  } catch(error) {
    res.status(500).json({ error: 'Error al eliminar el curso' });
  }
};

//Modificar un curso pasandole el Id
exports.update = async (req, res) => {
  try{
    const updated = await cursosModel.update(req.app.locals.db, req.params.id, req.body);
    
    if(!updated){
      return res.status(404).json({ error: 'Curso no encontrado o sin cambios'})
    }
    res.json(updated);

  } catch(error){
    res.status(500).json({ error: 'Error al actualizar el curso '});
  }
};

