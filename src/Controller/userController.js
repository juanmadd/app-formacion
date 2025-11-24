const nodemailer = require('nodemailer');
const resetCodes = require('../Hooks/resetCodes.js');
const userModel = require('../Model/userModel.js');
const clasesModel = require('../Model/clasesModel.js');
const cursosModel = require('../Model/cursosModel.js');
const resennasModel = require('../Model/resennasModel');
const mensajesModel = require('../Model/mensajesModel');
const { Binary } = require('mongodb');
const ObjectId = require('mongodb').ObjectId;
const bcrypt = require('bcrypt');

let baseUrl;
if(process.env.NODE_ENV === 'development') baseUrl = 'http://localhost:8080';
else baseUrl='https://app-formacion.vercel.app';


const SALT_ROUNDS = 10;

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.SMTP_USER, 
    pass: process.env.SMTP_PASS, 
  },
});

//Seleccionar todos los usuarios
exports.getAllUsers = async (req, res) => {
  try {
    // Leemos el parámetro ?Tipo=Tutor (o cualquier otro valor)
    const filtro = {};
    if (req.query.Tipo) {
      filtro.Tipo = req.query.Tipo;
    }

    const users = await userModel.getAllUsers(req.app.locals.db, filtro);
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener los usuarios' });
  }
};

//Insertar un usuario
exports.createUser = async (req, res) => {
  try {
    const {Id_Mensaje, Nombre, Apellidos, Usuario, Contrasenna, Correo, FechaNacimiento, Tipo, ImagenPerfil, FechaCreacion, Tematicas }  = req.body;
    
    let base64Data = ImagenPerfil;
    if(base64Data && base64Data.startsWith('data:image')){
      base64Data = base64Data.split(',')[1]; // Eliminar el prefijo base64
    }

    if (typeof Contrasenna !== 'string') {
      throw new Error('La contraseña debe ser un string');
    }

     // Genera un salt y luego el hash; todo de manera asincrónica
    const salt = await bcrypt.genSalt(SALT_ROUNDS);
    const hashed = await bcrypt.hash(Contrasenna, salt);
   
    const newUser = {
      Id_Mensaje, 
      Nombre, 
      Apellidos, 
      Usuario, 
      Contrasenna: hashed,
      Correo, 
      FechaNacimiento: new Date(FechaNacimiento), 
      Tipo, 
      ImagenPerfil: base64Data ? Binary.createFromBase64(base64Data, 0) : null, // Convertir a Binary
      FechaCreacion: new Date(FechaCreacion),
      Tematicas,
    }   
    
    const result = await userModel.createUser(req.app.locals.db, newUser);
    res.status(201).json({ insertedId: result.insertedId });
  } catch (error) {
    res.status(400).json({ error: 'Error al crear usuario' });
  }
};

//Reestablecer contraseña (enviar correo al usuario)
exports.enviarReestablecimiento = async(req, res) => {
  const { email } = req.body;

  const user = await userModel.findUserByEmailorUsername(req.app.locals.db, email);
  if (!user) return res.json({ message: "Si existe, se enviará el email." });

  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expires = Date.now() + 10 * 60 * 1000; // 10 minutos

  resetCodes.set(email, { code, expires });

  const htmlContent = `
    <p>Hola ${user.Usuario || ""},</p>
    <p>Tu código para restablecer tu contraseña es:</p>
    <h2 style="color: #007bff;">${code}</h2>
    <p>Este código expirará en 10 minutos.</p>
    <p>Si no solicitaste este cambio, puedes ignorar este mensaje.</p>
    <br/>
    <p>Atentamente,<br/>Equipo de App-Formación</p>
  `;

  try {
    await transporter.sendMail({
      from: 'App Formación <app.formacioncorreo@gmail.com>',
      to: email,
      subject: 'Código para restablecer contraseña',
      html: htmlContent,
    });

    return res.json({ message: "Código enviado correctamente." });
  } catch (err) {
    console.error("Error al enviar el correo de restablecimiento:", err);
    return res
      .status(500)
      .json({ message: "Error interno al enviar el correo." });
  }
};

exports.reestablecerContrasenna = async(req, res) => {
  const { email, code, nuevaContrasenna } = req.body;
  try {
    const almacenado = resetCodes.get(email);
    if (!almacenado || almacenado.code !== code || Date.now() > almacenado.expires) {
      return res.status(400).json({ error: 'Código inválido o expirado' });
    }

    const user = await userModel.findUserByEmailorUsername(req.app.locals.db, email);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

    const mismaQueAnterior = await bcrypt.compare(nuevaContrasenna, user.Contrasenna);
    if (mismaQueAnterior) {
      return res.status(400).json({ error: 'La nueva contraseña no puede ser igual a la anterior' });
    }

    const salt = await bcrypt.genSalt(SALT_ROUNDS);
    const hashed = await bcrypt.hash(nuevaContrasenna.trim(), salt);

    const resultado = await userModel.update(req.app.locals.db, user._id, { Contrasenna: hashed });

    resetCodes.delete(email);
    return res.json({ message: 'Contraseña actualizada correctamente' });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al cambiar la contraseña' });
  }
}

//Seleccionar un usuario según Id
exports.getById = async (req, res) => {
  try {
    const { id } = req.params; //Tomar el id de los parámetros pasados   
    const user = await userModel.getUserById(req.app.locals.db, id);  //Enviamos la consulta mediante la función del modelo
    
    if(!user){  //No hay usuario
      return res.status(404).json({message: 'Usuario no encontrado' });
    }

    res.json(user); //Resultado

  }catch(error){  //Si  hay error en la consulta se muestra el mensaje de error
    res.status(500).json({ error: 'Error al buscar el usuario' });
  }
}

//Seleccioanar un usuario según email o user (login)
exports.getUserByEmailorUsername = async(req, res) => {
  try{
    const { value } = req.params; //tomar el valor desde la URL    
    const user = await userModel.findUserByEmailorUsername(req.app.locals.db, value);

    if(!user){
       return res.status(404).json({message: 'Usuario no encontrado' });
    }

    res.json(user); 

  } catch(error) {
    res.status(500).json({ error: 'Error al buscar el usuario' });
  }
};

//Comprobar contraseña
exports.comprobarContrasenna = async(req, res) => {
 try{
    const  {contrasennaIntroducida, contrasennaUsuario}  = req.body; 

    //Traducir contraseña de la base de datos (está hasheada)
    if (typeof contrasennaIntroducida !== 'string' || typeof contrasennaUsuario !== 'string') {
      return res.status(400).json({ error: 'Los parámetros deben ser strings' });
    }

    const coinciden = await bcrypt.compare(contrasennaIntroducida, contrasennaUsuario);
    return res.status(200).json({ coinciden });
  } catch(error) {
    res.status(500).json({ error: 'Error al buscar el usuario' });
  }
};

//Seleccionar un usuario según su nombre o apellidos
exports.getUserByNameorLastname = async(req, res) => {
  try{
    const { value } = req.params; //tomar el valor desde la URL    
    const user = await userModel.findUserByNameorLastname(req.app.locals.db, value);

    if(!user){
       return res.status(404).json({message: 'Usuario no encontrado' });
    }

    res.json(user); 

  } catch(error) {
    res.status(500).json({ error: 'Error al buscar el usuario' });
  }
};

exports.getUserByTematicas = async(req, res) => {
  try{
      const { array_tematicas } = req.params;
      const tematicas = array_tematicas.split(',');

      //Llamar al método del modelo para buscar cursos con al menos una temática de la lista
      const tutores = await userModel.findTutoresByTematica(req.app.locals.db, tematicas);

      if (!tutores || tutores.length === 0) {
        return res.status(404).json({ message: 'No se encontraron tutores con estas temáticas' });
      }

      res.json(tutores);
    } catch (error) {
      res.status(500).json({ error: 'Error al buscar tutores por temática' });
    }
};

//Consultar detalles de un tutor
exports.getDetalleTutor = async(req, res) => {
  try {
    const { id } = req.params;
    const detalle = await userModel.getDetalleTutor(req.app.locals.db, id);
    if (!detalle) {
      return res.status(404).json({ error: "Tutor no encontrado" });
    }
    res.json(detalle);
  } catch (err) {
    console.error("Error en getDetalleTutor:", err);
    res.status(500).json({ error: "Error al obtener detalle de tutor" });
  }
};

//Eliminar un usuario pasandole el Id
exports.delete = async (req, res) => {
  try{
    const id = req.params.id; //tomar el valor desde la URL
    const userId = new ObjectId(id);

    const mantenerDatos = req.query.mantenerDatos === 'true';

    //Buscamos al usuario que desea eliminar su cuenta
    const usuario = await userModel.getUserById(req.app.locals.db, userId);

    if (!usuario) {
      return res.status(404).json({ message: "Usuario no encontrado" });
    }

    //Si el usuario es tutor, eliminamos sus cursos, clases y sesiones asociadas a esas clases
    if(usuario.Tipo === 'Tutor'){
      //Eliminar clases (y sesiones asociadas)
      const clasesArray = await clasesModel.findClaseByTutor(req.app.locals.db, userId);
      const arrayIdClases = clasesArray.map(cl => new ObjectId(cl._id));

      //Llamada a clasesController (donde elimina las clases y sus sesiones)
      for(const clase of arrayIdClases){
        await fetch(`${baseUrl}/api/clases/${clase}`, {
          method: "DELETE",
        })
      }
      

      //Eliminar cursos
      const cursosArray = await cursosModel.findCursoByTutor(req.app.locals.db, userId);
      const arrayIdCursos = cursosArray.map(cu => new ObjectId(cu._id));

      //Llamada a cursosController
       for(const curso of arrayIdCursos){
        await fetch(`${baseUrl}/api/cursos/${curso}`, {
          method: "DELETE",
        })
      }
    }

    //Dependiendo de si el usuario ha decidido mantener sus datos o no, se eliminará o no los mensajes y reseñas
    //Eliminar mensajes enviados por el usuario (Id_Remitente = userId) ?
    //Los mensajes recibidos se eliminan desde Usuario (Id_Mensaje)
    if(!mantenerDatos){
      await mensajesModel.deleteRemitenteByUser(req.app.locals.db, userId); 
    
      //Eliminar reseñas escritas por el usuario
      await resennasModel.deleteResennasByUser(req.app.locals.db, userId); 
    }

    //Eliminar cuenta de usuario
    const result = await userModel.delete(req.app.locals.db, userId);

    if(!result){
       return res.status(404).json({message: 'Usuario no encontrado' });
    }

    if(mantenerDatos) return res.status(200).json({ message: "Usuario eliminado. Mensajes y reseñas se han conservado"})
    else return res.status(200).json({ message: "Usuario eliminado. Mensajes y reseñas se han eliminado"})
  } catch(error) {
    res.status(500).json({ error: 'Error al eliminar el usuario' });
  }
};

//Modificar un usuario pasandole el Id
exports.update = async(req, res) => {
  try{
    const userId = new ObjectId(req.params.id);
    let { Usuario, ContrasennaActual, ContrasennaNueva, ImagenPerfil, Tematicas } = req.body;

    const camposActualizar = {};

    //Comprobar contraseña
    const usuarioActual = await userModel.getUserById(req.app.locals.db, userId);
    if (!usuarioActual) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    //Verificación si cliente intenta modificar contraseña
    //Si se envia ContrasennaActual y ContrasennaNueva no => Error
    if ((typeof ContrasennaActual !== 'string' || ContrasennaActual.trim() === '') && typeof ContrasennaNueva === 'string' && ContrasennaNueva.trim() !== '') {
      return res.status(400).json({
        error: 'No puedes enviar ContrasennaNueva sin validar la contraseña actual'
      });
    }

    //Si quieren cambiar la contraseña
    if (typeof ContrasennaActual === 'string' && ContrasennaActual.trim() !== '') {
      if (typeof ContrasennaNueva !== 'string' || ContrasennaNueva.trim() === '') {
        return res.status(400).json({
          error: 'Para cambiar la contraseña, debes enviar una nueva contraseña'
        });
      }
      
      // Verificar que la contraseña actual ingresada sea correcta
      const esContrasennaCorrecta = await bcrypt.compare(ContrasennaActual, usuarioActual.Contrasenna);
      if (!esContrasennaCorrecta) {
        return res.status(400).json({ error: 'Contraseña actual incorrecta' });
      }

      // Verificar que la nueva contraseña no sea la misma que la anterior
      const mismaQueAnterior = await bcrypt.compare(ContrasennaNueva, usuarioActual.Contrasenna);
      if (mismaQueAnterior) {
        return res.status(400).json({ error: 'La nueva contraseña no puede ser igual a la anterior' });
      }

      const salt = await bcrypt.genSalt(SALT_ROUNDS);
      const hashed = await bcrypt.hash(ContrasennaNueva.trim(), salt);
      camposActualizar.Contrasenna = hashed;
    }

  

    if (typeof Usuario === 'string' && Usuario.trim() !== '') {
      camposActualizar.Usuario = Usuario.trim();
    }

    if (Tematicas !== undefined) {
      camposActualizar.Tematicas = Tematicas;
    }

    if (typeof ImagenPerfil === 'string' && ImagenPerfil.startsWith('data:image')) {
      let base64Data = ImagenPerfil;// quitamos prefijo
      if (base64Data && base64Data.startsWith('data:image')) {
        base64Data = base64Data.split(',')[1];
        camposActualizar.ImagenPerfil = Binary.createFromBase64(base64Data, 0);
      }
    }

    if (Object.keys(camposActualizar).length === 0) {
      return res.status(400).json({ error: 'No se recibieron campos para actualizar' });
    }


    const resultado = await userModel.update(req.app.locals.db, userId, camposActualizar);

    
    if(!resultado){
      return res.status(404).json({ error: 'Usuario no encontrado o sin cambios'})
    }
    
    return res.status(200).json(resultado);

  } catch(error){
    res.status(500).json({ error: 'Error al actualizar el usuario '});
  }
};



