# FailBook

App móvil tipo red social para reportar fallas de infraestructura de la sede Piedra de Bolívar, Universidad de Cartagena.

## Cómo arrancar
```bash
docker compose up -d            # MySQL, MongoDB y Mailpit (correos de prueba en http://localhost:8025)
cd backend
copy .env.example .env         # en Windows (en Linux/Mac: cp .env.example .env)
npm install
npm test                        # debe pasar
npm run dev                     # http://localhost:3000/health
```

## Documentación (léela en este orden)
| Archivo | Contenido |
|---|---|
| `AGENTS.md` | Instrucciones para la IA: reglas, arquitectura, forma de trabajo |
| `docs/05-alineacion-srs.md` | Ajustes obligatorios sobre los diagramas |
| `docs/06-plan-implementacion.md` | Pasos S0 a S8 y endpoints |
| `docs/01` a `docs/04` | Clases, componentes, despliegue y paquetes |
| `docs/fuentes/` | SRS, CUS y CUN (PDF y texto) |
| `docs/diagramas/` | Imágenes de los diagramas |

## Cómo dejar que la IA lo construya
En la terminal de VS Code, dentro de esta carpeta:
```bash
claude
```
y pega: *"Lee AGENTS.md y ejecuta el plan de docs/06-plan-implementacion.md desde S0 hasta S6, un paso por vez, con pruebas y un commit por paso."*
