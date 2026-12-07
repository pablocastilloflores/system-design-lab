import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    Ledger: {
      term: 'Ledger (libro mayor)',
      simple:
        'Registro contable de todos los movimientos de dinero entre cuentas. Solo crece: nunca se edita ni se borra, y el saldo de cada cuenta se calcula a partir de sus movimientos.',
    },
    'Partida doble': {
      term: 'Partida doble (contabilidad de doble entrada)',
      simple:
        'Regla contable según la cual cada movimiento dice de dónde sale el dinero (débito) y a dónde va (crédito). En cada transacción la suma de débitos es igual a la de créditos, así que el dinero no se crea ni se destruye.',
    },
    'Autorización y captura': {
      term: 'Autorización y captura (auth & capture)',
      simple:
        'Cobro en dos pasos con tarjeta. Autorizar es pedirle al banco del comprador que aparte el monto sin moverlo, y capturar es cobrarlo de verdad. Si no se captura a tiempo, la autorización vence y el dinero se libera.',
    },
    'Asiento de reverso': {
      term: 'Asiento de reverso (reversal entry)',
      simple:
        'Transacción contable nueva que anula otra equivocada con las mismas entradas en dirección contraria. Se usa porque en un ledger nada se corrige con UPDATE ni DELETE: el error y su corrección quedan escritos.',
    },
  },
  aliases: {
    ledger: 'Ledger',
    ledgers: 'Ledger',
    Ledgers: 'Ledger',
    'libro mayor': 'Ledger',
    'partida doble': 'Partida doble',
    'doble entrada': 'Partida doble',
    'contabilidad de doble entrada': 'Partida doble',
    'autorización y captura': 'Autorización y captura',
    'captura manual': 'Autorización y captura',
    'captura diferida': 'Autorización y captura',
    'asiento de reverso': 'Asiento de reverso',
    'asientos de reverso': 'Asiento de reverso',
    'Asientos de reverso': 'Asiento de reverso',
  },
}

export default ext
