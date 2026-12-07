import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Reserva temporal': {
      term: 'Reserva temporal (hold)',
      simple:
        'Apartar un recurso (un asiento, una habitación) durante unos minutos mientras la persona paga. Si no paga a tiempo, la reserva vence y el recurso vuelve a estar libre.',
    },
    'Sala de espera virtual': {
      term: 'Sala de espera virtual',
      simple:
        'Cola delante del sitio que entrega turnos y deja pasar a un número fijo de personas por segundo. Quienes esperan ven su posición en vez de un error.',
    },
    'Máquina de estados': {
      term: 'Máquina de estados',
      simple:
        'Lista cerrada de estados posibles de algo (AVAILABLE, HELD, SOLD) y de las transiciones permitidas entre ellos. Cualquier otro salto es un error que el código debe rechazar.',
    },
    'Conciliación': {
      term: 'Conciliación (reconciliation)',
      simple:
        'Comparar dos registros que deberían coincidir (tus pedidos y los cobros de la pasarela de pagos) y corregir automáticamente las diferencias, por ejemplo reembolsando un pago sin pedido.',
    },
  },
  aliases: {
    'reserva temporal': 'Reserva temporal',
    'reservas temporales': 'Reserva temporal',
    hold: 'Reserva temporal',
    holds: 'Reserva temporal',
    'sala de espera virtual': 'Sala de espera virtual',
    'máquina de estados': 'Máquina de estados',
    'conciliación': 'Conciliación',
  },
}

export default ext
