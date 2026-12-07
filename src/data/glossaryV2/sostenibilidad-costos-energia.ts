import type { GlossaryExtension } from '../glossary'

/** Términos nuevos de la lección v2 «Sostenibilidad: costo y energía como requisitos de diseño». */
const ext: GlossaryExtension = {
  entries: {
    'Costo unitario': {
      term: 'Costo unitario (unit economics)',
      simple:
        'Lo que cuesta servir una unidad de trabajo que le importa al negocio: una petición, una reserva, un usuario activo o un tenant. Se calcula dividiendo el gasto atribuido entre esas unidades y guía mejor que la factura total.',
    },
    Rightsizing: {
      term: 'Rightsizing (ajuste de tamaño)',
      simple:
        'Comparar los recursos que pediste (tamaño de máquina, réplicas, requests) con los que de verdad usas y ajustarlos, dejando el margen necesario para picos y caídas.',
    },
    'Instancias spot': {
      term: 'Instancias spot (Spot VMs)',
      simple:
        'Capacidad sobrante del proveedor que se alquila con gran descuento a cambio de que pueda recuperarla con un aviso breve. Sirven para trabajo que tolera interrupciones (lotes, CI, workers sin estado), nunca para una BD primaria.',
    },
    'Almacenamiento por niveles': {
      term: 'Almacenamiento por niveles (storage tiering)',
      simple:
        'Guardar cada dato en la clase de almacenamiento que corresponde a su uso: lo que se lee a diario en una clase rápida, lo viejo en clases frías y baratas, y lo que ya no sirve se borra con reglas de ciclo de vida.',
    },
    PUE: {
      term: 'PUE (Power Usage Effectiveness)',
      simple:
        'Eficiencia de un centro de datos: energía total del edificio ÷ energía que llega a los equipos de TI. 1.0 sería perfecto; 1.5 significa medio kWh extra (refrigeración, conversión eléctrica) por cada kWh de cómputo.',
    },
    'Intensidad de carbono': {
      term: 'Intensidad de carbono (de la red eléctrica)',
      simple:
        'Gramos de CO₂ equivalente emitidos por cada kWh de electricidad (gCO2eq/kWh). Depende de la mezcla de generación y cambia según la región y la hora del día.',
    },
    'Carbon-aware': {
      term: 'Carbon-aware (consciente del carbono)',
      simple:
        'Software que decide cuándo o dónde correr el trabajo flexible según la intensidad de carbono de la red: lo retrasa a horas más limpias (desplazamiento temporal) o lo mueve a una región más limpia (desplazamiento espacial).',
    },
    SCI: {
      term: 'SCI (Software Carbon Intensity)',
      simple:
        'Especificación de la Green Software Foundation, norma ISO/IEC 21031:2024: SCI = ((E × I) + M) por R. Es una tasa de emisiones por unidad funcional (por usuario, por petición) y las compensaciones de carbono no la reducen.',
    },
    'Compensación de carbono': {
      term: 'Compensación de carbono (offset)',
      simple:
        'Comprar reducciones o absorciones de emisiones hechas por otros para «equilibrar» las propias. No cambia la energía que consume tu sistema ni lo que emite cada petición: compensar no es reducir.',
    },
  },
  aliases: {
    'costo unitario': 'Costo unitario',
    'costos unitarios': 'Costo unitario',
    'unit economics': 'Costo unitario',
    rightsizing: 'Rightsizing',
    'right-sizing': 'Rightsizing',
    'instancias spot': 'Instancias spot',
    'instancia spot': 'Instancias spot',
    'Instancia spot': 'Instancias spot',
    'almacenamiento por niveles': 'Almacenamiento por niveles',
    'Power Usage Effectiveness': 'PUE',
    'intensidad de carbono': 'Intensidad de carbono',
    'carbon-aware': 'Carbon-aware',
    'consciente del carbono': 'Carbon-aware',
    'Software Carbon Intensity': 'SCI',
    'compensación de carbono': 'Compensación de carbono',
    'compensaciones de carbono': 'Compensación de carbono',
    'Compensaciones de carbono': 'Compensación de carbono',
  },
}

export default ext
