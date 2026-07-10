// pipeline.js — simulación del motor de 7 agentes de Electriguru
// Replica la lógica del taller BarranquiIA 2026 sin necesitar el backend Python.
// Cuando exista la API real, reemplazar Pipeline.run() por un fetch() a la misma.
'use strict';

const Pipeline = (() => {

  // =========================================================================
  // C1/C2 · Clasificación en cluster
  // Simplificado del K-Means entrenado sobre dataset_limpio.csv (DANE Colombia)
  // =========================================================================
  const CLUSTERS = {
    0: {
      nombre:      'Hogar de ventilación intensiva',
      descripcion: 'El AC concentra más del 55% del gasto eléctrico. Es el driver dominante y el mayor potencial de ahorro sin cambiar de equipo.',
      patron:      'Alta dependencia del aire acondicionado, especialmente en horas pico de calor exterior.',
      gasto_medio: 280000,
    },
    1: {
      nombre:      'Hogar con iluminación ineficiente',
      descripcion: 'Las bombillas incandescentes consumen entre 5 y 8 veces más energía que las LED para producir la misma luz.',
      patron:      'La iluminación supera el 30% del gasto total — proporción inusualmente alta para el tamaño del hogar.',
      gasto_medio: 195000,
    },
    2: {
      nombre:      'Hogar estándar multiaparato',
      descripcion: 'Consumo distribuido entre lavadora, televisión, iluminación y equipos de frío. Sin un driver único dominante.',
      patron:      'La eficiencia se gana por acumulación de mejoras en múltiples frentes, no por un solo cambio.',
      gasto_medio: 210000,
    },
    3: {
      nombre:      'Hogar en transición eficiente',
      descripcion: 'Ya adoptaste medidas eficientes. El margen de mejora está en el uso inteligente, no en cambiar equipos.',
      patron:      'Buena base de eficiencia. El siguiente nivel es optimizar horarios y hábitos de uso del frío.',
      gasto_medio: 160000,
    },
  };

  function asignarCluster(h) {
    const ventH  = h.ventilador_horas_semana || 0;
    const incand  = h.n_bombillas_incandescente || 0;
    const led    = h.n_bombillas_led || 0;
    const esAC   = h.tipo_ventilador_3_0 === 1;

    if (esAC && ventH > 56)               return 0; // AC intensivo
    if (incand > 4 && led < 3)            return 1; // iluminación ineficiente
    if (led >= incand && ventH < 28)      return 3; // eficiente
    return 2;                                        // estándar
  }

  // =========================================================================
  // C3 · Descriptor — perfil + recomendaciones con valores reales del hogar
  // =========================================================================

  // Temperatura Barranquilla (IDEAM · Estación Aeropuerto Ernesto Cortissoz · promedio 1981–2010)
  const TEMP_BQ = {
    'Ene': { m: 27, t: 32, n: 27 }, 'Feb': { m: 27, t: 33, n: 27 },
    'Mar': { m: 28, t: 34, n: 28 }, 'Abr': { m: 28, t: 33, n: 28 },
    'May': { m: 28, t: 32, n: 28 }, 'Jun': { m: 28, t: 33, n: 28 },
    'Jul': { m: 27, t: 33, n: 27 }, 'Ago': { m: 28, t: 34, n: 28 },
    'Sep': { m: 28, t: 33, n: 28 }, 'Oct': { m: 28, t: 32, n: 28 },
    'Nov': { m: 27, t: 31, n: 27 }, 'Dic': { m: 27, t: 32, n: 27 },
  };

  function _tempActual() {
    const meses = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    return TEMP_BQ[meses[new Date().getMonth()]] || TEMP_BQ['Jun'];
  }

  function generarRecomendaciones(h, clusterId, tarifa) {
    const recs = [];
    const ventH   = h.ventilador_horas_semana || 0;
    const incand   = h.n_bombillas_incandescente || 0;
    const led      = h.n_bombillas_led || 0;
    const hasTv    = !!h.has_tv;
    const tvH      = h.tv_horas_semana || 0;
    const hasLav   = !!h.has_lavadora;
    const frecAlta = !!h.frecuencia_lavado_3_0;
    const esAC     = h.tipo_ventilador_3_0 === 1;
    const esVentTecho = h.tipo_ventilador_1_0 === 1;
    const temp     = _tempActual();

    // ── Rec 1: temperatura del AC ──────────────────────────────────────────
    if (esAC && ventH > 0) {
      const kwhAhorro = Math.round(ventH * 0.35 * 4.3 * 0.35);
      recs.push({
        id: 'rec_ac_temp',
        categoria: 'ventilacion',
        titulo: 'Temperatura inteligente del AC: 24 °C, no 18 °C',
        por_que: `A ${temp.t} °C en la tarde, la diferencia de temperatura entre el exterior y tu AC a 18 °C es de ${temp.t - 18} °C. El compresor trabaja sin parar. Subir a 24 °C reduce esa diferencia a ${temp.t - 24} °C — el compresor descansa y consume entre 30 y 40 % menos.`,
        como: `Ajusta el termostato a 24 °C y enciende un ventilador de techo. La circulación de aire hace que 24 °C se sienta como 21 °C (efecto de enfriamiento por viento). No es sacrificio de confort, es física.`,
        contexto_bq: `Barranquilla: mañana ${temp.m} °C · tarde ${temp.t} °C · noche ${temp.n} °C (IDEAM). Pre-enfría de noche cuando el exterior está a ${temp.n} °C — tu AC trabaja mucho menos.`,
        kwhMes: kwhAhorro,
        copMes: Math.round(kwhAhorro * tarifa),
        dificultad: 'facil',
        impacto: 'alto',
      });
    }

    // ── Rec 2: horario AC / ventilador ───────────────────────────────────
    if ((esAC || esVentTecho) && ventH > 60) {
      const horasReducir = Math.round(ventH * 0.18);
      const kwhAhorro = Math.round(horasReducir * (esAC ? 0.85 : 0.06) * 4.3);
      recs.push({
        id: 'rec_horario_frio',
        categoria: 'ventilacion',
        titulo: `Reducir ${horasReducir} h/semana con temporizador`,
        por_que: `Con ${ventH} h/semana de uso, ${horasReducir} h menos son fáciles de capturar sin perder confort: apagarlo 30 min antes de dormir y no encenderlo hasta que el sol ya calienta (después de las 10 am).`,
        como: `Usa el temporizador integrado del equipo (casi todos los AC modernos lo tienen). Programa apagado automático a la 1 am y arranque a las 9 am.`,
        contexto_bq: `Las 6–9 am en Barranquilla están a ${temp.m} °C. Un ventilador de techo es suficiente hasta que el sol calienta — no necesitas AC en ese rango.`,
        kwhMes: kwhAhorro,
        copMes: Math.round(kwhAhorro * tarifa),
        dificultad: 'facil',
        impacto: ventH > 90 ? 'alto' : 'medio',
      });
    }

    // ── Rec 3: bombillas incandescentes → LED ───────────────────────────
    if (incand > 0) {
      const kwhAhorro = Math.round(incand * 0.035 * 5.5 * 30); // 35W ahorro × 5.5h/día × 30d
      recs.push({
        id: 'rec_led',
        categoria: 'iluminacion',
        titulo: `Cambiar ${incand} bombilla${incand > 1 ? 's' : ''} incandescente${incand > 1 ? 's' : ''} a LED`,
        por_que: `Tus ${incand} bombillas incandescentes consumen ${incand * 60} W en total. Cambiarlas a LED de 7 W cada una deja el mismo nivel de luz consumiendo solo ${incand * 7} W — un ahorro de ${incand * 53} W, equivalente a apagar ${Math.floor(incand * 53 / 80)} bombillas estándar.`,
        como: `Un LED de 7 W equivale en brillo a una incandescente de 60 W y dura 15–20 veces más. En tiendas de barrio el par cuesta $8.000–12.000 COP. La inversión se recupera en 1–2 meses.`,
        contexto_bq: null,
        kwhMes: kwhAhorro,
        copMes: Math.round(kwhAhorro * tarifa),
        dificultad: 'facil',
        impacto: incand >= 6 ? 'alto' : 'medio',
      });
    }

    // ── Rec 4: lavadora ─────────────────────────────────────────────────
    if (hasLav && frecAlta) {
      const kwhAhorro = 7;
      recs.push({
        id: 'rec_lavadora',
        categoria: 'lavado',
        titulo: 'Cargas completas y ciclo corto en la lavadora',
        por_que: 'Hacer cargas a medio llenar usa casi la misma energía que una carga completa. Pasar de más de 4 cargas/semana a 3–4 bien cargadas puede ahorrar hasta 7 kWh/mes.',
        como: 'Acumula la ropa para llenar la tambora. Usa el ciclo corto (30 min) para ropa poco sucia — la mayoría de lavadoras modernas lo tienen y consume 40 % menos que el ciclo normal.',
        contexto_bq: null,
        kwhMes: kwhAhorro,
        copMes: Math.round(kwhAhorro * tarifa),
        dificultad: 'facil',
        impacto: 'medio',
      });
    }

    // ── Rec 5: televisión ───────────────────────────────────────────────
    if (hasTv && tvH > 42 && recs.length < 4) {
      const kwhAhorro = Math.round((tvH - 35) * 0.10 * 4.3);
      recs.push({
        id: 'rec_tv',
        categoria: 'television',
        titulo: 'Modo ahorro de energía en el televisor',
        por_que: `Con ${tvH} h/semana de TV, activar el modo de ahorro (que reduce el brillo máximo automáticamente) puede bajar el consumo entre 20 y 30 % sin notar diferencia en la imagen.`,
        como: 'En la mayoría de televisores inteligentes: Ajustes → Imagen → Modo de ahorro de energía (o "Eco mode"). Actívalo y listo. No requiere inversión.',
        contexto_bq: null,
        kwhMes: kwhAhorro,
        copMes: Math.round(kwhAhorro * tarifa),
        dificultad: 'facil',
        impacto: 'bajo',
      });
    }

    return recs.slice(0, 4);
  }

  // =========================================================================
  // C4 · Traductor — cambios de features aplicados
  // =========================================================================
  function aplicarCambios(h, recs) {
    const mod = { ...h };
    const cambios = [];

    recs.forEach(r => {
      if (r.id === 'rec_ac_temp' && h.tipo_ventilador_3_0) {
        const orig = h.ventilador_horas_semana;
        mod.ventilador_horas_semana = Math.round(orig * 0.65);
        cambios.push({ variable: 'ventilador_horas_efectivas', valor_original: orig, valor_nuevo: mod.ventilador_horas_semana });
      }
      if (r.id === 'rec_horario_frio') {
        const orig = mod.ventilador_horas_semana;
        mod.ventilador_horas_semana = Math.max(0, Math.round(orig * 0.82));
        cambios.push({ variable: 'ventilador_horas_semana', valor_original: orig, valor_nuevo: mod.ventilador_horas_semana });
      }
      if (r.id === 'rec_led') {
        const orig = h.n_bombillas_incandescente;
        mod.n_bombillas_incandescente = 0;
        mod.n_bombillas_led = (h.n_bombillas_led || 0) + orig;
        cambios.push({ variable: 'n_bombillas_incandescente', valor_original: orig, valor_nuevo: 0 });
        cambios.push({ variable: 'n_bombillas_led', valor_original: h.n_bombillas_led || 0, valor_nuevo: mod.n_bombillas_led });
      }
      if (r.id === 'rec_lavadora' && h.frecuencia_lavado_3_0) {
        mod.frecuencia_lavado_3_0 = 0;
        mod.frecuencia_lavado_2_0 = 1;
        cambios.push({ variable: 'frecuencia_lavado', valor_original: '> 4 cargas/sem', valor_nuevo: '2–4 cargas/sem' });
      }
    });

    return { hogar_modificado: mod, cambios_aplicados: cambios };
  }

  // =========================================================================
  // C5 · Predictor — gasto proyectado
  // =========================================================================
  function predecirGasto(baseline_kwh, recs) {
    const ahorroTotal = recs.reduce((s, r) => s + (r.kwhMes || 0), 0);
    return Math.max(Math.round(baseline_kwh * 0.50), baseline_kwh - ahorroTotal);
  }

  // =========================================================================
  // C6 · Impacto — cuantifica ahorro y genera equivalencias
  // =========================================================================
  function calcularImpacto(gastoActualKwh, gastoProyKwh, estrato) {
    const ahorroKwh = Math.max(0, gastoActualKwh - gastoProyKwh);
    const ahorroMes  = CONFIG.kwhACop(ahorroKwh, estrato);
    const ahorroAnio = ahorroMes * 12;
    const pct        = gastoActualKwh > 0 ? Math.round((ahorroKwh / gastoActualKwh) * 100) : 0;
    const nivel      = pct >= 20 ? 'alto' : pct >= 10 ? 'medio' : 'bajo';
    const co2Anio    = CONFIG.kwhACo2(ahorroKwh * 12);

    const equiv = [
      `${(co2Anio / CONFIG.equiv.arbolAnio).toFixed(1)} árboles/año absorbiendo CO₂`,
      `${Math.round(co2Anio / CONFIG.equiv.kmAutoGas)} km en auto de gasolina no recorridos al año`,
    ];
    if (ahorroMes >= 40000) equiv.push(`Suficiente para cubrir tu plan de datos móvil ${Math.floor(ahorroMes / 40000)} mes${Math.floor(ahorroMes / 40000) > 1 ? 'es' : ''}`);
    if (ahorroAnio >= 300000) equiv.push(`$${new Intl.NumberFormat('es-CO').format(ahorroAnio)} al año es el mercado de ${Math.round(ahorroAnio / 150000)} semanas`);

    return {
      ahorro_kwh_mes:    ahorroKwh,
      ahorro_mensual_cop: ahorroMes,
      ahorro_anual_cop:   ahorroAnio,
      porcentaje_ahorro:  pct,
      nivel_impacto:      nivel,
      co2_anual_kg:       co2Anio,
      equivalencias:      equiv,
      resumen: `Aplicando estas recomendaciones ahorrarías $${new Intl.NumberFormat('es-CO').format(ahorroMes)}/mes (${pct}% menos en tu factura).`,
    };
  }

  // =========================================================================
  // C7 · Explicador — diagnóstico final
  // =========================================================================
  function generarDiagnostico(cluster, recs, impacto) {
    const nivelLabel = { alto: 'con alto potencial de ahorro', medio: 'con buen potencial de ahorro', bajo: 'con margen de mejora moderado' };
    const primera = recs[0];
    return {
      titulo:         `${cluster.nombre} · ${nivelLabel[impacto.nivel_impacto]}`,
      resumen_perfil: cluster.descripcion,
      patron_consumo: cluster.patron,
      impacto_resumen: impacto.resumen,
      mensaje_final:  primera
        ? `El primer paso no cuesta nada: ${primera.titulo.toLowerCase()}. Es el cambio de mayor impacto y se puede hacer hoy.`
        : 'Tu hogar ya tiene buenas prácticas. Mantén el seguimiento mensual para consolidar el ahorro.',
      proximos_pasos: primera
        ? `Hoy: ${primera.como.split('.')[0]}.`
        : 'Registra tu factura cada mes para ver la evolución real.',
    };
  }

  // =========================================================================
  // run() · Pipeline completo (C1→C2→C3→C4→C5→C6→C7)
  // =========================================================================
  function run(hogar, baseline_kwh, estrato) {
    const tarifa = CONFIG.tarifa[estrato] || 900;

    const clusterId  = asignarCluster(hogar);                          // C1/C2
    const cluster    = CLUSTERS[clusterId];
    const recs       = generarRecomendaciones(hogar, clusterId, tarifa); // C3
    const { cambios_aplicados } = aplicarCambios(hogar, recs);          // C4
    const gastoProyKwh = predecirGasto(baseline_kwh, recs);             // C5
    const impacto    = calcularImpacto(baseline_kwh, gastoProyKwh, estrato); // C6
    const diagnostico = generarDiagnostico(cluster, recs, impacto);     // C7

    return {
      cluster_id:           clusterId,
      cluster,
      recomendaciones:      recs,
      cambios_aplicados,
      gasto_actual_kwh:     baseline_kwh,
      gasto_proyectado_kwh: gastoProyKwh,
      gasto_actual_cop:     CONFIG.kwhACop(baseline_kwh, estrato),
      gasto_proyectado_cop: CONFIG.kwhACop(gastoProyKwh, estrato),
      impacto,
      diagnostico,
    };
  }

  return { run, CLUSTERS, TEMP_BQ };
})();
