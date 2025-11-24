const resennasModel = require('../Model/resennasModel.js');
const usuarioModel = require('../Model/userModel.js');
const claseModel = require('../Model/clasesModel.js');
const cursoModel = require('../Model/cursosModel.js');
const { Binary } = require('mongodb');
const ObjectId = require('mongodb').ObjectId;
const Double = require('mongodb').Double;


//Seleccionar todas las reseñas
exports.getAllResennas = async (req, res) => {
  try {
    const resennas = await resennasModel.getAllResennas(req.app.locals.db);
    res.json(resennas);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener las reseñas' });
  }
};

//Insertar una reseña
exports.createResenna = async (req, res) => {
  try {

    //Modificar con los datos de las clases
    const {Id_Usuario, Valoracion, Fecha, Titulo, Descripcion, Id_Contenido}  = req.body;
       
    //Datos a enviar
    const newResenna = {
      Id_Usuario: new ObjectId(Id_Usuario), 
      Valoracion: new Double(Valoracion),
      Fecha: new Date(), 
      Titulo, 
      Descripcion, 
      Id_Contenido: new ObjectId(Id_Contenido)
    }   
    
    const result = await resennasModel.createResenna(req.app.locals.db, newResenna);
    res.status(201).json({ insertedId: result.insertedId });
  } catch (error) {
    res.status(400).json({ error: 'Error al crear la clase' });
  }
};

//Seleccionar una reseña según Id
exports.getResennaById = async (req, res) => {
  try {
    const { id } = req.params; //Tomar el id de los parámetros pasados   
    const resenna = await resennasModel.getResennaById(req.app.locals.db, id);  
    
    if(!resenna){  //No hay clase
      return res.status(404).json({message: 'Reseña no encontrada' });
    }

    res.json(resenna); //Resultado

  }catch(error){  //Si  hay error en la consulta se muestra el mensaje de error
    res.status(500).json({ error: 'Error al buscar la reseña' });
  }
}

//Seleccionar una reseña según su nombre 
exports.getResennasByIdContenido = async (req, res) => {
  try{
    const { idContenido } = req.params; //tomar el valor desde la URL    
    const resenna = await resennasModel.getResennasByIdContenido(req.app.locals.db, idContenido);

    if(!resenna){
       return res.status(404).json({message: 'Reseña no encontrada' });
    }

    res.json(resenna); 

  } catch(error) {
    res.status(500).json({ error: 'Error al buscar la reseña' });
  }
};

exports.getResennaByIdUserIdContenido = async (req, res) => {
  try{
    const { idUsuario, idContenido } = req.params;   
    const resultado = await resennasModel.getResennasByIdUserIdContenido(req.app.locals.db, idUsuario, idContenido);

    if(resultado.length === 0){
      return res.status(404).json({ message: 'Reseña no encontrada' });
    }
    
    res.json(resultado);

  }catch(error) {
    res.status(500).json({ error: 'Error al buscar las reseñas'});
  }
}

//Obtener reseñas para el administrador
exports.getResennasAdmin = async (req, res) => {
  try{
    const todasResennas = await resennasModel.getAllResennas(req.app.locals.db);

    console.log(`[getResennasAdmin] getAllResennas devolvió ${todasResennas.length} elementos`);

    const resultado = await Promise.all(
      todasResennas.map(async (r, indice) => {
        console.log(`\n [getResennasAdmin] Procesando reseña[${indice}] con _id=${r._id}`);

        //Datos usuario que hizo la reseña
        let cliente = null;
        try{
          cliente = await usuarioModel.getUserById(req.app.locals.db, r.Id_Usuario);
          console.log(`Cliente encontrado: ${cliente ? cliente.Usuario : "null"}`);

        } catch(error){
          console.error(`Error obteniendo usuario ${r.Id_Usuario}:`, error);
          cliente = null;
        } 

        //Contenido, probamos en clase
        let contenido = null;
        let tipoContenido = null;
        try{
          contenido = await claseModel.getClaseById(req.app.locals.db, r.Id_Contenido);
          if(contenido) tipoContenido = "clase";
          console.log(`Encontrada Clase con _id=${r.Id_Contenido}, Nombre="${contenido.Nombre}"`);

        } catch(error){
          contenido=null;
        }

        //Si no se encuentra en clase, buscamos en curso
        if(!contenido){
          try{
            contenido = await cursoModel.getCursoById(req.app.locals.db, r.Id_Contenido);
            if(contenido) tipoContenido = "curso";
            console.log(`    → Encontrado Curso con _id=${r.Id_Contenido}, Nombre="${contenido.Nombre}"`);
          } catch(error) {
            contenido=null;
          }
        }

        //Si no está en clase ni curso se devuelve null
        let tutor=null;
        if(contenido){
          try{
            tutor = await usuarioModel.getUserById(req.app.locals.db, contenido.Id_Tutor);
            console.log(`    → Tutor encontrado: ${tutor ? tutor.Usuario : "null"}`);

          } catch(error){
            console.error(`Error obteniendo tutor ${contenido.Id_Tutor}:`, error);
            tutor = null;
          }
        }

        return {
          ...r,
          usuario: cliente ? { _id: cliente._id, Usuario: cliente.Usuario } : null,  
          contenido: contenido 
            ? {
                _id: contenido._id, 
                Nombre: contenido.Nombre, 
                tutor: tutor ? {_id: tutor._id, Usuario: tutor.Usuario} : null ,
                tipo: tipoContenido
              } 
            : null,
        };

      }));

    console.log(`[getResennasAdmin] Mapeado final, devolviendo ${resultado.length} objetos`);
    return res.status(200).json(resultado)
  } catch(error){
    console.error("Error al obtener las reseñas", error);
    return res.status(500).json({error: "Erro al obtener las reseñas en el servidor"})
  }
}

//Eliminar una reseña pasandole el Id
exports.delete = async (req, res) => {
  try{
    const { id } = req.params; //tomar el valor desde la URL
    const result = await resennasModel.delete(req.app.locals.db, id);

    if(!result){
       return res.status(404).json({message: 'Reseña no encontrada' });
    }

    res.json({ message: 'Reseña eliminada' }); 

  } catch(error) {
    res.status(500).json({ error: 'Error al eliminar la reseña' });
  }
};

//Modificar una reseña pasandole el Id
exports.update = async (req, res) => {
  try{
    const updated = await resennasModel.update(req.app.locals.db, req.params.id, req.body);
 
    if(!updated){
      return res.status(404).json({ error: 'Reseña no encontrada o sin cambios'})
    }
    res.json(updated);
  } catch(error){
    res.status(500).json({ error: 'Error al actualizar la reseña '});
  }
};