# Pendientes

| # | Pendiente | Paso | Detalle |
|---|---|---|---|
| P-01 | Texto oficial de la política de tratamiento de datos | S1 | `src/config/politicaDatos.js` tiene un texto provisional. Debe reemplazarse por la política de la Universidad (RNF-15). |
| P-02 | Cifrado en reposo de datos personales (RNF-12) | S1 | No se cifra a nivel de columna (el correo debe ser único y buscable). Se recomienda cifrado de disco/tablespace de MySQL (InnoDB encryption) en producción. |
