const getComprasCollection = (db) => db.collection('Compra');
const usuarioModel = require('../Model/userModel.js');
const claseModel = require('../Model/clasesModel.js');
const cursoModel = require('../Model/cursosModel.js');

const ObjectId = require('mongodb').ObjectId;

//Seleccionar todas las compras
exports.getAllCompras = async (db) => {
  return await getComprasCollection(db).find().toArray();
};

//Insertar una nueva compra
exports.createCompra = async (db, comprasData) => {
  return await getComprasCollection(db).insertOne(comprasData);
};

//Seleccionar una compra según Id
exports.getCompraById = async (db, id) => {
  return await getComprasCollection(db).findOne({ _id: new ObjectId(id) });
};

//Seleccionar compras según el cliente
exports.findComprasByUser = async(db, value) => {
  return await getComprasCollection(db).find(
    { Id_Usuario: new ObjectId(value) }, 
  ).toArray();
};

//Seleccionar compras según contenido
exports.findComprasByContenido = async(db, value) => {
  return await getComprasCollection(db).find(
    { Id_Contenido: {$in: [new ObjectId(value)]} }
  ).toArray();
}

//Seleccionar compra por código
exports.findComprasByCodigo = async (db, value) => {
  return await getComprasCollection(db).findOne({
    Codigo: value
  });
};

exports.findComprasByContenidoyUsuario = async (db, idContenido, idUsuario) => {
  return await getComprasCollection(db).findOne({
    Id_Usuario: new ObjectId(idUsuario),
    Id_Contenido: {$in: [new ObjectId(idContenido)]},
    ProductosDevueltos: { $nin: [new ObjectId(idContenido)] }
  },
  {
      sort: { Fecha: -1 }
  })
}

exports.actualizarDevolucionCompra = async (db, idCompra, idProd) =>{
  return await getComprasCollection(db).updateOne(
      { _id: new ObjectId(idCompra)},
      {
        $addToSet: { ProductosDevueltos: new ObjectId(idProd) }
      }
  );
}

//Seleccionar compras para administrador
exports.findComprasAdmin = async(db) => {

    //Desglosamos por Id_Contenido
    const pipeline = [
      { $unwind: "$Id_Contenido" },
      { 
        $addFields: {
          ProductosDevueltos: { $ifNull: ["$ProductosDevueltos", []]}
        }
      }
    ];

    let comprasDesglosadas;
    try{
      comprasDesglosadas = await getComprasCollection(db).aggregate(pipeline).toArray();
    } catch(error){
      console.error(">>> Error en aggregate(findComprasAdmin):", error);
      throw aggError;
    }

    //Recorrer cada subcompra
    const resultado = await Promise.all(
      comprasDesglosadas.map(async (c) => {
        const compraObj = {
          ...c,
          Precio: parseFloat(c.Precio),
          ProductosDevueltos: Array.isArray(c.ProductosDevueltos)
            ? c.ProductosDevueltos
            : [],
        };

        //Intentamos cargar Clase
        let producto = null;
        let tutorUsuario = null;
        try {
          producto = await claseModel.getClaseById(db, compraObj.Id_Contenido);
          if (producto && producto.Id_Tutor) {
              // Si existe, buscar tutor en la clase
              const tutor = await usuarioModel.getUserById(db, producto.Id_Tutor);
              if (tutor) {
                tutorUsuario = { _id: tutor._id, Usuario: tutor.Usuario };
              }
            }
        } catch {
          producto = null;
        }

        if (!producto) {
          try {
            producto = await cursoModel.getCursoById(db, compraObj.Id_Contenido);
            if (producto && producto.Id_Tutor) {
              // Si existe como Curso, buscar tutor en el curso
                const tutor = await usuarioModel.getUserById(db, producto.Id_Tutor);
                if (tutor) {
                  tutorUsuario = { _id: tutor._id, Usuario: tutor.Usuario };
                }
              }
          } catch {
            producto = null;
          }
        }


      let clienteUsuario = null;
      try {
        const cliente = await usuarioModel.getUserById(db, compraObj.Id_Usuario);
        if (cliente) {
          clienteUsuario = { _id: cliente._id, Usuario: cliente.Usuario };
        }
      } catch {
        clienteUsuario = null;
      }

      //Marcar si devuelto
      const devuelto = compraObj.ProductosDevueltos
        .map((oid) => oid.toString())
        .includes(compraObj.Id_Contenido.toString());

      return {
        ...compraObj,
        producto,           
        cliente: clienteUsuario, 
        tutor: tutorUsuario,    
        devuelto,
      };
    })
  );

  return resultado;
}

//Seleccionar compras según el tutor que ha vendido el contenido
exports.findComprasByTutor = async(db, value) => {
  const tutorId = new ObjectId(value);

  //Obtener Ids de las clases creadas por el tutor
  const clases = await db.collection('Clase')
    .find({ Id_Tutor: tutorId})
    .toArray();

  //Obtener Ids de los cursos creados por el tutor
  const cursos = await db.collection('Curso')
    .find({ Id_Tutor: tutorId})
    .toArray();

  //Combinar los ids
  const contenidoIds = [
    ...clases.map(clase => clase._id),
    ...cursos.map(curso => curso._id)
  ];

  //Verificar si hay contenidos para evitar consultas innecesarias
  if(contenidoIds.length === 0){
    return [];
  }

  //Buscar en compras aquellas que contengan alguno de estos contenidos
  //Compra agrupa varios contenido, se separa cada contenido de Id_Contenido como una compra independiente
  //$unwind descompone Id_Contenido en documentos individuales
  //$match filtra los documentos en los que el Id_contenido pertenezca al tutor
  const compras = await getComprasCollection(db).aggregate([
    { $unwind: "$Id_Contenido" },
    { $match: { Id_Contenido: { $in: contenidoIds } } }
  ]).toArray();

  const comprasArray = compras.map(compra => {
    return {
      ...compra,
      _id: new ObjectId(compra._id),
      Codigo: compra.Codigo,
      Fecha: compra.Fecha,
      Precio: parseFloat(compra.Precio),
      Id_Contenido: new ObjectId(compra.Id_Contenido),
      Id_Usuario: new ObjectId(compra.Id_Usuario)
    }
  })

  return comprasArray;

}

exports.findUltimoCodigo = async (db) => {
  return await getComprasCollection(db).findOne({}, {sort: { Codigo: -1}, projection: {Codigo: 1} });
}


//Eliminar una compra pasandole el Id
exports.delete = async (db, id) => {
  return await getComprasCollection(db).deleteOne({_id: new Object(id) });
}

//Eliminar contenido de Compra
exports.eliminarContenidoCompra = async (db, idCompra, idContenido) => {
  const resultado = await getComprasCollection(db).updateOne({ _id: new ObjectId(idCompra)},
  {
      $pull: {
        Id_Contenido: new ObjectId(idContenido),
        ProductosDevueltos: new ObjectId(idContenido),
      },
  });

  if(resultado.matchedCount === 0 || resultado.modifiedCount === 0){
    return resultado;
  }

  const compraActualizada = await getComprasCollection(db).findOne(
    { _id: new ObjectId(idCompra) },
    { projection: {Id_Contenido: 1 } }
  );

  const listaIdContenido = compraActualizada?.Id_Contenido;
  if (!Array.isArray(listaIdContenido) || listaIdContenido.length === 0) {
    //Si ya no queda ningún elemento en Id_Contenido, borramos toda la compra.
    const resultadoEliminar = await getComprasCollection(db).deleteOne({ _id: new ObjectId(idCompra) });
    return resultadoEliminar;
  }

  return resultado;
};


//Modificar una compra pasandole el Id ?
exports.update = async(db, id, updateData) => {
  delete updateData._id; 
  return await getComprasCollection(db).updateOne(
    { _id: new ObjectId(id) },
    { $set: updateData }
  );
};