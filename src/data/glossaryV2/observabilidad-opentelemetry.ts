import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Traza distribuida': {
      term: 'Traza distribuida (Distributed trace)',
      simple:
        'Registro del viaje completo de UNA petición a través de todas las piezas que toca (balanceador, API, base de datos, servicios externos), con el tiempo que pasó en cada tramo.',
    },
    Span: {
      term: 'Span (tramo de una traza)',
      simple:
        'Cada operación medida dentro de una traza (una llamada HTTP, un query SQL), con su inicio, su duración y quién la llamó.',
    },
    trace_id: {
      term: 'trace_id (identificador de traza)',
      simple:
        'Identificador único que viaja con la petición (cabecera traceparent del estándar W3C Trace Context) y permite unir métricas, logs y spans de esa misma petición.',
    },
    'OTel Collector': {
      term: 'OpenTelemetry Collector',
      simple:
        'Proceso intermedio y neutral respecto al proveedor que recibe, procesa (filtra, muestrea) y exporta la telemetría hacia uno o varios backends.',
    },
    'Método RED': {
      term: 'Método RED (Rate, Errors, Duration)',
      simple:
        'Tres métricas por servicio, vistas desde el usuario: peticiones por segundo, cuántas fallan y cuánto tardan. Propuesto por Tom Wilkie.',
    },
    'Método USE': {
      term: 'Método USE (Utilization, Saturation, Errors)',
      simple:
        'Para cada recurso (CPU, memoria, disco, red): cuánto tiempo estuvo ocupado, cuánto trabajo espera en cola y cuántos errores tuvo. Propuesto por Brendan Gregg (2012).',
    },
    'Burn rate': {
      term: 'Burn rate (ritmo de consumo del Error Budget)',
      simple:
        'Qué tan rápido gastas el presupuesto de errores comparado con el ritmo que lo agotaría justo al final del periodo. Burn rate 1 = lo agotas exactamente a tiempo.',
    },
    'Incident commander': {
      term: 'Incident commander (responsable del incidente)',
      simple:
        'Persona que coordina la respuesta a un incidente: conoce el estado general, asigna roles, decide y delega las reparaciones en lugar de hacerlas. Rol descrito en el SRE Book de Google (cap. 14, 2016) y en la guía de PagerDuty.',
    },
    'Postmortem sin culpa': {
      term: 'Postmortem sin culpa (blameless postmortem)',
      simple:
        'Informe escrito tras un incidente con la línea de tiempo, el impacto, las causas contribuyentes y acciones con dueño. Busca qué hizo posible el fallo, no a quién culpar (SRE Book, cap. 15, 2016).',
    },
    Cardinalidad: {
      term: 'Cardinalidad',
      simple:
        'Cantidad de valores distintos que puede tomar un campo. En métricas, cada combinación distinta de etiquetas es una serie de tiempo que se guarda y se paga.',
    },
  },
  aliases: {
    'traza distribuida': 'Traza distribuida',
    'trazas distribuidas': 'Traza distribuida',
    'Trazas distribuidas': 'Traza distribuida',
    spans: 'Span',
    Spans: 'Span',
    Collector: 'OTel Collector',
    'burn rate': 'Burn rate',
    cardinalidad: 'Cardinalidad',
    'incident commander': 'Incident commander',
    'postmortem sin culpa': 'Postmortem sin culpa',
    'postmortems sin culpa': 'Postmortem sin culpa',
    blameless: 'Postmortem sin culpa',
  },
}

export default ext
