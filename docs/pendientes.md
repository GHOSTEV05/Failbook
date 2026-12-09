# Pendientes

| # | Pendiente | Paso | Detalle |
|---|---|---|---|
| P-01 | Texto oficial de la política de tratamiento de datos | S1 | `src/config/politicaDatos.js` tiene un texto provisional. Debe reemplazarse por la política de la Universidad (RNF-15). |
| P-02 | Cifrado en reposo de datos personales (RNF-12) | S1 | No se cifra a nivel de columna (el correo debe ser único y buscable). Se recomienda cifrado de disco/tablespace de MySQL (InnoDB encryption) en producción. |
| P-03 | Publicación en la cuenta «Administración» al remitir (CUS-11 pasos 5, 3a, 5e) y remisión agrupada (3c) | S5 | No implementado; el estado REMITIDO es público en el listado. |
| P-04 | Reasignación efectiva tras la solicitud de la dependencia (CUS-12 3a) | S5 | Hoy solo se registra y se avisa al Gestor; definir si el reporte vuelve a CLASIFICADO y se crea otra remisión. |
