// RF-46 y CUS-18 4g: tareas periódicas. El programador (node-cron) se inyecta para poder probarlas sin esperar.
class TareasProgramadas {
  constructor({ alertaService, programador, expresion = '0 * * * *', registrarError = () => {} }) {
    this.alertas = alertaService;
    this.programador = programador;
    this.expresion = expresion;
    this.registrarError = registrarError;
    this.tareas = [];
  }

  async ejecutar() {
    const resultado = { remisionesSinConfirmar: 0, alertasParticipacion: 0 };
    try {
      resultado.remisionesSinConfirmar = await this.alertas.alertarRemisionesSinConfirmar();
    } catch (error) {
      this.registrarError(error);
    }
    try {
      resultado.alertasParticipacion = await this.alertas.reintentarAlertas();
    } catch (error) {
      this.registrarError(error);
    }
    return resultado;
  }

  iniciar() {
    if (this.tareas.length) return;
    this.tareas.push(this.programador.schedule(this.expresion, () => this.ejecutar()));
  }

  detener() {
    this.tareas.forEach((t) => t.stop());
    this.tareas = [];
  }
}

module.exports = { TareasProgramadas };
