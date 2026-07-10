// chat/intents-consulta.js — intents del modo diagnóstico/consulta (R-P1)
// Traza des-softwarizada: nombra objetos del dominio, nunca agentes de pipeline.
// Cada intent.find tiene linaje: def + version + tipo + fuente.
'use strict';

const IntentsConsulta = (() => {

  const intents = [
    {
      matcher: /factura|subió|subio|aumentó|aumento|más cara/i,
      say: 'Crucé tu historial, el perfil de tus equipos y el contexto de temperatura. El aumento es real, pero tiene explicación: no es un error de factura.',
      trace: [
        { sig: false, nm: 'Leí tu Hogar y tus Equipos',    obj: 'Hogar · Equipos',    dsc: 'Perfil: baseline 310 kWh, AC + nevera + calentador. RegistroDeConsumo: 6 períodos.' },
        { sig: true,  nm: 'Crucé con tu ContextoClimático', obj: 'ContextoClimático', dsc: 'Señal temperatura × AC: +18 kWh sobre la línea de tendencia. Fuerza: 3.2×.' },
        { sig: false, nm: 'Comparé con hogares similares',  obj: null,                 dsc: 'Patrón estacional coherente (Costa Caribe, n=847). Excluye error de medición.' },
      ],
      find: {
        eyebrow: 'Hallazgo · alta confianza',
        title:   'Temperatura + AC: consumo <span class="it">sobre</span> la referencia, en rango estacional.',
        body:    'Tu aire acondicionado trabajó más en junio por el calor. El aumento de $16.200 está dentro de lo esperable — no es una anomalía, es temporada.',
        ev:      ['+18 kWh sobre tendencia', 'temp +2.3°C promedio', 'AC: 47% del consumo'],
        linaje:  { def: 'Señal de variación estacional AC', version: 'v0.1', tipo: 'estimado', fuente: 'IDEAM 1981–2010 · Metricas v0.1' },
      },
      rec:    'El mantenimiento del AC puede recuperar 12–18 kWh/mes.',
      navBtn: { label: 'Ver recomendaciones', view: 'recomendaciones' },
    },
    {
      matcher: /calor|temperatura|ac|aire acondicionado|clima|ventilac/i,
      say: 'Consulté los datos IDEAM de Barranquilla y los crucé con tu patrón de uso del AC.',
      trace: [
        { sig: false, nm: 'Consulté tu ContextoClimático', obj: 'ContextoClimático', dsc: 'Estación Ernesto Cortissoz (IDEAM 1981–2010): temperatura promedio por período del día.' },
        { sig: true,  nm: 'Crucé con tus Equipos',         obj: 'Equipos',           dsc: 'A 33°C exterior y AC a 18°C: diferencial 15°C → compresor sin parar. A 24°C: Δ9°C → −35%.' },
        { sig: false, nm: 'Leí referencia técnica',        obj: null,                dsc: 'Física ASHRAE verificada: cada grado de termostato arriba = ~6% menos de consumo.' },
      ],
      find: {
        eyebrow: 'Hallazgo · física del frío',
        title:   'Tu AC trabaja contra el calor de Barranquilla: hay <span class="it">margen sin sacrificar confort</span>.',
        body:    'Barranquilla: mañana 28°C · tarde 33°C · noche 28°C (IDEAM, 1981–2010). A 18°C el compresor corre sin parar. A 24°C con ventilador: la sensación es 21°C y el consumo baja 30–40%.',
        ev:      ['tarde: 33°C (IDEAM)', 'AC 18°C → Δ15°C', 'AC 24°C → Δ9°C', '−30–40% consumo'],
        linaje:  { def: 'Diferencial térmico AC × temperatura exterior', version: 'v0.1', tipo: 'estimado', fuente: 'IDEAM 1981–2010 · ASHRAE 90.1' },
      },
      rec:    'Programar el AC a 24°C con temporizador: acción de mayor impacto, costo cero.',
      navBtn: { label: 'Ver recomendaciones', view: 'recomendaciones' },
    },
    {
      matcher: /consume más|qué consume|electrodoméstico|equipo|aparato|hábito|cuesta más/i,
      say: 'Miré la composición estimada de tu consumo según los equipos que declaraste. Sin etiqueta RETIQ capturada, el resultado es cualitativo: te digo el orden, no la cifra.',
      trace: [
        { sig: false, nm: 'Leí tu inventario de Equipos', obj: 'Equipos', dsc: 'Equipos declarados: AC (5h/día, 7 años), nevera, calentador. Sin etiqueta RETIQ — nivel N0.' },
        { sig: true,  nm: 'Estimé la distribución ordinal', obj: 'Hogar',  dsc: 'AC: primer consumidor (~58% típico UPME). Calentador: segundo (~19%). Nevera: tercero (~15%). Proporciones orientativas — no medidas.' },
        { sig: false, nm: 'Contrasté con referencia UPME', obj: null,      dsc: 'Distribución coherente con PROURE 2022 para hogar en clima cálido con AC. Precisión limitada sin consumo declarado del equipo.' },
      ],
      find: {
        eyebrow: 'Hallazgo · N0 ordinal (sin etiqueta)',
        title:   'El AC concentra <span class="it">la mayor parte</span> del consumo de tu hogar.',
        body:    'El AC es tu primer consumidor, seguido del calentador y la nevera. Son estimaciones orientativas basadas en perfiles típicos UPME — no cifras medidas de tu equipo específico.',
        ev:      ['AC: primer consumidor', 'Calentador: segundo', 'Nevera: tercero'],
        linaje:  { def: 'Distribución ordinal por Equipo (N0 — sin RETIQ)', version: 'v0.1', tipo: 'estimado', fuente: 'UPME PROURE 2022 · Metricas v0.1' },
      },
      rec:    'Para cifras en pesos y kWh: captura la etiqueta RETIQ de tu AC (disponible en Asesor de equipos).',
      navBtn: { label: 'Ver recomendaciones', view: 'recomendaciones' },
    },
    {
      matcher: /solar|panel|paneles|fotovoltaico/i,
      say: 'Calculé el caso de negocio para tu perfil: casa propia, consumo actual, incentivos vigentes en Colombia.',
      trace: [
        { sig: false, nm: 'Leí tu Hogar y tu Meta',      obj: 'Hogar · Meta',  dsc: 'Casa propia, estrato 4, baseline 310 kWh/mes.' },
        { sig: true,  nm: 'Calculé la Inversión solar',  obj: 'Tarifa',        dsc: 'Dimensionamiento: 3 kWp. Inversión $14.4M → efectiva $7.2M con Ley 1715 (50% deducción).' },
        { sig: false, nm: 'Verifiqué marco normativo',   obj: null,            dsc: 'Incentivos verificados: Ley 1715/2014, Decreto 829/2020, CREG 174/2021.' },
      ],
      find: {
        eyebrow: 'Hallazgo · caso de negocio',
        title:   'Un sistema de 3 kWp se paga en <span class="it">~2 años</span> con los incentivos actuales.',
        body:    'Inversión $14.4M. La deducción 50% de la Ley 1715 la baja a ~$7.2M efectivos. Ahorro anual ~$3.35M → payback 2.2 años. Melior diagnostica — no refiere proveedores.',
        ev:      ['3 kWp', '$14.4M inversión', '$7.2M efectiva', 'payback ~2.2 años'],
        linaje:  { def: 'Payback solar con deducción Ley 1715', version: 'v0.1', tipo: 'estimado', fuente: 'Ley 1715/2014 · Metricas v0.1' },
      },
      rec:    'Módulo solar detallado en Recomendaciones.',
      navBtn: { label: 'Ver módulo solar', view: 'recomendaciones' },
    },
    {
      matcher: /bajar|reducir|ahorrar|este mes/i,
      say: 'Analicé qué acciones tienen mayor impacto sobre tu factura con la menor inversión.',
      trace: [
        { sig: false, nm: 'Leí tus Registros de consumo', obj: 'RegistroDeConsumo', dsc: 'Historial: 6 períodos, tendencia −20% acumulado.' },
        { sig: true,  nm: 'Estimé el potencial de ahorro', obj: 'Recomendacion',    dsc: 'Proyección: −22 kWh sin inversión (7%). Con mantenimiento AC: −37 kWh total.' },
        { sig: false, nm: 'Contraté con referencia',       obj: null,               dsc: 'Rangos dentro de lo reportado por PROURE/UPME para hogares de este perfil.' },
      ],
      find: {
        eyebrow: 'Hallazgo · hoja de ruta',
        title:   'Tres acciones, <span class="it">cero inversión</span>, −20 kWh este mes.',
        body:    '1) AC a 24°C (−15 kWh). 2) Temporizador: apagado a la 1am (−5 kWh). 3) Nevera lejos del horno (−4 kWh). Juntas: −$18.000–$22.000/mes.',
        ev:      ['AC 24°C: −15 kWh', 'temporizador: −5 kWh', 'nevera: −4 kWh'],
        linaje:  { def: 'Potencial de ahorro por hábito (N0 cualitativo)', version: 'v0.1', tipo: 'estimado', fuente: 'UPME PROURE 2022 · Metricas v0.1' },
      },
      rec:    'Mantenimiento preventivo del AC: inversión baja, impacto alto.',
      navBtn: { label: 'Ver recomendaciones', view: 'recomendaciones' },
    },
  ];

  const defaultIntent = {
    say: 'Analicé tu historial y tu perfil. Aquí está lo que encontré.',
    trace: [
      { sig: false, nm: 'Leí tus Registros de consumo', obj: 'RegistroDeConsumo', dsc: 'Perfil completo e historial de 6 períodos.' },
      { sig: true,  nm: 'Estimé el progreso a tu Meta', obj: 'Meta',              dsc: 'Tendencia: −20% acumulado. Señal sostenida, no estocástica.' },
      { sig: false, nm: 'Verifiqué contra la Meta declarada', obj: null,          dsc: 'Progreso coherente. Sin anomalías en la serie.' },
    ],
    find: {
      eyebrow: 'Hallazgo · informativo',
      title:   'Reducción <span class="it">sostenida</span> y en línea con la meta.',
      body:    'Llevas 6 meses bajando el consumo de forma consistente. La señal es estructural: no es un mes bueno, es un cambio de patrón.',
      ev:      ['−61 kWh vs. base', '6 meses sostenido', '98% de la meta'],
      linaje:  { def: 'ProgresoAMeta (acumulado serie)', version: 'v0.1', tipo: 'estimado', fuente: 'RegistroDeConsumo · Meta declarada' },
    },
    rec:    'Siguiente palanca: mantenimiento del AC para sostener el ritmo.',
    navBtn: { label: 'Ver seguimiento', view: 'seguimiento' },
  };

  function match(text) {
    return intents.find(s => s.matcher.test(text)) || defaultIntent;
  }

  return { intents, defaultIntent, match };
})();
