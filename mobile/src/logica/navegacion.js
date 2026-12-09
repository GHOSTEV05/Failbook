// Navegación mínima por pila y pestañas según el rol, sin librerías adicionales.
const PESTANAS = {
  REPORTANTE: [
    { clave: 'Feed', titulo: 'Reportes' },
    { clave: 'CrearReporte', titulo: 'Reportar' },
    { clave: 'Novedades', titulo: 'Novedades' },
  ],
  GESTOR: [
    { clave: 'Gestion', titulo: 'Gestión' },
    { clave: 'Remitidos', titulo: 'Remitidos' },
    { clave: 'Feed', titulo: 'Reportes' },
    { clave: 'Novedades', titulo: 'Alertas' },
  ],
  DEPENDENCIA: [
    { clave: 'Remitidos', titulo: 'Remitidos' },
    { clave: 'Novedades', titulo: 'Alertas' },
  ],
};

const pestanasPara = (rol) => PESTANAS[rol] || [];
const inicio = (rol) => [{ pantalla: (pestanasPara(rol)[0] || { clave: 'Ingreso' }).clave, params: {} }];
const apilar = (pila, pantalla, params = {}) => [...pila, { pantalla, params }];
const volver = (pila) => (pila.length > 1 ? pila.slice(0, -1) : pila);
const raiz = (pantalla) => [{ pantalla, params: {} }];
const actual = (pila) => pila[pila.length - 1];

module.exports = { pestanasPara, inicio, apilar, volver, raiz, actual };
