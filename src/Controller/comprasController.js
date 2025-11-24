const comprasModel = require('../Model/comprasModel.js');
const { Binary } = require('mongodb');
const ObjectId = require('mongodb').ObjectId;

//Seleccionar todos los usuarios
exports.getAllcompras = async (req, res) => {
  try {
    const compras = await comprasModel.getAllCompras(req.app.locals.db);
    res.json(compras);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener las compras' });
  }
};

//Insertar una nueva compra
exports.createcompras = async (req, res) => {
  try {
    const {Codigo, Fecha, Precio, Id_Contenido, Id_Usuario }  = req.body;
       
    const newCompra = {
      Codigo, 
      Fecha: new Date(Fecha), 
      Precio, 
      Id_Contenido, 
      Id_Usuario
    }   
    
    const result = await comprasModel.createCompra(req.app.locals.db, newCompra);
    res.status(201).json({ insertedId: result.insertedId });
  } catch (error) {
    res.status(400).json({ error: 'Error al crear la compra' });
  }
};

//Seleccionar un usuario según Id
exports.getById = async (req, res) => {
  try {
    const { id } = req.params; //Tomar el id de los parámetros pasados   
    const compra = await comprasModel.getCompraById(req.app.locals.db, id);  //Enviamos la consulta mediante la función del modelo
    
    if(!compra){  //No hay compra
      return res.status(404).json({message: 'Compra no encontrada' });
    }

    res.json(compra); //Resultado

  }catch(error){  //Si  hay error en la consulta se muestra el mensaje de error
    res.status(500).json({ error: 'Error al buscar la compra' });
  }
}

//Comprobar si un usuario ha comprado un contenido
exports.comprobarCompra = async (req, res) => {
  try {
    const { idUsuario, idContenido } = req.params; //Tomar el id de los parámetros pasados   
    const compra = await comprasModel.findComprasByContenidoyUsuario(req.app.locals.db, idContenido, idUsuario);  //Enviamos la consulta mediante la función del modelo
    
    if(!compra){  //No hay compra
      return res.json({ comprado: false });
    }

    else return res.json({ comprado: true, compraId: compra._id.toString() });

  }catch(error){  //Si  hay error en la consulta se muestra el mensaje de error
    res.status(500).json({ error: 'Error al buscar la compra' });
  }
}

//Obtener compras para administrador
exports.getComprasAdmin = async (req, res) => {
  try {
    const compras = await comprasModel.findComprasAdmin(req.app.locals.db);
    return res.status(200).json(compras);
  } catch (error) {
    console.error("Error al obtener compras:", error);
    return res.status(500).json({ error: "Error al obtener las compras para admin" });
  }
}

//Seleccioanar compras según el cliente
exports.getcomprasByUser = async(req, res) => {
  try{
    const { value } = req.params; //tomar el valor desde la URL    
    const compras = await comprasModel.findComprasByUser(req.app.locals.db, value);

    if(!compras){
       return res.status(404).json({message: 'Compras no encontradas' });
    }

    res.json(compras); 

  } catch(error) {
    res.status(500).json({ error: 'Error al buscar el usuario' });
  }
};

//Seleccionar compras según el contenido
exports.getcomprasByContenido = async(req, res) => {
  try{
    const { value } = req.params; //tomar el valor desde la URL    
    const compras = await comprasModel.findComprasByContenido(req.app.locals.db, value);

    if(!compras){
       return res.status(404).json({message: 'Compras no encontradas' });
    }

    res.json(compras); 

  } catch(error) {
    res.status(500).json({ error: 'Error al buscar las compras' });
  }
};

//Seleccionar compra por código
exports.getcomprasByCodigo = async(req, res) => {
  try{
      const { value } = req.params;
      const compras = await comprasModel.findComprasByCodigo(req.app.locals.db, value);

      if(!compras){
        return res.status(404).json({message: 'Compras no encontradas' });
      }
 
      res.json(compras); 
 
    } catch(error) {
      res.status(500).json({ error: 'Error al buscar las compras' });
    }
};

//Seleccionar compras según el tutor que ha vendido el contenido
exports.getcomprasByTutor = async(req, res) => {
  try{
      const { value } = req.params;
      const compras = await comprasModel.findComprasByTutor(req.app.locals.db, value);

      if(!compras){
        return res.status(404).json({message: 'Compras no encontradas' });
      }
 
      res.json(compras); 
 
    } catch(error) {
      res.status(500).json({ error: 'Error al buscar las compras' });
    }
};

exports.eliminarContenidoCompra = async (req, res) => {
  const idCompra = req.params.idCompra;
  const idContenido = req.params.idContenido;

  try {
    const resultado = await comprasModel.eliminarContenidoCompra(
      req.app.locals.db,
      idCompra,
      idContenido
    );

    if (resultado.matchedCount === 0) {
      return res.status(404).json({ error: "Compra no encontrada" });
    }
    if (resultado.modifiedCount === 0) {
      return res
        .status(400)
        .json({ error: "El contenido no existía en la compra" });
    }

    return res
      .status(200)
      .json({ message: "Contenido eliminado de la compra" });
  } catch (error) {
    console.error("Error en removeContenidoFromCompra:", error);
    return res
      .status(500)
      .json({ error: "Error al eliminar el contenido de la compra" });
  }
}

//Eliminar una compra pasandole el Id
exports.delete = async(req, res) => {
  try{
    const { id } = req.params; //tomar el valor desde la URL
    const result = await comprasModel.delete(req.app.locals.db, id);

    if(!result){
       return res.status(404).json({message: 'compras no encontrado' });
    }

    res.json({ message: 'Compra eliminada' }); 

  } catch(error) {
    res.status(500).json({ error: 'Error al eliminar la compra' });
  }
};

//Modificar una compra pasandole el Id ?
exports.update = async(req, res) => {
  try{
    const updated = await comprasModel.update(req.params.id, req.body);
    if(!updated){
      return res.status(404).json({ error: 'Compra no encontrada o sin cambios'})
    }
    res.json({ message: 'Compra actualizada correctamente' });

  } catch(error){
    res.status(500).json({ error: 'Error al actualizar la compra '});
  }
};

