const nodemailer = require('nodemailer');
const { IServicioCorreo } = require('../interfaces/IServicioCorreo');

// docs/05 §7. En desarrollo apunta a Mailpit (http://localhost:8025).
class ServicioCorreoSMTP extends IServicioCorreo {
  constructor({ host, port, from, user, password }) {
    super();
    this.from = from;
    this.transporte = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: user ? { user, pass: password } : undefined,
    });
  }

  async enviar(destino, asunto, cuerpo) {
    await this.transporte.sendMail({ from: this.from, to: destino, subject: asunto, text: cuerpo });
  }
}

module.exports = { ServicioCorreoSMTP };
