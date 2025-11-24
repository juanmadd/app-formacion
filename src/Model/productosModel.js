const { ObjectId } = require("mongodb");
const JSZip = require("jszip");


exports.getProductoDetalle = async (db, id) => {
  const cursosCol = db.collection("Curso");
  const clasesCol = db.collection("Clase");
  const usersCol  = db.collection("Usuario");
  const resCol    = db.collection("Resenna");
  const sesCol    = db.collection("Sesion");

  //Determinar tipo de producto, curso, clase o clase particular
  let prod = await cursosCol.findOne({ _id: new ObjectId(id) });
  if (prod) {
    prod.tipo = "curso";
  } else {
    const clase = await clasesCol.findOne({ _id: new ObjectId(id) });
    if (!clase) return null;
    prod = { ...clase, tipo: clase.Particular ? "claseParticular" : "clase" };
  }

  //Determinar el tutor del producto.
  const tutorId = prod.Id_Tutor ? new ObjectId(prod.Id_Tutor) : null;

  //Definimos promesas en paralelo
  //Tutor
  const pTutor = tutorId
    ? usersCol.findOne({ _id: tutorId }).catch(() => null)
    : Promise.resolve(null);

  //Reseñas
  const pResennas = resCol
    .find({ Id_Contenido: prod._id })
    .toArray()
    .catch(() => []);

  //Temáticas del producto
  const tematicas = Array.isArray(prod.Tematica) ? prod.Tematica : [];

  //Productos relacionados
  const pRelTutor = tutorId
    ? Promise.all([
        cursosCol.find({ Id_Tutor: tutorId }).toArray(),
        clasesCol.find({ Id_Tutor: tutorId }).toArray(),
      ]).then(([cur, cla]) => [
        ...cur.map(c => ({ ...c, tipo: "curso" })),
        ...cla.map(c => ({
          ...c,
          tipo: c.Particular ? "claseParticular" : "clase",
        })),
      ])
    : Promise.resolve([]);

  const pRelTema = tematicas.length
    ? Promise.all([
        cursosCol.find({ Tematica: { $in: tematicas } }).toArray(),
        clasesCol.find({ Tematica: { $in: tematicas } }).toArray(),
      ]).then(([cur, cla]) => [
        ...cur.map(c => ({ ...c, tipo: "curso" })),
        ...cla.map(c => ({
          ...c,
          tipo: c.Particular ? "claseParticular" : "clase",
        })),
      ])
    : Promise.resolve([]);

  //Determinar sesiones si el producto es una clase
  const pSesiones = prod.tipo !== "curso" && Array.isArray(prod.Id_Sesion) ? Promise.all(
          prod.Id_Sesion.map(sid => sesCol.findOne({ _id: new ObjectId(sid) }).catch(() => null)
          )
        ).then(arr => arr.filter(x => x))
      : Promise.resolve([]);

  //Determinar archivos si el producto es un curso
  const pArchivos = prod.tipo === "curso" && prod.Archivos
      ? (async () => {
        // 1) Extrae un Buffer puro de prod.Archivos
        const data = Buffer.isBuffer(prod.Archivos)
          ? prod.Archivos
          : prod.Archivos.buffer  /* si viene como BSON Binary */;
        if (!data) return [];

        // 2) Cargar directamente sin base64
        const zip = await JSZip.loadAsync(data);

        // 3) Mapea los archivos 
        return Object.entries(zip.files).map(([name, file]) => {
          const size = file._data?.uncompressedSize || 0;
          const sizeKB = (size / 1024).toFixed(2);
          const ext = name.split(".").pop().toLowerCase();
          let tipo = "Desconocido";
          if (["pdf","doc","docx","xls","xlsx","ppt","pptx","txt","odt"].includes(ext)) tipo = "Documentos";
          else if (["mp4","avi","mkv","mov","wmv"].includes(ext)) tipo = "Video";
          else if (["mp3","wav","aac","flac"].includes(ext)) tipo = "Audio";
          else if (["jpg","png","gif","bmp","webp"].includes(ext)) tipo = "Foto";
          return {
            nombre: name,
            isDirectory: file.dir,
            tamaño: sizeKB,
            tipo,
          };
        });
      })().catch(e => {
        console.error("JSZip error en getProductoDetalle:", e);
        return [];
      })
      : Promise.resolve([]);

  //Ejecutamos todo en paralelo
  const [tutorData, resArr, relTutorArr, relTemaArr, sesArr, archArr] =
    await Promise.all([pTutor, pResennas, pRelTutor, pRelTema, pSesiones, pArchivos]);

  //Unimos y filtramos duplicados en relacionados
  const mapRel = new Map();
  [...relTutorArr, ...relTemaArr]
    .filter(x => x._id.toString() !== prod._id.toString())
    .forEach(x => mapRel.set(x._id.toString(), x));
  const productosRelacionados = Array.from(mapRel.values());

  //Determinar Rating medio del producto a partir de las valoraciones en las reseñas
  const rating = resArr.length
    ? resArr.reduce((sum, r) => sum + r.Valoracion, 0) / resArr.length
    : 0;

  //Devolvemos objeto con todo
  return {
    producto: prod,
    tutor: tutorData,
    resennas: resArr,
    rating,
    productosRelacionados,
    sesiones: sesArr,
    archivos: archArr,
  };
};



