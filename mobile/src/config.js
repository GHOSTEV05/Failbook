// La URL del backend llega por variable de entorno (EXPO_PUBLIC_API_URL), nunca escrita en el código.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '');
