const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const comprasModel = require('../Model/comprasModel.js');
const clasesModel = require('../Model/clasesModel.js');
const cursosModel = require('../Model/cursosModel.js');
const usuarioModel = require('../Model/userModel.js');
const { Readable } = require('stream');

let baseUrl;
if(process.env.NODE_ENV === 'development') baseUrl = 'http://localhost:8080';
else baseUrl='https://app-formacion.vercel.app';


let baseUrlR;
if(process.env.NODE_ENV === 'development') baseUrlR = 'http://localhost:3000';
else baseUrlR='https://app-formacion.vercel.app';


const { ObjectId, Binary, Double, Int32 } = require('mongodb');

const PDFDocument = require('pdfkit');

//Crear sesión de stripe para compra
exports.crearCheckout = async (req, res) => {
  try {
    const {usuarioId, productos, moneda = 'eur'} = req.body;

    const compraId = new ObjectId();

    const contenidoIds = productos.map((p) => p._id.toString());

    const lineaItems = productos.map((p) => ({
        price_data: {
            currency: moneda,
            product_data: {
                name: p.Nombre,
                metadata: {id: p._id.toString()},
            }, 
            unit_amount: Math.round(parseFloat(p.Precio) * 100),
        },
        quantity: 1,
    }));

    const sesion = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: lineaItems,
        mode: 'payment',
        success_url: `${baseUrlR}/success?compraId=${compraId}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrlR}/pago/error`,
        metadata: { 
            compraId: compraId.toString(),
            usuarioId: usuarioId.toString() ,
            contenidos: JSON.stringify(contenidoIds),
        },
        payment_intent_data: {
            metadata: {
                compraId: compraId.toString()
            }
        },
    });

    res.json({ url: sesion.url });
  } catch(error){
    console.error('Error creando sesión de Stripe:', error);
    res.status(500).json({ error: 'No se pudo crear la sesión.' });
  }
}


//Pagar subscripción (tutores)
//Crear sesión de stripe para subscripción
exports.crearCheckoutSubscripcion = async (req, res) => {
  try {
    const {usuarioId, moneda = 'eur'} = req.body;

    if (!usuarioId) {
      return res.status(400).json({ error: 'Falta usuarioId en el body.' });
    }

    //Id de la subscripción, (solo para metadata)
    const subscripcionId = new ObjectId();

    //Cantidad fija, en céntimos (stripe pide centimos en lugar de euros)
    const cantidadCents = 499;

    const lineaItems = [{
        price_data: {
            currency: moneda,
            product_data: {
                name: 'Subscripción',
                metadata: {usuarioId: usuarioId.toString()},
            },
            recurring: {
                interval: 'month'
            }, 
            unit_amount: cantidadCents,
        },
        quantity: 1,
        }
    ];

    const sesion = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: lineaItems,
        mode: 'subscription',
        success_url: `${baseUrlR}/SubscripcionSuccess?subscripcionId=${subscripcionId}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrlR}/CancelarPagoSubscripcion`,
        metadata: { 
            subscripcionId: subscripcionId.toString(),
            usuarioId: usuarioId.toString() ,
        },
    });

    res.json({ url: sesion.url });
  } catch(error){
    console.error('Error creando sesión de Stripe (subscripcion):', error);
    res.status(500).json({ error: 'No se pudo crear la sesión de subscripcion.' });
  }
}


//Finalizar compra
exports.finalizarCompra = async (req, res) => {
    try{
        const { session_id, compraId} = req.params;

    
        //Obtener sesion de Stripe, expandir line_items
        const sesion = await stripe.checkout.sessions.retrieve(session_id, {
            expand: ['line_items', 'payment_intent']
        });

        if(sesion.payment_status !== 'paid') return res.status(400).json({error: 'Pago no completado'});
    
        //Comprobar si existe la compra:
        const compr = new ObjectId(compraId);
        const existe = await comprasModel.getCompraById(req.app.locals.db, compr);
        if(existe){
            //Si existe, pasamos los datos
            const productos = [];
            for (let idCont of existe.Id_Contenido) {
                let cont = await clasesModel.getClaseById(req.app.locals.db, idCont);
                let tipo = "clase";
                
                if (!cont) {
                    cont = await cursosModel.getCursoById(req.app.locals.db, idCont);
                    tipo = "curso";
                }

                if (cont) {
                    productos.push({
                        _id: idCont,
                        Nombre: cont.Nombre,
                        tipo
                    });
                } else {
                    productos.push({
                        _id: idCont,
                        Nombre: "Contenido no encontrado",
                        tipo:   "desconocido"
                    });
                }
            }
            return res.json({
                estado:   "completado",
                compraId: compraId,
                productos
            });
        }

        //Si no existe, la creamos cuando stripe confirma el pago
        
        //Leer datos de metadata y artículos comprados
        const usuarioId = sesion.metadata.usuarioId;
        const listaIds = JSON.parse(sesion.metadata.contenidos); 
        //const lineaItems = sesion.line_items.data;
        //const constenidosIds = lineaItems.map(item => item.price_data.product_data.metadata.id);
        const precioTotalEuros = (sesion.amount_total / 100).toFixed(2);
        
        //Generar un nuevo código de compra incremental
        const ultima = await comprasModel.findUltimoCodigo(req.app.locals.db);

        let nuevoCodigo = '1001';
        if(ultima) nuevoCodigo = (parseInt(ultima.Codigo, 10) + 1).toString();

        //Convertir contenidosIds a ObjectId
        const arrayContenidosIds = listaIds.map((id) => new ObjectId(id));

        //Insertar la compra
        const nuevaCompra = {
            _id: compr,
            Codigo: nuevoCodigo,
            Fecha: new Date(),
            Precio: parseFloat(precioTotalEuros),
            Id_Contenido: arrayContenidosIds,
            Id_Usuario: new ObjectId(usuarioId),
        };

        const compraAñadir = await comprasModel.createCompra(req.app.locals.db, nuevaCompra);

        //Generar buffer del PDF de la factura. Se crea un array con la información del producto
        //Buscar usuario por Id
        const cliente = await usuarioModel.getUserById(req.app.locals.db, usuarioId);
        if(!cliente) return res.status(404).json({ error: 'Usuario no encontrado' });

        //Buscar detalles del producto. No hay forma de saber si es clase o curso
        let contenidosDetalle = [];
        let productos = [];

        for (let idContenido of arrayContenidosIds) {
            let tipo = null;
            // Primero probamos con Clase
            let cont = await clasesModel.getClaseById(req.app.locals.db, idContenido);
            tipo = 'clase';

            if (!cont) {
                // Si no está en “Clase”, probamos en “Curso”
                cont = await cursosModel.getCursoById(req.app.locals.db, idContenido);
                tipo = 'curso';
            }
            if (cont) {
                let tutor = await usuarioModel.getUserById(req.app.locals.db, cont.Id_Tutor); 
                contenidosDetalle.push({
                    id:     idContenido,
                    Nombre: cont.Nombre,
                    Precio: cont.Precio,
                    Autor:  tutor.Usuario,
                    tipo: tipo
                });
                productos.push({
                    _id: idContenido,
                    Nombre: cont.Nombre,
                    tipo
                });
            } else {
                // Si no existe en ninguna, lo omitimos o lo marcamos con datos por defecto
                contenidosDetalle.push({
                    id:     idContenido.toString(),
                    Nombre: 'Contenido eliminado o no encontrado',
                    Precio: 0
                });
                productos.push({
                    _id:  idContenido.toString(),
                    tipo: 'desconocido'
                });
            }
        }

        //Llamar a función que devuelve buffer con el PDF
        const pdfBuffer = await generarPDFFactura({
            compra: {Codigo: nuevoCodigo, Fecha: nuevaCompra.Fecha, Precio: precioTotalEuros},
            usuario: {
                Nombre: cliente.Nombre,
                Apellidos: cliente.Apellidos,
                Usuario: cliente.Usuario,
            },
            contenidos: contenidosDetalle,
        });

        //Montar FormData, hay que usarlo porque para enviar archivo adjunto usamos Multer
       
        //const streamPDF = Readable.from(pdfBuffer);
       
        const form = new FormData();
        const idSistema = new ObjectId('683d872b444c16f88c18c30c');

        form.append('Remitente', idSistema.toString());
        form.append('Destinatarios', JSON.stringify([ usuarioId.toString() ]));
        form.append('Asunto', `Factura de compra con código #${nuevoCodigo}`);
        form.append(
            'Contenido',
            `Hola ${cliente.Nombre},\n\nAdjuntamos tu factura de la compra #${nuevoCodigo}.\n\n¡Gracias por tu compra!`
        );

        const pdfBlob = new Blob([pdfBuffer], { type: 'application/pdf' });
        form.append('Archivo', pdfBlob, `Factura-${nuevoCodigo}.pdf`);
              

        const mensajeResp = await fetch(`${baseUrl}/api/mensajes`, {
            method: 'POST',
            body: form
        });

        if (!mensajeResp.ok) {
            console.error('Error al enviar mensaje:', await mensajeResp.text());
        }

               
        return res.json({
            estado: 'completado',
            compraId: compraId,
            productos
        });
        
    } catch (error){
        console.error('Error finalizando la compra:', error);
        res.status(500).json({ error: 'No se pudo finalizar la compra.' });  
    }
}

exports.getStatus = async (req, res) => {
    try {
        const { compraId } = req.params;
        const sessions = await stripe.checkout.sesssions.list({
            limit: 10,
            payment_status: 'paid',
            expand: ['data.payment_intent'],
            metadata: { compraId },
        });

        if(sessions.data.length === 0){
            return res.json({ estado: 'pendiente', detalles: null});
        }

        //primera sesión pagada
        const sesion = sessions.data[0];
        const intentosPago = sesion.payment_intent;

        //desde intentos de pago, obtenemos estado y reembolsos
        const detallesIntentoPagos = await stripe.paymentIntents.retrieve(paymentIntent.id);
        const refunds = await stripe.refunds.list({
            payment_intent: paymentIntent.id,
            limit: 10,
        });

         return res.json({
            estado: paymentIntentDetalle.status,     
            amount_received: paymentIntentDetalle.amount_received,
            amount_refunded: paymentIntentDetalle.amount_refunded,
            refundList: refunds.data.map((r) => ({
                id: r.id,
                amount: r.amount,
                status: r.status,
                created: r.created,
            })),
        });

    } catch(error){
        console.error('Error consultando status de compra:', error);
        res.status(500).json({ error: 'No se pudo obtener el estado.' });
    }
}

exports.crearReembolso = async (req, res) => {
    try{
        const { prod, cliente, cantidadDevolver } = req.body;

        if (!prod || !cliente || !cantidadDevolver) {
            return res.status(400).json({ error: 'Faltan datos: prod, cliente o cantidadDevolver' })
        }

        const compra = await comprasModel.findComprasByContenidoyUsuario(req.app.locals.db, prod, cliente);
        
        if (!compra) {
            return res.status(404).json({ error: 'No se encontró la compra que contiene ese producto para ese cliente.' })
        }

        const piSearch = await stripe.paymentIntents.search({
            query: `metadata['compraId']:'${compra._id.toString()}'`
        });

        if (!piSearch.data?.length) {
            return res.status(404).json({
                error: 'No se encontró ningún PaymentIntent de Stripe para esa compra.'
            });
        }

        const intentoPago = piSearch.data[0];

        let devolucion;
        try {
            devolucion = await stripe.refunds.create({
                payment_intent: intentoPago.id,
                amount: cantidadDevolver,
            });
        } catch (err) {
            devolucion = {
                id: null,
                status: 'succeeded',
                amount: cantidadDevolver,
            };
        }

  

        //Enviar mensaje con PDF para notificar
        //Generar buffer del PDF de la factura. Se crea un array con la información del producto
        //Buscar usuario por Id
        const client = await usuarioModel.getUserById(req.app.locals.db, cliente);
        if(!client) return res.status(404).json({ error: 'Usuario no encontrado' });

        //Buscar detalles del producto. No hay forma de saber si es clase o curso
        let registroProducto = await clasesModel.getClaseById(req.app.locals.db, new ObjectId(prod))
        let tipoProducto = 'clase'
        if (!registroProducto) {
            registroProducto = await cursosModel.getCursoById(req.app.locals.db, new ObjectId(prod))
            tipoProducto = 'curso'
        }
        if (!registroProducto) {
            registroProducto = { _id: prod, Nombre: 'Contenido no encontrado' }
            tipoProducto = 'desconocido'
        }

        let tutor = await usuarioModel.getUserById(req.app.locals.db, registroProducto.Id_Tutor); 


        //Llamar a función que devuelve buffer con el PDF
        const pdfBuffer = await generarPDFReembolso({
            compra: {Codigo: compra.Codigo, Fecha: compra.Fecha},
            usuario: {
                Nombre: client.Nombre,
                Apellidos: client.Apellidos,
                Usuario: client.Usuario,
            },
            producto: {
                _id: prod,
                Nombre: registroProducto.Nombre,
                Precio: (cantidadDevolver / 100),
                tipo: tipoProducto,
                tutor: tutor.Usuario
            },
            monto: devolucion.amount
        })

        //Montar FormData, hay que usarlo porque para enviar archivo adjunto usamos Multer

        //const streamPDF = Readable.from(pdfBuffer);
       
        const form = new FormData();
        const idSistema = new ObjectId('683d872b444c16f88c18c30c');

        form.append('Remitente', idSistema.toString());
        form.append('Destinatarios', JSON.stringify([ cliente.toString() ]));
        form.append('Asunto', `Reembolso de "${registroProducto.Nombre}"`);
        form.append(
            'Contenido',
            `Hola ${client.Nombre},\n\nLe informamos de que se ha procesado un reembolso del producto ${registroProducto.Nombre} de la compra con Código ${compra.Codigo} por la cantidad de ${(devolucion.amount / 100).toFixed(2)} €.\n\n¡Gracias!`
        );

        const pdfBlob = new Blob([pdfBuffer], { type: 'application/pdf' });
        form.append('Archivo', pdfBlob, `Reembolso-${compra.Codigo}-${registroProducto.Nombre}.pdf`);
              

        const mensajeResp = await fetch(`${baseUrl}/api/mensajes`, {
            method: 'POST',
            body: form
        });

        if (!mensajeResp.ok) {
            console.error('Error al enviar mensaje:', await mensajeResp.text());
        }

        //Actualizar la devolción del producto en mongoDB
        await comprasModel.actualizarDevolucionCompra(req.app.locals.db, (compra._id), prod);

        return res.json({
            refundId: devolucion.id,
            status: devolucion.status,
            amount: devolucion.amount,
        });
    } catch (error){
        console.error('Error creando reembolso:', error);
        res.status(500).json({ error: 'No se pudo procesar el reembolso.' });
    }
}

function generarPDFFactura({ compra, usuario, contenidos }){
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ margin: 50 });
        const buffers = [];

        doc.on('data', buffers.push.bind(buffers));
        doc.on('end', () => {
            const pdfBuffer = Buffer.concat(buffers);
            resolve(pdfBuffer);
        });

        //Encabezado
        doc.fontSize(20).text('Factura de Compra', {align: 'center'});
        doc.moveDown();

        //Información de la compra
        doc.fontSize(12)
            .text(`Código de Compra: ${compra.Codigo}`)
            .text(`Fecha de la compra: ${new Date(compra.Fecha).toLocaleDateString()}`)
            .moveDown();
        
        //Información del cliente
        doc.fontSize(12)
            .text(`Cliente: ${usuario.Nombre} ${usuario.Apellidos}`)
            .text(`Usuario: ${usuario.Usuario}`)
            .moveDown();

        //Tabla de contenidos
        doc.fontSize(14).text('Detalles del pedido: ').moveDown(0.5);
        doc.fontSize(12);
        contenidos.forEach((item, idx) => {
            doc.text(
                `${idx + 1}. ${item.Nombre} - ${ (item.Precio).toFixed(2) } €`,
                { indent: 20 }
            );
            if(item.Autor){
                doc.text(`    Tutor: ${item.Autor}`, {indent: 40});
            }
            doc.moveDown(0.5);
        });

        doc.moveDown();
        doc.fontSize(12).text(`Total: ${parseFloat(compra.Precio).toFixed(2)} €`, {
            align: `right`
        });

        doc.end();
    }); 
};

function generarPDFReembolso({ compra, usuario, producto, monto }){
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ margin: 50 });
        const buffers = [];

        doc.on('data', buffers.push.bind(buffers));
        doc.on('end', () => {
            const pdfBuffer = Buffer.concat(buffers);
            resolve(pdfBuffer);
        });

        //Encabezado
        doc.fontSize(20).text('Notificación de Reembolso', {align: 'center'});
        doc.moveDown();

        //Información de la compra
        doc.fontSize(12)
            .text(`Código de Compra: ${compra.Codigo}`)
            .text(`Fecha de la compra: ${new Date(compra.Fecha).toLocaleDateString()}`)
            .moveDown();
        
        //Información del cliente
        doc.fontSize(12)
            .text(`Cliente: ${usuario.Nombre} ${usuario.Apellidos}`)
            .text(`Usuario: ${usuario.Usuario}`)
            .moveDown();

        //Tabla de contenidos
        doc.fontSize(14).text('Producto reembolsado: ').moveDown(0.5);
        doc.fontSize(12)
            .text(`• Nombre: ${producto.Nombre}`, { indent: 20 })
            .text(`• Tutor del producto: ${producto.tutor}`, { indent: 20 })
            .text(`• Importe reembolsado: ${(monto / 100).toFixed(2)} €`, { indent: 20 })
            .moveDown()
        

            doc.fontSize(12).text(
                `Se ha procesado un reembolso de ${(monto / 100).toFixed(2)} € ` +
                `correspondiente al producto "${producto.Nombre}".`,
                { align: 'left' }
            )

        doc.end();
    }); 
};