require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok' }));

// TODO (IA): registrar aquí las rutas de src/api/controllers (ver docs/06-plan-implementacion.md)

const port = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(port, () => console.log(`FailBook API en http://localhost:${port}`));
}
module.exports = app;
