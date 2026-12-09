import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Notificación transaccional': {
      term: 'Notificación transaccional',
      simple:
        'Aviso que dispara una acción concreta de la persona o de su cuenta (un código de verificación, «tu pedido salió», «cambiaron tu contraseña»). Se espera al instante y no es publicidad, a diferencia de una campaña de marketing.',
    },
    'Horas de silencio': {
      term: 'Horas de silencio (quiet hours)',
      simple:
        'Franja horaria, en la hora local de cada persona (por ejemplo, de 22:00 a 08:00), en la que el sistema no envía avisos que no sean críticos. Lo que llega en esa franja se reprograma para cuando termina.',
    },
    'Token de dispositivo': {
      term: 'Token de dispositivo (device token)',
      simple:
        'Identificador que el servicio push de Apple o de Google le entrega a una app instalada en un teléfono concreto. Tu servidor lo guarda y lo usa como «dirección» para enviarle avisos; cambia o deja de valer si la app se desinstala o se reinstala.',
    },
    'Servicio push': {
      term: 'Servicio push (APNs/FCM)',
      simple:
        'Servicio del fabricante del sistema operativo que mantiene una conexión con cada teléfono y le entrega los avisos de tu app: APNs (Apple Push Notification service) en iPhone y FCM (Firebase Cloud Messaging) en Android. Tu servidor nunca habla directo con el teléfono.',
    },
  },
  aliases: {
    'notificación transaccional': 'Notificación transaccional',
    'notificaciones transaccionales': 'Notificación transaccional',
    'Notificaciones transaccionales': 'Notificación transaccional',
    'horas de silencio': 'Horas de silencio',
    'quiet hours': 'Horas de silencio',
    'token de dispositivo': 'Token de dispositivo',
    'tokens de dispositivo': 'Token de dispositivo',
    'Tokens de dispositivo': 'Token de dispositivo',
    'device token': 'Token de dispositivo',
    'servicio push': 'Servicio push',
    'servicios push': 'Servicio push',
    'Servicios push': 'Servicio push',
  },
}

export default ext
