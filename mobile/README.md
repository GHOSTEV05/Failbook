# FailBook · app móvil (Android)

React Native con Expo (SDK 58) y JavaScript. Solo Android (RD01). No guarda datos en el teléfono (RD02): la sesión vive en memoria y al cerrar la app hay que volver a entrar.

## Requisitos
- Node.js 22.13 o superior (lo exige React Native 0.88 para el servidor de desarrollo).
- Backend en marcha (ver el README de la raíz) y accesible desde el teléfono.
- Expo Go en el teléfono, o un emulador de Android Studio.

## Configuración
Copia `.env.example` a `.env` y ajusta la dirección del backend:

```
EXPO_PUBLIC_API_URL=http://10.0.2.2:3000        # emulador de Android Studio
EXPO_PUBLIC_API_URL=http://192.168.1.50:3000    # teléfono en la misma red Wi-Fi (IP del PC)
```

Para que las fotos carguen en el teléfono, el backend debe publicar sus URL con esa misma dirección: en `backend/.env`, `URL_PUBLICA=http://192.168.1.50:3000`.

## Comandos
```
npm install
npm start          # abre Expo; escanea el QR con Expo Go o pulsa «a» para el emulador
npm test           # pruebas de la lógica (cliente HTTP, compresión de fotos, navegación)
```

APK de prueba: `npx eas build -p android --profile preview` (requiere cuenta de Expo y `EXPO_PUBLIC_API_URL` apuntando al dominio HTTPS).

## Pantallas
| Rol | Pantallas |
|---|---|
| Todos | Ingreso, registro con política de datos, novedades/alertas con detalle |
| Reportante | Reportes (feed paginado), publicar reporte con hasta 3 fotos (cámara o galería, comprimidas a ≤ 1,5 MB) y aviso de posible duplicado, detalle con «me gusta»/«no me gusta» y comentarios |
| Gestor | Colas de gestión (en revisión, registrados, por clasificar, por remitir), detalle con acciones (enviar a revisión, validar, vincular duplicado, descartar, clasificar, remitir), remitidos, feed |
| Dependencia | Remitidos propios (resalta alta participación), confirmar recepción o pedir reasignación |
