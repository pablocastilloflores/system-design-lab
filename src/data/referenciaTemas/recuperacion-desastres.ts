import type { ReferenceSection } from '../referenceTables'

/**
 * Tabla de referencia del tema «Multi-región y recuperación ante desastres» (lección `multi-region-recuperacion-desastres`).
 * Fuentes verificadas (consultadas en diciembre de 2026):
 * - AWS, «Disaster Recovery of Workloads on AWS: Recovery in the Cloud» (whitepaper, 2021): pilot light con datos
 *   siempre encendidos y servidores de app «apagados»; warm standby atiende tráfico de inmediato a capacidad reducida
 *   y solo hay que escalar; activo-activo es lo más complejo y costoso, RTO casi cero en la mayoría de desastres; ante
 *   corrupción o borrado, RPO y RTO siempre mayores que cero.
 *   https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
 * - AWS Well-Architected Framework, REL13-BP02 (consultado 2026): rangos por estrategia. Backup & restore: RPO en horas,
 *   RTO de 24 h o menos; pilot light: RPO en minutos, RTO en decenas de minutos; warm standby: RPO en segundos, RTO en
 *   minutos; activo-activo multi-región: RPO casi cero, RTO potencialmente cero.
 *   https://docs.aws.amazon.com/wellarchitected/latest/framework/rel_planning_for_recovery_disaster_recovery.html
 * - S. Eliot, AWS Architecture Blog (2021): aunque repliques entre regiones, igual debes respaldar.
 * - GitLab, postmortem del 31 de enero de 2017: respaldos vacíos que nadie había probado.
 */
const section: ReferenceSection = {
  id: 'recuperacion-desastres-rpo-rto',
  category: 'Recuperación ante desastres',
  title: '15. Recuperación ante desastres: RPO y RTO por estrategia',
  subtitle: 'Fuente principal: AWS, whitepaper «Disaster Recovery of Workloads on AWS» (2021) y Well-Architected REL13-BP02.',
  headers: ['Estrategia o práctica', 'RPO / RTO de referencia (AWS)', 'Cuándo usarla o trampa típica'],
  rows: [
    {
      term: 'RPO y RTO',
      brief: 'RPO: datos que puedes perder, medidos en tiempo. RTO: tiempo máximo que puedes estar caído.',
      cells: [
        'Los fija el negocio según el impacto, no el equipo de ingeniería',
        'Elige la estrategia más barata que los cumpla y mide los valores reales en simulacros',
      ],
    },
    {
      term: 'Backup & restore',
      brief: 'Copias periódicas en otra región; ante el desastre recreas servidores y datos desde cero.',
      cells: [
        'RPO en horas; RTO de hasta 24 h',
        'La opción más barata; sin infraestructura como código, restaurar tarda más y rompes el RTO',
      ],
    },
    {
      term: 'PITR',
      brief: 'Restaurar a un instante exacto combinando un respaldo completo con el log de transacciones archivado.',
      cells: [
        'Vuelve al segundo anterior al DELETE, no solo a la copia de anoche',
        'Obligatorio en toda estrategia: la réplica copia el borrado; el PITR lo deshace',
      ],
    },
    {
      term: 'Pilot light',
      brief: 'Los datos se replican en vivo a la otra región, pero los servidores de la app esperan apagados.',
      cells: [
        'RPO en minutos; RTO en decenas de minutos',
        'Barato mientras esperas; el RTO es lo que tarde en encender, desplegar y escalar todo',
      ],
    },
    {
      term: 'Warm standby',
      brief: 'Copia completa pero pequeña del sistema, encendida en otra región y recibiendo datos.',
      cells: [
        'RPO en segundos; RTO en minutos',
        'Atiende tráfico de inmediato a capacidad reducida: solo hay que escalar, pero se paga todo el año',
      ],
    },
    {
      term: 'Activo-activo multi-sitio',
      brief: 'Dos o más regiones atienden usuarios a la vez; si una cae, las demás absorben su tráfico.',
      cells: [
        'RPO casi cero; RTO potencialmente cero',
        'Lo más caro y complejo: conflictos de escritura, latencia entre regiones y residencia de datos',
      ],
    },
    {
      term: 'Réplica entre regiones',
      brief: 'Copia en vivo de la base de datos en otra región, normalmente con replicación asíncrona.',
      cells: [
        'Con replicación asíncrona, el RPO real es el retraso de replicación: «casi cero», no cero',
        'No es un respaldo: replica el DROP TABLE; y promoverla sin cercar al primario causa split-brain',
      ],
    },
    {
      term: 'Simulacro de restauración',
      brief: 'Restaurar con frecuencia el último respaldo en un entorno aparte y verificar que sirve.',
      cells: [
        'Mide tu RPO y tu RTO reales, no los del documento',
        'Vigilar que el trabajo «terminó bien»: un respaldo de 0 bytes también termina sin errores',
      ],
    },
  ],
}

export default section
