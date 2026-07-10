// chat/intents-reporte.js — intents del modo reporte (R-P2)
// Detecta frases de reporte en lenguaje natural y retorna el contrato + respuesta.
// Cada intent tiene: matcher, tipo (para Contratos.*), confirmTrace, confirmFind.
'use strict';

const IntentsReporte = (() => {

  const intents = [
    {
      matcher: /ya lo apliqué|lo hice|lo apliqué|ya apliqué|lo estoy haciendo|lo hicimos/i,
      tipo: 'aplicar',
      say: 'Registré la Intervención sobre tu Recomendación.',
      confirmTrace: [
        { sig: false, nm: 'Leí tu historial de Recomendaciones', dsc: 'Busqué la Recomendación de mayor prioridad en estado propuesta o aceptada.' },
        { sig: true,  nm: 'Registré la Intervención',            dsc: 'Estado: propuesta → aplicada. Fecha anotada. Verificación habilitada en el próximo período.' },
      ],
      confirmFind: {
        eyebrow: 'Intervención · registrada',
        title:   'Recomendación marcada como <span class="it">aplicada</span>.',
        body:    'Perfecto. Cuando registres tu consumo del próximo período, Melior evaluará si el ahorro se materializó y actualizará el estado a verificada.',
        ev:      ['estado: propuesta → aplicada', 'verificación: próximo registro'],
      },
    },
    {
      matcher: /no puedo|no aplica|descarto|no lo voy a|no quiero hacer/i,
      tipo: 'descartar',
      say: 'Entendido. Registré el descarte con tu motivo.',
      confirmTrace: [
        { sig: false, nm: 'Leí tu historial de Recomendaciones', dsc: 'Busqué la Recomendación de mayor prioridad en estado propuesta.' },
        { sig: true,  nm: 'Registré la Retroalimentación',       dsc: 'Estado: propuesta → descartada. Motivo anotado. Insumo para refinar el diagnóstico.' },
      ],
      confirmFind: {
        eyebrow: 'Retroalimentación · registrada',
        title:   'Recomendación <span class="it">descartada</span> con motivo.',
        body:    'Sin problema. Este insumo mejora el diagnóstico. Si cambias de opinión, puedes reabrirla desde el panel de Recomendaciones.',
        ev:      ['estado: propuesta → descartada', 'motivo anotado'],
      },
    },
    {
      matcher: /solo de noche|solo los fines|parcialmente|lo ajusté|con restricción|no siempre puedo/i,
      tipo: 'ajustar',
      say: 'Registré la restricción. Ajusté el estado de la recomendación.',
      confirmTrace: [
        { sig: false, nm: 'Leí tu historial de Recomendaciones', dsc: 'Busqué la Recomendación pendiente más relevante.' },
        { sig: true,  nm: 'Registré la Intervención ajustada',   dsc: 'Estado: propuesta → ajustada. Restricción anotada. Melior la tendrá en cuenta al evaluar impacto.' },
      ],
      confirmFind: {
        eyebrow: 'Intervención · ajuste registrado',
        title:   'Recomendación <span class="it">ajustada</span> a tu contexto.',
        body:    'Anotado. Melior considera la restricción al proyectar el ahorro en el próximo período.',
        ev:      ['estado: propuesta → ajustada', 'restricción anotada'],
      },
    },
    {
      matcher: /hice mantenimiento|llamé al técnico|limpié el filtro|mantenimiento al ac|mantenimiento preventivo/i,
      tipo: 'mantenimiento',
      say: 'Registré el mantenimiento en tu historial de equipos.',
      confirmTrace: [
        { sig: false, nm: 'Leí tu inventario de Equipos', dsc: 'Identifiqué el aire acondicionado en tu perfil.' },
        { sig: true,  nm: 'Registré el MantenimientoDeEquipo', dsc: 'Mantenimiento preventivo anotado. Señal de seguimiento activada para el próximo registro.' },
      ],
      confirmFind: {
        eyebrow: 'MantenimientoDeEquipo · registrado',
        title:   'Mantenimiento del AC <span class="it">anotado</span> en tu historial.',
        body:    'Perfecto. El mantenimiento preventivo puede recuperar 12–18 kWh/mes. Melior monitoreará la señal en tu próximo registro de consumo.',
        ev:      ['equipo: AC', 'tipo: preventivo', 'recuperación esperada: 12–18 kWh/mes'],
      },
    },
    {
      matcher: /tengo la etiqueta|etiqueta de (un|mi|el)|foto de la etiqueta|registrar etiqueta|capturar etiqueta|subir etiqueta|foto del (ac|aire|nevera|calentador)/i,
      tipo: 'capturar-retiq',
      say: 'Perfecto. Selecciona el equipo para registrar su etiqueta RETIQ.',
      confirmTrace: [],
      confirmFind: { eyebrow: '', title: '', body: '', ev: [] },
    },
    {
      matcher: /reclamo|reclamar|quiero reclamar|factura mal|cobro mal|error en la factura|cobro incorrecto/i,
      tipo: 'reclamo',
      say: 'Registré tu reclamo con el contexto de tus últimos registros de consumo.',
      confirmTrace: [
        { sig: false, nm: 'Leí tu RegistroDeConsumo reciente', dsc: 'Consulté los últimos períodos para contextualizar el reclamo.' },
        { sig: true,  nm: 'Registré el Reclamo',               dsc: 'Reclamo anotado: tipo factura. Estado: iniciado. Insumo para diagnóstico de anomalías de facturación.' },
      ],
      confirmFind: {
        eyebrow: 'Reclamo · registrado',
        title:   'Reclamo sobre tu factura <span class="it">anotado</span>.',
        body:    'Melior registró el reclamo con el contexto de tus últimos registros de consumo. Para gestionar el reclamo formalmente, acércate a tu empresa operadora y referencia este registro.',
        ev:      ['estado: iniciado', 'tipo: factura', 'contexto: RegistroDeConsumo'],
      },
    },
  ];

  function match(text) {
    return intents.find(s => s.matcher.test(text)) || null;
  }

  return { intents, match };
})();
