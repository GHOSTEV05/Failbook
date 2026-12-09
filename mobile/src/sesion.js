import { createContext, useContext } from 'react';

// Sesión y navegación compartidas. El token vive solo en memoria (RD02): al cerrar la app hay que volver a entrar.
export const ContextoApp = createContext(null);
export const useApp = () => useContext(ContextoApp);
