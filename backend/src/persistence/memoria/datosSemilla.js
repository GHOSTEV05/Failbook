// Mismo catálogo que database/schema.sql, con ids fijos para las pruebas.
const dependencias = [
  { id: 'dep-planta', nombre: 'Planta Física', competencia: 'Infraestructura y eléctrica', correoInstitucional: 'plantafisica@unicartagena.edu.co' },
  { id: 'dep-servicios', nombre: 'Servicios Generales', competencia: 'Hidrosanitaria y mobiliario', correoInstitucional: 'serviciosgenerales@unicartagena.edu.co' },
  { id: 'dep-sistemas', nombre: 'Oficina de Sistemas', competencia: 'Redes y equipos', correoInstitucional: 'sistemas@unicartagena.edu.co' },
];
const tiposFalla = [
  { id: 'tipo-electrica', nombre: 'Eléctrica', criterioClasificacion: 'Luces, tomas, cortos', dependenciaId: 'dep-planta' },
  { id: 'tipo-estructural', nombre: 'Estructural', criterioClasificacion: 'Techos, paredes, pisos', dependenciaId: 'dep-planta' },
  { id: 'tipo-hidro', nombre: 'Hidrosanitaria', criterioClasificacion: 'Baños, fugas, tuberías', dependenciaId: 'dep-servicios' },
  { id: 'tipo-mobiliario', nombre: 'Mobiliario', criterioClasificacion: 'Sillas, mesas, tableros', dependenciaId: 'dep-servicios' },
  { id: 'tipo-red', nombre: 'Red e internet', criterioClasificacion: 'Wi-Fi, cableado, equipos', dependenciaId: 'dep-sistemas' },
];
const ubicaciones = [
  { id: 'ubi-a101', bloque: 'Bloque A', espacio: 'Aula 101' },
  { id: 'ubi-a102', bloque: 'Bloque A', espacio: 'Aula 102' },
  { id: 'ubi-abano', bloque: 'Bloque A', espacio: 'Baño primer piso' },
  { id: 'ubi-b201', bloque: 'Bloque B', espacio: 'Aula 201' },
  { id: 'ubi-bbiblio', bloque: 'Bloque B', espacio: 'Biblioteca' },
  { id: 'ubi-clab', bloque: 'Bloque C', espacio: 'Laboratorio de sistemas' },
  { id: 'ubi-ccafe', bloque: 'Bloque C', espacio: 'Cafetería' },
  { id: 'ubi-inactiva', bloque: 'Bloque Z', espacio: 'Espacio cerrado', activa: false },
];

module.exports = { dependencias, tiposFalla, ubicaciones };
