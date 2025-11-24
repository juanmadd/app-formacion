const mensajesModel = require('../Model/mensajesModel.js');
const usuariosModel = require('../Model/userModel.js');
const { Binary } = require('mongodb');
const ObjectId = require('mongodb').ObjectId;

//Seleccionar todos los mensjaes
exports.getAllMensajes = async (req, res) => {
  try {
    const mensajes = await mensajesModel.getAllMensajes(req.app.locals.db);
    res.json(mensajes);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener los mensajes' });
  }
};

//Insertar un mensaje
exports.createMensaje = async (req, res) => {
  try {

    //Modificar con los datos de los mensajes
    const { Remitente, Destinatarios, Asunto, Contenido }  = req.body;
    
    //Remitente: pasamos el _id del usuario que envía el mensaje y lo convertimos a ObjectId
    const Id_Remitente = new ObjectId(Remitente);

    //Destinatarios, vienen como string y se convierte a ObjectId
    const destIds = JSON.parse(Destinatarios).map(id => new ObjectId(id));

    //Fecha
    const Fecha = new Date();

    //Archivo Adjunto
    let ArchivoAdjunto = null;
    if (req.file && req.file.buffer) {
      let base64Data = req.file.buffer.toString('base64');
      ArchivoAdjunto = {
        data: Binary.createFromBase64(base64Data, 0),
        contentType: req.file.mimetype,
        filename: req.file.originalname
      };
    }

    /*let ContenidoFinal = Contenido;
    if (respuestaA) {
      ContenidoFinal = 
        `Mensaje como respuesta a <a href="/mensajes/${respuestaA}">${Asunto}</a>\n\n${Contenido}`;
    }*/
   
    //Datos a enviar
    const newMensaje = {
      Id_Remitente, 
      Asunto,
      Contenido, 
      ArchivoAdjunto, 
      Fecha
    };

    //Insertar en colección mensajes
    const { insertedId } = await mensajesModel.createMensaje(req.app.locals.db, newMensaje);
    
    //Insertar en Id_Mensajes de cada destinatario
    
    await Promise.all(destIds.map(idDest =>
      usuariosModel.pushMensajeRecibido(req.app.locals.db, new ObjectId(idDest), insertedId)
    ));


    return res.status(201).json({ insertedId });
  } catch (error) {
    console.error('Error en createMensaje:', error);
    return res.status(400).json({ error: 'Error al crear el mensaje' });
  }
};

//Seleccionar un mensaje según Id
exports.getById = async (req, res) => {
  try {
    const { id } = req.params; //Tomar el id de los parámetros pasados   
    const m = await mensajesModel.getMensajeById(req.app.locals.db, id);  //Enviamos la consulta mediante la función del modelo
    
    if(!m){  //No hay clase
      return res.status(404).json({message: 'Mensaje no encontrado' });
    }

    // Populate remitente
    const remitUser = await usuariosModel.getUserById(req.app.locals.db, m.Id_Remitente);
    const remitente = remitUser ? remitUser.Usuario : null;

    // Populate destinatarios: buscamos todos los usuarios que tengan este mensaje en su Id_Mensaje
    const usuariosDest = await req.app.locals.db
      .collection('Usuario')
      .find({ Id_Mensaje: m._id })
      .project({ Usuario: 1 })
      .toArray();
    const destinatarios = usuariosDest.map(u => u.Usuario);

    // Construimos el objeto final
    const mensaje = {
      ...m,
      remitente,
      destinatarios,
    };

    res.json(mensaje); //Resultado

  }catch(error){  //Si hay error en la consulta se muestra el mensaje de error
    res.status(500).json({ error: 'Error al buscar el mensaje' });
  }
}

exports.downloadArchivo = async (req, res) => {
  try {
    const { id } = req.params;
    const msg = await mensajesModel.getMensajeById(req.app.locals.db, id);
    if (!msg || !msg.ArchivoAdjunto) {
      return res.status(404).send('Sin archivo');
    }

    const { data: bsonBin, contentType, filename } = msg.ArchivoAdjunto;
    // bsonBin es instancia de Binary
    // su contenido en Node está en bsonBin.buffer
    const buf = Buffer.isBuffer(bsonBin.buffer)
      ? bsonBin.buffer
      : Buffer.from(bsonBin.buffer);

    res.setHeader('Content-Type', contentType || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename || 'adjunto.bin'}"`
    );
    res.setHeader('Content-Length', buf.length);

    return res.end(buf);
  } catch (err) {
    console.error('Error al descargar archivo:', err);
    return res.status(500).json({ error: err.message });
  }
 };

//Get mensajes recibidos del usuario
exports.getRecibidos = async (req, res) => {
  try {
    const userId = req.params.id;

    //Busca el array de Id_Mensajes en el usuario
    const usuario = await usuariosModel.getUserById(req.app.locals.db, userId);
    if (!usuario) return res.status(404).json({ message: 'Usuario no encontrado' });

    //Obtiene todos los mensajes cuyo _id está en ese array
    const msgs = await mensajesModel.getByIds(req.app.locals.db, usuario.Id_Mensaje);

    //Populate remitente y destinatario
    const populated = await Promise.all(msgs.map(async m => {
      const remit = await usuariosModel.getUserById(req.app.locals.db, m.Id_Remitente);
      return {
        ...m,
        remitente: remit ? remit.Usuario : null,
        destinatarios: usuario.Usuario,
      };
    }));

    res.json(populated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

//Get mensajes enviados del usuario
exports.getEnviados = async (req, res) => {
  try {
    const userId = new ObjectId(req.params.id);

    //Trae todos los mensajes donde Id_Remitente el id del usuario
    const msgs = await mensajesModel.findByRemitente(req.app.locals.db, userId);

    //Populate remitente y destinatario
    const resultado = await Promise.all(
      msgs.map(async m => {
        //Nombre del remitente
        const remitUser = await usuariosModel.getUserById(req.app.locals.db, m.Id_Remitente);
        const remitente = remitUser ? remitUser.Usuario : null;

        // Buscar destinatario o destinatarios: usuarios que tienen este mensaje en Id_Mensaje
        const usuariosDestinatarios = await req.app.locals.db.collection('Usuario').find({ Id_Mensaje: m._id }).project({ Usuario: 1 }).toArray(); 

        const destinatarios = usuariosDestinatarios.map(u => u.Usuario);


        return {
          ...m,
          remitente,
          destinatarios,
        };
      })
    );

    res.json(resultado);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

//Mensajes recibidos nuevos desde una fecha
exports.getNuevos = async (req, res) => {
  try {
    const userId = req.params.id;
    const sinceIso = req.query.since;

    if (!sinceIso) return res.status(400).json({ error: "Falta parámetro since" });

    const sinceDate = new Date(sinceIso);
    if (isNaN(sinceDate.getTime())) {
      return res.status(400).json({ error: "Fecha inválida" });
    }

    // Buscar usuario y su array de mensajes
    const usuario = await usuariosModel.getUserById(req.app.locals.db, userId);
        
    if (!usuario || !Array.isArray(usuario.Id_Mensaje)) {
      return res.status(404).json({ message: 'Usuario no encontrado o sin mensajes' });
    }

    const userObjectId = new ObjectId(userId);

    const nuevos = await req.app.locals.db.collection('Mensaje').find({
      _id: { $in: usuario.Id_Mensaje },
      Fecha: { $gt: sinceDate },
      Id_Remitente: { $ne: userObjectId }
    }).toArray();


    // Populate remitente y destinatario
    const populated = await Promise.all(nuevos.map(async m => {
      const remitente = await usuariosModel.getUserById(req.app.locals.db, m.Id_Remitente);
      return {
        ...m,
        remitente: remitente ? remitente.Usuario : null,
        destinatarios: usuario.Usuario,
      };
    }));

    res.json(populated);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
};

//Eliminar un mensaje pasandole el Id
exports.delete = async (req, res) => {
  try {
    const { id } = req.params; //tomar el valor desde la URL

    // Ejecutar deleteOne
    const result = await mensajesModel.delete(req.app.locals.db, id);
 
    // Si se eliminó, devolver 200 con mensaje de éxito
    if (result.deletedCount === 1) {
        return res.status(200).json({ message: 'Mensaje eliminado' });
    }
    // Si no se eliminó ningún documento, devolver 404
    else return res.status(404).json({ message: 'Mensaje no encontrado' });

  } catch (error) {
    console.error('Error al eliminar mensaje:', error);
    return res.status(500).json({ error: 'Error al eliminar el mensaje' });
  }
};

