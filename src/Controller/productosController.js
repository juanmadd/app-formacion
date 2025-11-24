const productosModel = require('../Model/productosModel.js');

exports.getProductoDetalle = async (req, res) => {
    try {
      const { id } = req.params;
      const detalle = await productosModel.getProductoDetalle(req.app.locals.db, id);
  
      if (!detalle) {
        return res.status(404).json({ error: "Producto no encontrado" });
      }
  
      // Enviamos el objeto con todos los campos:
      // { producto, tutor, resennas, rating, productosRelacionados, sesiones, archivos }
      res.json(detalle);
  
    } catch (err) {
      console.error("Error en getProductoDetalle:", err);
      res.status(500).json({ error: "Error al cargar detalle de producto" });
    }
  };




  