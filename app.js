// app.js — navegación, estado, localStorage, seed, chart, pipeline
'use strict';

const App = (() => {

  // =========================================================================
  // SEED DATA
  // =========================================================================
  const SEED_PERFIL = {
    nombre: '', onboarding_done: false,
  };

  const SEED_DEMO_PERFIL = {
    nombre: 'Carlos M.', inicial: 'CM',
    vivienda: 'casa', tenencia: 'propia', estrato: 4,
    baseline_kwh: 310, consumo_entrada: '310', unidad_entrada: 'kwh',
    meta_tipo: 'consumo', meta_valor: 20,
    dia_corte: 15, alertas: 'si',
    tiene_paneles: false, onboarding_done: true,
  };

  const SEED_HOGAR_UI = {
    personas: 3, luces_incand: 2, luces_led: 8, luces_fluor: 0, luces_halogena: 0,
    tipo_vent: 'ac', horas_vent: 5, antiguedad_ac: 7,
    tiene_nevera: true, tiene_calentador: true,
    tiene_lavadora: true, tipo_lavadora: 'superior', ciclos_lavadora: 3,
    tiene_tv: true, horas_tv: 4,
    tiene_plancha: false, tiene_airfryer: false, tiene_arrocera: false,
  };

  const SEED_SERIE = [
    { mes: 'Ene', kwh: 310 }, { mes: 'Feb', kwh: 298 }, { mes: 'Mar', kwh: 285 },
    { mes: 'Abr', kwh: 271 }, { mes: 'May', kwh: 258 }, { mes: 'Jun', kwh: 249 },
  ];

  // =========================================================================
  // localStorage — delegado a ontologia/store.js (Fase 0)
  // =========================================================================
  const LS = Store;

  // =========================================================================
  // ESTADO
  // =========================================================================
  let perfil     = LS.get('perfil',      SEED_PERFIL);
  let hogarUI    = LS.get('hogar_ui',    SEED_HOGAR_UI);
  let serie      = LS.get('serie',       SEED_SERIE);
  let pipeResult = LS.get('pipe_result', null);
  let chartInstance = null;

  // =========================================================================
  // CONVERSIÓN UI → PIPELINE
  // =========================================================================
  function uiToHogar(ui) {
    return {
      tipo_ventilador_1_0:      (ui.tipo_vent === 'abanico' || ui.tipo_vent === 'ambos') ? 1 : 0,
      tipo_ventilador_3_0:      (ui.tipo_vent === 'ac'      || ui.tipo_vent === 'ambos') ? 1 : 0,
      ventilador_horas_semana:  ui.horas_vent * 7,
      n_bombillas_incandescente: ui.luces_incand,
      n_bombillas_led:           ui.luces_led,
      has_lavadora:              ui.tiene_lavadora  ? 1 : 0,
      frecuencia_lavado_3_0:     ui.ciclos_lavadora > 4 ? 1 : 0,
      has_tv:                    ui.tiene_tv        ? 1 : 0,
      tv_horas_semana:           ui.horas_tv * 7,
    };
  }

  // =========================================================================
  // MÉTRICAS
  // =========================================================================
  function calcMetrics() {
    const estrato = perfil.estrato || 4;
    const base    = perfil.baseline_kwh || 310;
    const actual  = serie[serie.length - 1]?.kwh ?? base;
    const ahorroKwh = serie.reduce((acc, m) => acc + Math.max(0, base - m.kwh), 0);
    const ahorroCop = CONFIG.kwhACop(ahorroKwh, estrato);
    const co2Kg     = CONFIG.kwhACo2(ahorroKwh);
    let progreso = 0;
    if (perfil.meta_tipo === 'consumo' && perfil.meta_valor) {
      const metaKwh = base * (1 - perfil.meta_valor / 100);
      if (base - metaKwh > 0) progreso = Math.min(100, Math.round(((base - actual) / (base - metaKwh)) * 100));
    }
    const reduccion = Math.round(((base - actual) / base) * 100);
    return { base, actual, ahorroKwh, ahorroCop, co2Kg, progreso, reduccion, estrato };
  }

  function calcSolar() {
    const m = calcMetrics();
    const kwp        = CONFIG.kwhAKwp(m.base);
    const inversion  = Math.round(kwp * CONFIG.solar.costoPorKwp);
    const ahorroAnual = CONFIG.kwhACop(m.base * 12, m.estrato);
    const pb          = CONFIG.payback(kwp, ahorroAnual);
    return { kwp, inversion, ahorroAnual, pb };
  }

  // =========================================================================
  // HELPERS DOM
  // =========================================================================
  function set(id, html) { const el = document.getElementById(id); if (el) el.innerHTML = html; }
  function val(id, v)    { const el = document.getElementById(id); if (el) el.value = v; }
  function fmt(n)        { return Math.round(n).toLocaleString('es-CO'); }

  function toggle(grupo, activo) {
    document.querySelectorAll(`[data-tg="${grupo}"]`).forEach(b => {
      b.classList.toggle('on', b.dataset.val === String(activo));
    });
  }

  function getCnt(id)   { return parseInt(document.getElementById('cnt-' + id)?.textContent || '0'); }
  function setCnt(id, v) { const el = document.getElementById('cnt-' + id); if (el) el.textContent = Math.max(0, v); }

  function updateRangeLabel(lblId, value, unit) {
    const el = document.getElementById(lblId);
    if (el) el.textContent = value + ' ' + unit;
  }

  function updateVentFields() {
    const tipo = document.querySelector('[data-tg="vent"].on')?.dataset.val || 'ac';
    document.getElementById('field-antiguedad-ac')?.classList.toggle('hidden', tipo === 'abanico');
  }

  function updateSubEquip(tgName, subId) {
    const active = document.querySelector(`[data-tg="${tgName}"].on`)?.dataset.val;
    document.getElementById(subId)?.classList.toggle('hidden', active !== 'si');
  }

  // =========================================================================
  // PRÓXIMO CORTE
  // =========================================================================
  function proximoCorte(dia) {
    const now   = new Date();
    let target  = new Date(now.getFullYear(), now.getMonth(), dia);
    if (target <= now) target = new Date(now.getFullYear(), now.getMonth() + 1, dia);
    const dias  = Math.ceil((target - now) / 864e5);
    const names = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
    return { fecha: `${dia} de ${names[target.getMonth()]}`, dias };
  }

  function updateCortePreview(dia) {
    const c = proximoCorte(dia);
    set('corte-preview-date', c.fecha);
    set('corte-preview-dias', c.dias);
  }

  // =========================================================================
  // RENDER · Inicio
  // =========================================================================
  function renderInicio() {
    const { actual, ahorroCop, co2Kg, progreso, reduccion } = calcMetrics();
    const names = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
    const now   = new Date();

    set('inicio-eyebrow', `Panel · ${names[now.getMonth()]} ${now.getFullYear()}`);
    set('stat-kwh-v', `${actual} <span class="u">kWh</span>`);
    set('stat-kwh-d', `<b>−${reduccion}%</b> vs. línea base`);
    set('stat-cop-v', '$' + fmt(ahorroCop));
    set('stat-co2-v', `${co2Kg} <span class="u">kg</span>`);
    set('stat-co2-d', `≈ ${(co2Kg / CONFIG.equiv.arbolAnio).toFixed(1)} árboles/año absorbiendo`);
    set('stat-prog-v', `${progreso}<span class="u">%</span>`);

    const barI = document.getElementById('prog-bar-i');
    if (barI) barI.style.width = progreso + '%';
    set('prog-label-i', `Meta: reducir ${perfil.meta_valor || 20}% · ${progreso}% alcanzado`);

    const chip = document.getElementById('userchip-name');
    if (chip) chip.textContent = perfil.nombre || 'Usuario';

    // Próximo corte
    const sec = document.getElementById('sec-corte');
    if (sec && perfil.dia_corte) {
      sec.style.display = '';
      const c = proximoCorte(perfil.dia_corte);
      set('corte-date',     c.fecha);
      set('corte-dias-num', c.dias);
    }
  }

  // =========================================================================
  // RENDER · Seguimiento
  // =========================================================================
  function renderSeguimiento() {
    const { actual, ahorroCop, co2Kg, progreso, reduccion } = calcMetrics();

    set('seg-kwh-v', `${actual} <span class="u">kWh</span>`);
    set('seg-kwh-d', `<b class="pos">−${reduccion}%</b> vs. línea base`);
    set('seg-cop-v', '$' + fmt(ahorroCop));
    set('seg-cop-d', `acumulado ${serie.length} meses`);
    set('seg-co2-v', `${co2Kg} <span class="u">kg</span>`);
    set('seg-prog-v', `${progreso}<span class="u">%</span>`);
    set('seg-prog-v2', progreso + '%');

    const barS = document.getElementById('prog-bar-s');
    if (barS) barS.style.width = progreso + '%';
    set('prog-label-s', `Meta: reducir ${perfil.meta_valor || 20}% · ${progreso}% alcanzado`);

    // HK: equivalencias CO₂ solo si meta es CO₂ o hay preferencia declarada
    const mostrarCO2 = perfil.meta_tipo === 'co2';
    const secEq = document.getElementById('sec-equivalencias');
    if (secEq) secEq.classList.toggle('hidden', !mostrarCO2);
    if (mostrarCO2) {
      set('seg-co2-v2', `${co2Kg} kgCO₂`);
      set('eq-arboles', (co2Kg / CONFIG.equiv.arbolAnio).toFixed(1) + ' árboles/año absorbiendo CO₂');
      set('eq-km',      Math.round(co2Kg / CONFIG.equiv.kmAutoGas) + ' km en auto de gasolina no recorridos');
      set('eq-nota',    `Factor: ${CONFIG.factorEmision} kgCO₂/kWh — SIN colombiano (UPME/XM)`);
    }

    renderTabla();
    renderChart();
  }

  function renderTabla() {
    const tbody = document.getElementById('tabla-serie');
    if (!tbody) return;
    const base    = perfil.baseline_kwh || 310;
    const estrato = perfil.estrato || 4;
    tbody.innerHTML = serie.map(m => {
      const ahorro = Math.max(0, base - m.kwh);
      const cop    = CONFIG.kwhACop(ahorro, estrato);
      const co2    = CONFIG.kwhACo2(ahorro);
      const pct    = Math.round(((base - m.kwh) / base) * 100);
      return `<tr>
        <td class="name">${m.mes}</td>
        <td class="r num">${m.kwh}</td>
        <td class="r num ${ahorro > 0 ? 'hi' : ''}">${ahorro > 0 ? fmt(ahorro) : '—'}</td>
        <td class="r">${cop > 0 ? '$' + fmt(cop) : '—'}</td>
        <td class="r">${pct > 0 ? '−' + pct + '%' : '—'}</td>
        <td class="r">${co2 > 0 ? co2 + ' kg' : '—'}</td>
      </tr>`;
    }).join('');
  }

  function renderChart() {
    const canvas = document.getElementById('chart-seguimiento');
    if (!canvas || !window.Chart) return;
    if (chartInstance) { chartInstance.destroy(); chartInstance = null; }

    const base    = perfil.baseline_kwh || 310;
    const metaKwh = base * (1 - (perfil.meta_valor || 20) / 100);
    const labels   = serie.map(m => m.mes);
    const real     = serie.map(m => m.kwh);
    const meta     = serie.map((_, i) => +((base - (base - metaKwh) * (i / (serie.length - 1))).toFixed(0)));
    const baseLine = serie.map(() => base);

    // R-P3: Intervenciones anotadas sobre la serie
    const MESES_ABREV = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    const recsAplicadas = Store.get('recomendaciones', []).filter(r =>
      (r.estado === 'aplicada' || r.estado === 'ajustada' || r.estado === 'verificada') && r.fechaEstado
    );
    const mesesIntervencion = new Set(
      recsAplicadas.map(r => MESES_ABREV[new Date(r.fechaEstado).getMonth()])
    );
    const intervencionData = labels.map((mes, i) => mesesIntervencion.has(mes) ? real[i] : null);
    const hayIntervenciones = intervencionData.some(v => v !== null);

    chartInstance = new Chart(canvas.getContext('2d'), {
      type: 'line',
      data: { labels, datasets: [
        { label: 'Línea base',   data: baseLine,        borderColor: '#3A3F55', borderWidth: 1.5, borderDash: [4,4], pointRadius: 0, tension: 0 },
        { label: 'Meta',         data: meta,            borderColor: 'rgba(91,75,255,0.45)', borderWidth: 1.5, borderDash: [6,3], pointRadius: 0, tension: 0.3 },
        { label: 'Real',         data: real,            borderColor: '#EDEEF3', borderWidth: 2, pointBackgroundColor: '#EDEEF3', pointRadius: 3.5, pointHoverRadius: 5, tension: 0.3 },
        ...(hayIntervenciones ? [{ label: 'Intervención', data: intervencionData, type: 'scatter', backgroundColor: '#5B4BFF', borderColor: '#7A6BFF', pointRadius: 9, pointHoverRadius: 11, pointStyle: 'triangle', showLine: false }] : []),
      ]},
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: { grid: { color: '#1a1e29' }, ticks: { color: '#7A8194', font: { family: 'Inter', size: 11 } } },
          y: { grid: { color: '#1a1e29' }, ticks: { color: '#7A8194', font: { family: 'Inter', size: 11 }, callback: v => v + ' kWh' } },
        },
        plugins: {
          legend: { labels: { color: '#7A8194', font: { family: 'Inter', size: 12 }, boxWidth: 12, padding: 16, usePointStyle: true, pointStyleWidth: 16 } },
          tooltip: {
            backgroundColor: '#10121B', borderColor: '#222633', borderWidth: 1,
            titleColor: '#EDEEF3', bodyColor: '#C9CCD6', padding: 12,
            callbacks: { label: ctx => ' ' + ctx.dataset.label + ': ' + ctx.parsed.y + ' kWh' },
          },
        },
      },
    });
  }

  // =========================================================================
  // RECOMENDACIONES — guardado + ciclo de vida (R-P2)
  // =========================================================================
  function saveRecomendaciones(pipeRecs) {
    if (!pipeRecs?.length) return [];
    const existing = Store.get('recomendaciones', []);
    const recs = pipeRecs.map((r, i) => {
      const id = 'R-' + (i + 1);
      const ex = existing.find(e => e.id === id);
      return {
        id,
        titulo:       r.titulo,
        categoria:    r.categoria,
        porQue:       r.por_que,
        kwhMes:       r.kwhMes,
        copMes:       r.copMes,
        dificultad:   r.dificultad,
        contextoBq:   r.contexto_bq || null,
        estado:       ex?.estado        || 'propuesta',
        motivoDescarte: ex?.motivoDescarte || null,
        restriccion:  ex?.restriccion   || null,
        fechaEstado:  ex?.fechaEstado   || null,
      };
    });
    Store.set('recomendaciones', recs);
    return recs;
  }

  // =========================================================================
  // RENDER · Recomendaciones
  // =========================================================================
  function venn() {
    return `<svg class="venn" width="46" height="34" viewBox="0 0 46 34" aria-hidden="true">
      <circle cx="17" cy="17" r="14" fill="none" stroke="#3A3F55" stroke-width="1.3"/>
      <circle cx="29" cy="17" r="14" fill="none" stroke="#3A3F55" stroke-width="1.3"/>
      <path d="M23 4.5a14 14 0 0 1 0 25 14 14 0 0 1 0-25Z" fill="#5B4BFF" fill-opacity="0.22"/>
      <circle cx="23" cy="17" r="3" fill="#5B4BFF"/>
    </svg>`;
  }

  const ESTADO_LABEL = {
    propuesta:  'Propuesta',
    aceptada:   'Aceptada',
    aplicada:   'Aplicada',
    ajustada:   'Ajustada',
    verificada: 'Verificada ✓',
    descartada: 'Descartada',
    obsoleta:   'Obsoleta',
  };

  function renderRecomendaciones() {
    // Solar (condicional)
    const solar   = document.getElementById('sec-solar');
    const mostrar = perfil.vivienda === 'casa' && perfil.tenencia === 'propia' && !perfil.tiene_paneles;
    solar?.classList.toggle('hidden', !mostrar);
    if (mostrar && solar) {
      const s    = calcSolar();
      const base = perfil.baseline_kwh || 310;
      set('solar-consumo', base + ' kWh/mes');
      set('solar-kwp',     s.kwp + ' kWp');
      set('solar-inv',     '$' + fmt(s.inversion));
      set('solar-inv-ef',  '$' + fmt(s.inversion * (1 - CONFIG.solar.deduccionRenta)) + ' efectivos');
      set('solar-ahorro',  '~$' + fmt(s.ahorroAnual));
      set('solar-pb',      '~' + s.pb + ' años');
    }

    const cont     = document.getElementById('recs-dinamicas');
    const estaticas = document.getElementById('recs-estaticas');
    if (!cont) return;

    const recs = Store.get('recomendaciones', []);
    if (!recs.length && !pipeResult?.recomendaciones?.length) { cont.innerHTML = ''; return; }

    // Si hay datos de pipeline pero no hay recs guardadas, guardarlas ahora
    if (!recs.length && pipeResult?.recomendaciones?.length) {
      saveRecomendaciones(pipeResult.recomendaciones);
    }

    const displayRecs = Store.get('recomendaciones', []);
    if (!displayRecs.length) { cont.innerHTML = ''; return; }

    if (estaticas) estaticas.style.display = 'none';

    const PILL = { facil: 'pill--sig', medio: 'pill--pos', alto: 'pill--warn' };
    const LBL  = { facil: 'Sin costo', medio: 'Inversión baja', alto: 'Requiere inversión' };
    const clusterNombre = pipeResult?.cluster?.nombre || 'tu hogar';

    cont.innerHTML = `<div class="cluster-ctx">Patrón de consumo: <span>${clusterNombre}</span></div><div class="finds">` +
      displayRecs.map(r => {
        const estado    = r.estado || 'propuesta';
        const pendiente = estado === 'propuesta' || estado === 'aceptada';
        const btnHtml   = pendiente ? `
          <div class="rec-actions">
            <button class="btn-rec-action btn-aplicar"  data-rec-id="${r.id}" data-rec-action="aplicar">Aplicar</button>
            <button class="btn-rec-action btn-ajustar"  data-rec-id="${r.id}" data-rec-action="ajustar">Ajustar</button>
            <button class="btn-rec-action btn-descartar" data-rec-id="${r.id}" data-rec-action="descartar">Descartar</button>
          </div>` : '';
        return `
          <article class="find">
            <div class="top">${venn()}<div class="eyebrow">${r.categoria}</div></div>
            <h3>${r.titulo}</h3>
            <p>${r.porQue}</p>
            ${r.contextoBq ? `<p style="font-size:12px;color:var(--text-3);margin-top:8px;font-style:italic">📍 ${r.contextoBq}</p>` : ''}
            <div class="ev">
              <span><b>${r.kwhMes}</b> kWh/mes</span>
              <span><b>$${fmt(r.copMes)}</b> /mes</span>
              <span>dificultad: <b>${r.dificultad}</b></span>
            </div>
            <div class="act">
              <span class="lifecycle-badge lifecycle-${estado}">${ESTADO_LABEL[estado] || estado}</span>
              <span class="pill ${PILL[r.dificultad] || 'pill--sig'}"><span class="d"></span>${LBL[r.dificultad] || 'Sin costo'}</span>
            </div>
            ${btnHtml}
          </article>`;
      }).join('') + `</div>`;

    // Listeners para botones de acción de ciclo de vida
    cont.querySelectorAll('[data-rec-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        const stored = Store.get('recomendaciones', []);
        const rec    = stored.find(r => r.id === btn.dataset.recId);
        if (!rec) return;
        const action = btn.dataset.recAction;
        if (action === 'aplicar')   Contratos.marcarAplicada(rec);
        if (action === 'ajustar')   Contratos.reportarRestriccion(rec, 'Ajustada desde el panel');
        if (action === 'descartar') Contratos.descartar(rec, 'Descartada desde el panel');
        renderRecomendaciones();
      });
    });
  }

  // =========================================================================
  // RENDER · Mi Perfil (summary grid)
  // =========================================================================
  function renderRegistro() {
    const VENT = { ac: 'AC', abanico: 'Abanico de techo', ambos: 'AC + abanico', ninguno: 'Ninguno' };
    const META = { consumo: 'Reducir consumo', ahorro: 'Ahorrar COP/mes', co2: 'Meta de CO₂' };
    set('prf-nombre',   perfil.nombre || '—');
    set('prf-vivienda', `${perfil.vivienda === 'casa' ? 'Casa' : 'Apartamento'} · ${perfil.tenencia === 'propia' ? 'Propia' : 'Arriendo'}`);
    set('prf-estrato',  String(perfil.estrato || '—'));
    set('prf-personas', String(hogarUI.personas || '—'));
    set('prf-baseline', `${perfil.baseline_kwh || '—'} kWh/mes`);
    set('prf-meta',     `${META[perfil.meta_tipo] || '—'}${perfil.meta_valor ? ' · ' + perfil.meta_valor + (perfil.meta_tipo === 'consumo' ? '%' : ' COP') : ''}`);
    set('prf-vent',     `${VENT[hogarUI.tipo_vent] || '—'} · ${hogarUI.horas_vent || 0} h/día`);
    set('prf-corte',    perfil.dia_corte ? `Día ${perfil.dia_corte} de cada mes` : '—');
  }

  function renderFooter() {
    const nombre = perfil.nombre || 'Usuario';
    const quien  = document.querySelector('.side .foot .who b');
    const sub    = document.querySelector('.side .foot .who span');
    const av     = document.querySelector('.avatar');
    const chip   = document.getElementById('userchip-name');
    if (quien) quien.textContent = nombre;
    if (sub)   sub.textContent   = `Estrato ${perfil.estrato || '—'} · ${perfil.vivienda === 'casa' ? 'Casa' : 'Apto'}`;
    if (av)    av.textContent    = perfil.inicial || nombre.slice(0, 2).toUpperCase();
    if (chip)  chip.textContent  = nombre;
  }

  // =========================================================================
  // DIAGNÓSTICO INICIAL — pipeline animado (screen-diagnostico, zone-cover)
  // =========================================================================
  function renderDiagnosticoInicial() {
    const container = document.getElementById('pipeline-container');
    if (!container) return;

    const hogar  = uiToHogar(hogarUI);
    const result = pipeResult || Pipeline.run(hogar, perfil.baseline_kwh || 310, perfil.estrato || 4);

    const STEPS = [
      { nm: 'Leí tu Hogar',                       dsc: `Perfil: ${hogarUI.personas || 3} personas, ventilación ${hogarUI.tipo_vent || 'ac'}, ${hogarUI.luces_incand || 0} incandescentes, ${hogarUI.luces_led || 0} LED.` },
      { nm: 'Comparé con hogares similares',       dsc: 'Distancia a perfiles de referencia (Costa Caribe, n=847). Asignación al grupo más próximo.' },
      { nm: 'Identifiqué tu patrón de consumo',   dsc: `Patrón: "${result.cluster.nombre}". ContextoClimático Barranquilla (IDEAM 1981–2010).` },
      { nm: 'Proyecté cambios sobre tus Equipos', dsc: `Crucé Recomendaciones con tu perfil. ${result.cambios_aplicados.length} ajuste(s): ${result.cambios_aplicados.map(c => c.variable).join(', ') || 'ninguno'}.` },
      { nm: 'Estimé tu consumo proyectado',       dsc: `Proyección: ${result.gasto_proyectado_kwh} kWh/mes (−${result.impacto.porcentaje_ahorro}% vs. actual). Definición v0.1, estimado.` },
      { nm: 'Calculé el ahorro en tu Tarifa',     dsc: `Ahorro: $${fmt(result.impacto.ahorro_mensual_cop)}/mes · ${result.impacto.co2_anual_kg} kgCO₂/año. Tarifa estrato ${perfil.estrato || 4}: ${CONFIG.tarifa[perfil.estrato || 4]} COP/kWh.` },
      { nm: 'Estructuré el diagnóstico',          dsc: 'Primera acción: ' + (result.recomendaciones[0]?.titulo || 'sin recomendación').toLowerCase() + '.' },
    ];

    const stepsHtml = STEPS.map((s, i) => `
      <div class="pipeline-step" id="pipe-step-${i}">
        <div class="step-dot" id="pipe-dot-${i}"></div>
        <div>
          <div class="step-nm">${s.nm}</div>
          <div class="step-dsc">${s.dsc}</div>
        </div>
      </div>`).join('');

    const recsHtml = result.recomendaciones.map(r => `
      <div class="rec-inline">
        <div class="rec-cat">${r.categoria}</div>
        <h4>${r.titulo}</h4>
        <p class="rec-why">${r.por_que}</p>
        ${r.contexto_bq ? `<p class="rec-bq">📍 ${r.contexto_bq}</p>` : ''}
        <div class="rec-nums">
          <span><b>${r.kwhMes} kWh/mes</b> de ahorro</span>
          <span><b>$${fmt(r.copMes)}</b> /mes</span>
          <span>dificultad: <b>${r.dificultad}</b></span>
        </div>
      </div>`).join('');

    const kpiHtml = `
      <div class="stats-3" style="margin-top:24px;margin-bottom:28px">
        <div class="stat">
          <div class="k">Ahorro proyectado / mes</div>
          <div class="v">$${fmt(result.impacto.ahorro_mensual_cop)}</div>
          <div class="delta">${result.impacto.porcentaje_ahorro}% menos en la factura</div>
        </div>
        <div class="stat">
          <div class="k">kWh / mes proyectados</div>
          <div class="v">${result.gasto_proyectado_kwh} <span class="u">kWh</span></div>
          <div class="delta">desde ${result.gasto_actual_kwh} kWh actuales</div>
        </div>
        <div class="stat">
          <div class="k">CO₂ evitado / año</div>
          <div class="v">${result.impacto.co2_anual_kg} <span class="u">kg</span></div>
          <div class="delta">${result.impacto.equivalencias[0] || ''}</div>
        </div>
      </div>`;

    container.innerHTML = `
      <div class="pipeline-trace">
        <div class="th">Análisis de tu Hogar · objetos consultados</div>
        ${stepsHtml}
      </div>
      <div class="diag-results" id="diag-results">
        <div class="cluster-card">
          <div class="cluster-badge">Cluster ${result.cluster_id} · ${result.impacto.nivel_impacto === 'alto' ? 'Alto potencial' : result.impacto.nivel_impacto === 'medio' ? 'Buen potencial' : 'Potencial moderado'}</div>
          <h2>${result.cluster.nombre} <span class="it"></span></h2>
          <p class="cluster-body">${result.cluster.descripcion}</p>
          <p class="cluster-pat">"${result.cluster.patron}"</p>
        </div>
        <div style="font-family:var(--serif);font-size:20px;font-weight:400;margin-bottom:12px">Recomendaciones priorizadas</div>
        ${recsHtml}
        ${kpiHtml}
        <div class="row" style="margin-top:8px">
          <button class="btn btn--loud" data-view="paso2">Establecer mi meta →</button>
        </div>
      </div>`;

    STEPS.forEach((_, i) => {
      setTimeout(() => {
        document.getElementById(`pipe-step-${i}`)?.classList.add('visible');
        const dot = document.getElementById(`pipe-dot-${i}`);
        if (dot) { dot.classList.add('running'); setTimeout(() => { dot.classList.remove('running'); dot.classList.add('done'); }, 350); }
      }, i * 480);
    });

    setTimeout(() => {
      const res = document.getElementById('diag-results');
      if (res) {
        res.classList.add('visible');
        res.querySelectorAll('[data-view]').forEach(el => {
          el.addEventListener('click', e => { e.preventDefault(); go(el.dataset.view); });
        });
      }
    }, STEPS.length * 480 + 400);
  }

  // =========================================================================
  // REGISTRAR MES
  // =========================================================================
  function renderRegistroMes() {
    val('reg-mes-periodo', ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'][new Date().getMonth()]);
    toggle('modo-mes', 'kwh');
    updateMesModo('kwh');
    document.getElementById('ocr-preview')?.classList.add('hidden');
    const uploadArea = document.getElementById('upload-area');
    if (uploadArea) uploadArea.innerHTML = `<div class="upload-icon">↑</div><p class="upload-text">Arrastra una foto o haz clic para seleccionar</p><p class="upload-sub">JPG, PNG, PDF · Melior extrae historial de 6 meses y promedio de la factura</p>`;
  }

  function updateMesModo(modo) {
    const manual = document.getElementById('mes-manual-field');
    const foto   = document.getElementById('mes-foto-area');
    const submit = document.querySelector('#form-mes [type="submit"]');
    const lbl    = document.getElementById('lbl-mes-kwh');
    const inp    = document.getElementById('reg-mes-kwh');
    if (!manual || !foto) return;
    manual.classList.toggle('hidden', modo !== 'kwh' && modo !== 'cop');
    foto.classList.toggle('hidden', modo !== 'foto');
    if (submit) submit.classList.toggle('hidden', modo === 'foto');
    if (modo === 'kwh' || modo === 'cop') {
      if (lbl) lbl.textContent = modo === 'cop' ? 'Valor de la factura (COP)' : 'Consumo en kWh';
      if (inp) inp.placeholder = modo === 'cop' ? '280000' : '240';
    }
  }

  function saveMonth(periodo, kwh) {
    const prevKwh = serie.length ? serie[serie.length - 1]?.kwh : null;

    const idx = serie.findIndex(m => m.mes === periodo);
    if (idx >= 0) { serie[idx].kwh = kwh; } else { serie.push({ mes: periodo, kwh }); }
    if (serie.length > 12) serie = serie.slice(-12);
    LS.set('serie', serie);

    // R-P3: persistir como RegistroDeConsumo en Store
    Contratos.registrarConsumo(periodo, kwh, 'manual');

    // R-P3: auto-verificar recomendaciones aplicadas si el consumo bajó
    if (prevKwh && kwh < prevKwh) {
      const recs     = Store.get('recomendaciones', []);
      const updated  = recs.map(r => r.estado === 'aplicada'
        ? { ...r, estado: 'verificada', fechaEstado: new Date().toISOString() }
        : r
      );
      if (updated.some((r, i) => r.estado !== recs[i].estado)) {
        Store.set('recomendaciones', updated);
      }
    }

    go('seguimiento');
  }

  function initRegistroMes() {
    const form = document.getElementById('form-mes');
    if (!form) return;

    document.querySelectorAll('[data-tg="modo-mes"]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-tg="modo-mes"]').forEach(b => b.classList.remove('on'));
        btn.classList.add('on');
        updateMesModo(btn.dataset.val);
      });
    });

    const uploadArea = document.getElementById('upload-area');
    const fileInput  = document.getElementById('reg-mes-foto');
    if (uploadArea && fileInput) {
      uploadArea.addEventListener('click', () => fileInput.click());
      uploadArea.addEventListener('dragover', e => { e.preventDefault(); uploadArea.classList.add('drag-over'); });
      uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('drag-over'));
      uploadArea.addEventListener('drop', e => { e.preventDefault(); uploadArea.classList.remove('drag-over'); simulateOCR(e.dataTransfer.files[0]); });
      fileInput.addEventListener('change', () => simulateOCR(fileInput.files[0]));
    }

    const btnApplyOCR  = document.getElementById('btn-apply-ocr');
    const btnCancelOCR = document.getElementById('btn-cancel-ocr');
    if (btnApplyOCR)  btnApplyOCR.addEventListener('click', applyBillOCR);
    if (btnCancelOCR) btnCancelOCR.addEventListener('click', () => {
      document.getElementById('ocr-preview')?.classList.add('hidden');
      const uploadArea2 = document.getElementById('upload-area');
      if (uploadArea2) uploadArea2.innerHTML = `<div class="upload-icon">↑</div><p class="upload-text">Arrastra una foto o haz clic para seleccionar</p><p class="upload-sub">JPG, PNG, PDF · Melior extrae historial de 6 meses y promedio de la factura</p>`;
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      const periodo = document.getElementById('reg-mes-periodo')?.value || 'Jul';
      const modo    = document.querySelector('[data-tg="modo-mes"].on')?.dataset.val || 'kwh';
      const rawVal  = parseFloat(document.getElementById('reg-mes-kwh')?.value || '0');
      if (!rawVal || rawVal <= 0) { alert('Ingresa un valor válido.'); return; }
      const kwh = modo === 'cop' ? Math.round(CONFIG.facturaAKwh(rawVal, perfil.estrato || 4)) : Math.round(rawVal);
      saveMonth(periodo, kwh);
    });
  }

  function simulateOCR(file) {
    if (!file) return;
    const uploadArea = document.getElementById('upload-area');
    if (!uploadArea) return;
    uploadArea.innerHTML = `<div class="upload-icon">⏳</div><p class="upload-text">Leyendo factura…</p><p class="upload-sub">Extrayendo historial de 6 meses y promedio</p>`;

    const base   = perfil.baseline_kwh || 310;
    const MESES  = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    const now    = new Date();
    const rows   = [];
    for (let i = 5; i >= 0; i--) {
      const d   = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mes = MESES[d.getMonth()];
      const kwh = Math.round(base * (1 - 0.18 * (5 - i) / 5 + (Math.random() * 0.08 - 0.04)));
      rows.push({ mes, kwh });
    }
    const promedio = Math.round(rows.reduce((s, r) => s + r.kwh, 0) / rows.length);

    setTimeout(() => {
      const tbody = document.getElementById('ocr-hist-body');
      if (tbody) {
        tbody.innerHTML = rows.map(r => `
          <tr>
            <td>${r.mes}</td>
            <td><input class="input hist-kwh-input" type="number" value="${r.kwh}" data-mes="${r.mes}" min="1"></td>
          </tr>`).join('');
      }
      const el = document.getElementById('ocr-promedio');
      if (el) el.textContent = `${promedio} kWh/mes`;
      document.getElementById('ocr-preview')?.classList.remove('hidden');
      uploadArea.innerHTML = `<div class="upload-icon">✓</div><p class="upload-text">${file.name}</p><p class="upload-sub">Factura leída · ${rows.length} períodos · promedio ${promedio} kWh</p>`;
    }, 2200);
  }

  function applyBillOCR() {
    document.querySelectorAll('#ocr-hist-body .hist-kwh-input').forEach(inp => {
      const mes = inp.dataset.mes;
      const kwh = parseInt(inp.value, 10);
      if (!mes || !(kwh > 0)) return;
      const idx = serie.findIndex(m => m.mes === mes);
      if (idx >= 0) { serie[idx].kwh = kwh; } else { serie.push({ mes, kwh }); }
      Contratos.registrarConsumo(mes, kwh, 'ocr-factura');
    });
    if (serie.length > 12) serie = serie.slice(-12);
    LS.set('serie', serie);

    // Promedio de la factura actualiza la línea base del seguimiento
    const promedioText = document.getElementById('ocr-promedio')?.textContent || '';
    const promedio = parseInt(promedioText);
    if (promedio > 0) {
      perfil = { ...perfil, baseline_kwh: promedio };
      LS.set('perfil', perfil);
      pipeResult = Pipeline.run(uiToHogar(hogarUI), promedio, perfil.estrato || 4);
      LS.set('pipe_result', pipeResult);
      saveRecomendaciones(pipeResult.recomendaciones);
    }
    go('seguimiento');
  }

  // =========================================================================
  // PASO 2 · Meta y alertas
  // =========================================================================
  function updateMetaLabel() {
    const tipo = document.querySelector('[data-tg="meta"].on')?.dataset.val || 'consumo';
    const lbl  = document.getElementById('lbl-meta-val');
    const inp  = document.getElementById('p2-meta-val');
    const LABEL = { consumo: '% de reducción objetivo', ahorro: 'COP que quieres ahorrar por mes', co2: 'kg de CO₂ a evitar por año' };
    const PH    = { consumo: '20', ahorro: '50000', co2: '15' };
    if (lbl) lbl.textContent = LABEL[tipo] || LABEL.consumo;
    if (inp) inp.placeholder = PH[tipo]    || PH.consumo;
  }

  function initPaso2() {
    const form = document.getElementById('form-paso2');
    if (!form) return;
    form.addEventListener('submit', e => {
      e.preventDefault();
      const metaTipo = document.querySelector('[data-tg="meta"].on')?.dataset.val  || 'consumo';
      const metaVal  = parseFloat(document.getElementById('p2-meta-val')?.value   || '20');
      const diaCorte = getCnt('dia-corte') || 15;
      const alertas  = document.querySelector('[data-tg="alertas"].on')?.dataset.val || 'si';
      perfil = { ...perfil, meta_tipo: metaTipo, meta_valor: metaVal, dia_corte: diaCorte, alertas, onboarding_done: true };
      LS.set('perfil', perfil);
      renderFooter();
      go('inicio');
    });
  }

  // =========================================================================
  // NAVEGACIÓN
  // =========================================================================
  const COVER_SCREENS = ['landing', 'paso1', 'wizard-diag', 'paso2'];
  const APP_VIEWS     = ['inicio', 'diagnostico', 'seguimiento', 'registro-mes', 'recomendaciones', 'asesor-equipos', 'registro'];
  const SCREEN_IDS    = { landing: 'screen-landing', paso1: 'screen-paso1', 'wizard-diag': 'screen-diagnostico', paso2: 'screen-paso2' };
  const VIEW_LABELS   = { inicio: 'Inicio', diagnostico: 'Diagnóstico', seguimiento: 'Seguimiento', 'registro-mes': 'Registrar mes', recomendaciones: 'Recomendaciones', 'asesor-equipos': 'Asesor de equipos', registro: 'Mi perfil' };

  function go(target) {
    const isCover = COVER_SCREENS.includes(target);
    const isApp   = APP_VIEWS.includes(target);
    if (!isCover && !isApp) return;

    const zoneCover = document.getElementById('zone-cover');
    const zoneApp   = document.getElementById('zone-app');

    if (isCover) {
      zoneCover?.classList.remove('hidden');
      zoneApp?.classList.add('hidden');
      COVER_SCREENS.forEach(s => {
        const el = document.getElementById(SCREEN_IDS[s]);
        if (el) el.classList.toggle('hidden', s !== target);
      });
      if (target === 'wizard-diag') renderDiagnosticoInicial();
      if (target === 'paso2') {
        const dia = perfil.dia_corte || 15;
        setCnt('dia-corte', dia);
        updateCortePreview(dia);
        toggle('meta',    perfil.meta_tipo || 'consumo');
        toggle('alertas', perfil.alertas   || 'si');
        if (perfil.meta_valor) val('p2-meta-val', perfil.meta_valor);
        updateMetaLabel();
      }
    } else {
      zoneCover?.classList.add('hidden');
      zoneApp?.classList.remove('hidden');
      APP_VIEWS.forEach(v => {
        const el = document.getElementById('view-' + v);
        if (el) el.classList.toggle('hidden', v !== target);
      });
      document.querySelectorAll('.nav a').forEach(a => {
        const active = a.dataset.view === target;
        a.classList.toggle('on', active);
        if (active) a.setAttribute('aria-current', 'page');
        else        a.removeAttribute('aria-current');
      });
      set('crumb', `<b>${VIEW_LABELS[target] || target}</b>`);
      document.getElementById('side')?.classList.remove('open');

      if (target === 'inicio')           renderInicio();
      if (target === 'seguimiento')      renderSeguimiento();
      if (target === 'recomendaciones')  renderRecomendaciones();
      if (target === 'asesor-equipos')   renderAsesorEquipos();
      if (target === 'registro')         renderRegistro();
      if (target === 'registro-mes')     renderRegistroMes();
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // =========================================================================
  // CHAT SIMULADO
  // =========================================================================
  // Intents en chat/intents-consulta.js — IntentsConsulta.match(texto)

  function buildTraceSteps(trace) {
    return trace.map(s => `
      <div class="step ${s.sig ? 'sig' : ''}">
        <span class="dot"></span>
        <div>
          <div class="nm">${s.nm}${s.obj ? ` <span class="obj-tag">${s.obj}</span>` : ''}</div>
          <div class="dsc">${s.dsc}</div>
        </div>
      </div>`).join('');
  }

  function buildLinaje(linaje) {
    if (!linaje) return '';
    return `<div class="linaje">
      <span class="linaje-tag">${linaje.def}</span>
      <span class="linaje-tag">${linaje.version}</span>
      <span class="linaje-tag linaje-${linaje.tipo}">${linaje.tipo}</span>
      <span class="linaje-fuente">Fuente: ${linaje.fuente}</span>
    </div>`;
  }

  function buildResponse(script) {
    const steps      = buildTraceSteps(script.trace);
    const navBtnHtml = script.navBtn
      ? `<button class="btn btn--quiet" data-view="${script.navBtn.view}">${script.navBtn.label}</button>`
      : '';

    return `
      <div class="msg-ai">
        <div class="mk"><span class="logo"><span class="i"><span class="dotless">ı</span></span></span></div>
        <div class="body">
          <div class="who">Melior</div>
          <p class="say">${script.say}</p>
          <div class="trace">
            <div class="th">Cómo llegué a este diagnóstico <span class="agents-run">objetos consultados</span></div>
            ${steps}
          </div>
          <div class="embed-find">
            <div class="top">${venn()}<div class="eyebrow">${script.find.eyebrow}</div></div>
            <h3>${script.find.title}</h3>
            <p>${script.find.body}</p>
            <div class="ev">${script.find.ev.map(e => `<span>${e}</span>`).join('')}</div>
            ${buildLinaje(script.find.linaje)}
          </div>
          <div class="close">
            <span class="rec">→ ${script.rec}</span>
            ${navBtnHtml}
          </div>
        </div>
      </div>`;
  }

  function buildReportResponse(intent, rec) {
    const steps    = buildTraceSteps(intent.confirmTrace);
    const recLabel = rec ? ` · ${rec.id}: ${rec.titulo}` : '';
    return `
      <div class="msg-ai">
        <div class="mk"><span class="logo"><span class="i"><span class="dotless">ı</span></span></span></div>
        <div class="body">
          <div class="who">Melior</div>
          <p class="say">${intent.say}</p>
          <div class="trace">
            <div class="th">Contrato ejecutado <span class="agents-run">dominio actualizado</span></div>
            ${steps}
          </div>
          <div class="embed-find">
            <div class="top">${venn()}<div class="eyebrow">${intent.confirmFind.eyebrow}</div></div>
            <h3>${intent.confirmFind.title}</h3>
            <p>${intent.confirmFind.body}</p>
            <div class="ev">${intent.confirmFind.ev.map(e => `<span>${e}</span>`).join('')}</div>
            ${recLabel ? `<div class="linaje"><span class="linaje-tag">Recomendación afectada</span><span class="linaje-fuente">${recLabel}</span></div>` : ''}
          </div>
          <div class="close">
            <span class="rec">→ Actualizado en tu panel de Recomendaciones</span>
            <button class="btn btn--quiet" data-view="recomendaciones">Ver estado actualizado</button>
          </div>
        </div>
      </div>`;
  }

  function appendUserMsg(text) {
    const thread = document.getElementById('chat-thread');
    if (!thread) return null;
    const msg = document.createElement('div');
    msg.className = 'msg-user';
    msg.textContent = text;
    thread.appendChild(msg);
    thread.scrollIntoView({ behavior: 'smooth', block: 'end' });
    return thread;
  }

  function appendAiMsg(html) {
    const thread = document.getElementById('chat-thread');
    if (!thread) return;
    const div = document.createElement('div');
    div.innerHTML = html;
    const aiMsg = div.firstElementChild;
    thread.appendChild(aiMsg);
    aiMsg.querySelectorAll('[data-view]').forEach(el => {
      el.addEventListener('click', e => { e.preventDefault(); go(el.dataset.view); });
    });
    thread.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }

  function handleReportIntent(intent, text) {
    const typing = document.getElementById('chat-typing');
    appendUserMsg(text);
    if (typing) typing.classList.add('visible');

    setTimeout(() => {
      if (typing) typing.classList.remove('visible');

      const recs      = Store.get('recomendaciones', []);
      const pendiente = recs.find(r => r.estado === 'propuesta' || r.estado === 'aceptada');

      // Captura RETIQ abre el selector de equipo y no muestra respuesta de reporte estándar
      if (intent.tipo === 'capturar-retiq') {
        showChatEquipoSelector();
        return;
      }

      if (intent.tipo === 'aplicar' && pendiente) {
        Contratos.marcarAplicada(pendiente);
      } else if (intent.tipo === 'descartar' && pendiente) {
        const motivoMatch = text.match(/(?:porque|ya que|es que|motivo[:\s]+)(.+)/i);
        Contratos.descartar(pendiente, motivoMatch ? motivoMatch[1].trim() : 'Sin especificar');
      } else if (intent.tipo === 'ajustar' && pendiente) {
        Contratos.reportarRestriccion(pendiente, text);
      } else if (intent.tipo === 'mantenimiento') {
        Contratos.registrarMantenimiento('ac', 'preventivo', text);
      } else if (intent.tipo === 'reclamo') {
        Contratos.registrarReclamo(null, 'factura', text);
      }

      const recActualizada = Store.get('recomendaciones', []).find(r => r.id === pendiente?.id) || pendiente;
      appendAiMsg(buildReportResponse(intent, recActualizada));
    }, 900);
  }

  function sendChat(text) {
    if (!text.trim()) return;
    // Intents de reporte tienen prioridad (R-P2)
    const reportIntent = IntentsReporte.match(text);
    if (reportIntent) { handleReportIntent(reportIntent, text); return; }

    const typing = document.getElementById('chat-typing');
    if (!appendUserMsg(text)) return;
    if (typing) typing.classList.add('visible');
    setTimeout(() => {
      if (typing) typing.classList.remove('visible');
      let script = IntentsConsulta.match(text);

      // Equipo-specific consumption query → N1 if RETIQ captured, N0 with CTA if not
      const eqMatch = text.match(/(?:cuánto consume|consume|gasta)\s+(?:el|mi|la|un)\s+(ac\b|aire(?: acondicionado)?|nevera|calentador|lavadora|airfryer|arrocera)/i);
      if (eqMatch) {
        const equipoId = normalizeEquipo(eqMatch[1]);
        const equipos  = Store.get('equipos', []);
        const equipo   = equipos.find(e => e.id === equipoId);
        script = equipo?.claseRETIQ
          ? buildEquipoN1Script(equipo)
          : buildEquipoN0Script(equipoId, equipo?.nombre || eqMatch[1]);
      }
      // P10-N1: upgrade generic "consume más" to quantitative if any RETIQ available
      else if (/consume más|qué consume|electrodoméstico|equipo|aparato|hábito|cuesta más/i.test(text)) {
        const conRetiq = Store.get('equipos', []).filter(e => e.claseRETIQ);
        if (conRetiq.length) script = buildN1ConsumoScript(conRetiq);
      }

      appendAiMsg(buildResponse(script));
    }, 1400);
  }

  // =========================================================================
  // FORMULARIO PASO 1 — inicialización
  // =========================================================================
  function initRegistro() {
    // Contadores
    document.querySelectorAll('.counter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id  = btn.dataset.counter;
        const dir = parseInt(btn.dataset.dir);
        const el  = document.getElementById('cnt-' + id);
        if (!el) return;
        let min = 0, max = Infinity;
        if (id === 'dia-corte') { min = 1; max = 28; }
        const newVal = Math.min(max, Math.max(min, (parseInt(el.textContent) || 0) + dir));
        el.textContent = newVal;
        if (id === 'dia-corte') updateCortePreview(newVal);
      });
    });

    // Sliders
    const horasVent = document.getElementById('reg-horas-vent');
    if (horasVent) horasVent.addEventListener('input', () => updateRangeLabel('lbl-horas-vent', horasVent.value, 'h'));
    const horasTv = document.getElementById('reg-horas-tv');
    if (horasTv)   horasTv.addEventListener('input', () => updateRangeLabel('lbl-horas-tv', horasTv.value, 'h'));

    // Toggles genéricos
    document.querySelectorAll('[data-tg]').forEach(btn => {
      btn.addEventListener('click', () => {
        const grp = btn.dataset.tg;
        if (grp === 'modo-mes') return;
        document.querySelectorAll(`[data-tg="${grp}"]`).forEach(b => b.classList.remove('on'));
        btn.classList.add('on');
        if (grp === 'viv' || grp === 'ten') updatePanelVis();
        if (grp === 'vent')        updateVentFields();
        if (grp === 'eq-lavadora') updateSubEquip('eq-lavadora', 'sub-lavadora');
        if (grp === 'eq-tv')       updateSubEquip('eq-tv', 'sub-tv');
        if (grp === 'meta')        updateMetaLabel();
      });
    });

    function updatePanelVis() {
      const viv = document.querySelector('[data-tg="viv"].on')?.dataset.val || 'casa';
      const ten = document.querySelector('[data-tg="ten"].on')?.dataset.val || 'propia';
      document.getElementById('panel-wrap')?.classList.toggle('hidden', !(viv === 'casa' && ten === 'propia'));
    }

    const form = document.getElementById('form-registro');
    if (!form) return;
    form.addEventListener('submit', e => {
      e.preventDefault();
      const nombre     = document.getElementById('reg-nombre')?.value.trim() || 'Usuario';
      const vivienda   = document.querySelector('[data-tg="viv"].on')?.dataset.val || 'casa';
      const tenencia   = document.querySelector('[data-tg="ten"].on')?.dataset.val || 'propia';
      const estrato    = parseInt(document.getElementById('reg-estrato')?.value || '4');
      const unidad     = document.querySelector('[data-tg="uni"].on')?.dataset.val || 'kwh';
      const consumoRaw = parseFloat(document.getElementById('reg-consumo')?.value || '310');
      const baseline   = unidad === 'cop' ? CONFIG.facturaAKwh(consumoRaw, estrato) : consumoRaw;
      const paneles    = document.getElementById('reg-paneles')?.checked || false;

      hogarUI = {
        personas:         getCnt('personas'),
        luces_incand:     getCnt('luces-incand'),
        luces_led:        getCnt('luces-led'),
        luces_fluor:      getCnt('luces-fluor'),
        luces_halogena:   getCnt('luces-halogena'),
        tipo_vent:        document.querySelector('[data-tg="vent"].on')?.dataset.val || 'ac',
        horas_vent:       parseInt(document.getElementById('reg-horas-vent')?.value || '5'),
        antiguedad_ac:    parseInt(document.getElementById('reg-antiguedad-ac')?.value || '5'),
        tiene_nevera:     document.querySelector('[data-tg="eq-nevera"].on')?.dataset.val    === 'si',
        tiene_calentador: document.querySelector('[data-tg="eq-calentador"].on')?.dataset.val === 'si',
        tiene_lavadora:   document.querySelector('[data-tg="eq-lavadora"].on')?.dataset.val   === 'si',
        tipo_lavadora:    document.querySelector('[data-tg="lav-tipo"].on')?.dataset.val      || 'superior',
        ciclos_lavadora:  getCnt('ciclos-lav'),
        tiene_tv:         document.querySelector('[data-tg="eq-tv"].on')?.dataset.val         === 'si',
        horas_tv:         parseInt(document.getElementById('reg-horas-tv')?.value || '4'),
        tiene_plancha:    document.querySelector('[data-tg="eq-plancha"].on')?.dataset.val     === 'si',
        tiene_airfryer:   document.querySelector('[data-tg="eq-airfryer"].on')?.dataset.val    === 'si',
        tiene_arrocera:   document.querySelector('[data-tg="eq-arrocera"].on')?.dataset.val    === 'si',
      };

      perfil = {
        nombre, inicial: nombre.slice(0, 2).toUpperCase(),
        vivienda, tenencia, estrato,
        consumo_entrada: String(consumoRaw), unidad_entrada: unidad,
        baseline_kwh: Math.round(baseline),
        tiene_paneles: paneles,
        onboarding_done: false,
      };

      const nb = perfil.baseline_kwh;
      serie = SEED_SERIE.map((m, i) => ({
        mes: m.mes,
        kwh: i === 0 ? nb : Math.round(nb * (1 - 0.20 * (i / (SEED_SERIE.length - 1)) * 0.98)),
      }));

      pipeResult = Pipeline.run(uiToHogar(hogarUI), perfil.baseline_kwh, perfil.estrato);
      saveRecomendaciones(pipeResult.recomendaciones);

      LS.set('perfil',      perfil);
      LS.set('hogar_ui',    hogarUI);
      LS.set('serie',       serie);
      LS.set('pipe_result', pipeResult);

      go('wizard-diag');
    });
  }

  // =========================================================================
  // RETIQ VÍA CHAT — captura de etiqueta desde el hilo de diagnóstico
  // =========================================================================
  function normalizeEquipo(texto) {
    const t = (texto || '').toLowerCase();
    if (/\bac\b|aire/.test(t))   return 'ac';
    if (/nevera/.test(t))         return 'nevera';
    if (/calentador/.test(t))     return 'calentador';
    if (/lavadora/.test(t))       return 'lavadora';
    if (/airfryer/.test(t))       return 'airfryer';
    if (/arrocera/.test(t))       return 'arrocera';
    return null;
  }

  function buildEquipoN1Script(equipo) {
    const estrato = perfil.estrato || 4;
    const copMes  = CONFIG.kwhACop(equipo.consumoDeclaradoKwh, estrato);
    return {
      say: `Leí la etiqueta RETIQ de ${equipo.nombre} y calculé el costo con tu tarifa de estrato ${estrato}.`,
      trace: [
        { sig: false, nm: `Leí tu Equipo: ${equipo.nombre}`, obj: 'Equipos', dsc: `RETIQ capturada: Clase ${equipo.claseRETIQ}, ${equipo.consumoDeclaradoKwh} kWh/mes declarados en etiqueta.` },
        { sig: true,  nm: 'Calculé el costo con tu Tarifa',   obj: 'Equipos · Tarifa', dsc: `${equipo.consumoDeclaradoKwh} kWh/mes × tarifa estrato ${estrato} → ~$${fmt(copMes)}/mes.` },
      ],
      find: {
        eyebrow: `Hallazgo · N1 cuantitativo · ${equipo.nombre}`,
        title: `${equipo.nombre}: <span class="it">${equipo.consumoDeclaradoKwh} kWh/mes</span> (RETIQ ${equipo.claseRETIQ}).`,
        body: `Consumo declarado en etiqueta: ${equipo.consumoDeclaradoKwh} kWh/mes. Costo estimado estrato ${estrato}: ~$${fmt(copMes)}/mes. Dato: sobre consumo declarado en etiqueta — estimado, no medido en tiempo real.`,
        ev: [`Clase RETIQ ${equipo.claseRETIQ}`, `${equipo.consumoDeclaradoKwh} kWh/mes`, `~$${fmt(copMes)}/mes`],
        linaje: { def: `Consumo declarado RETIQ · ${equipo.nombre}`, version: 'v0.1', tipo: 'estimado', fuente: 'RETIQ Res.41012/2015 · Metricas v0.1' },
      },
      rec: `Captura las etiquetas de los demás equipos para ver la distribución completa.`,
      navBtn: { label: 'Ver Asesor de equipos', view: 'asesor-equipos' },
    };
  }

  function buildEquipoN0Script(equipoId, nombre) {
    return {
      say: `Consulté ${nombre} en tu inventario. Aún no tiene etiqueta RETIQ — te doy el orden de magnitud.`,
      trace: [
        { sig: false, nm: `Leí tu Equipo: ${nombre}`, obj: 'Equipos', dsc: `Sin etiqueta RETIQ capturada — nivel N0. Sin cifra exacta de kWh ni COP.` },
        { sig: true,  nm: 'Estimé la posición en el perfil', obj: 'Equipos', dsc: `${nombre}: consumidor relevante según perfil UPME. Sin RETIQ no puedo darte kWh/mes ni COP/mes exactos.` },
      ],
      find: {
        eyebrow: 'Hallazgo · N0 (sin RETIQ)',
        title: `${nombre}: consumidor relevante, <span class="it">sin cifra exacta</span>.`,
        body: `Para saber cuánto consume exactamente ${nombre}, necesito la etiqueta RETIQ. Usa el 📷 en el chat para subirla — el resultado es inmediato.`,
        ev: [`${nombre}: sin etiqueta RETIQ`, 'nivel N0 — solo ordinal', 'captura RETIQ → nivel N1'],
        linaje: { def: 'Nivel N0 sin RETIQ', version: 'v0.1', tipo: 'estimado', fuente: 'UPME PROURE 2022 · Metricas v0.1' },
      },
      rec: 'Sube la foto de la etiqueta con el botón 📷 en el chat para pasar al nivel N1.',
      navBtn: { label: 'Ver Asesor de equipos', view: 'asesor-equipos' },
    };
  }

  function showChatEquipoSelector() {
    seedEquiposStore();
    const equipos = Store.get('equipos', []);

    const overlay = document.createElement('div');
    overlay.className = 'retiq-overlay';
    overlay.innerHTML = `
      <div class="retiq-modal">
        <div class="eyebrow">Etiqueta RETIQ · selecciona el equipo</div>
        <h3 style="font-family:var(--serif);font-size:17px;font-weight:400;margin:12px 0">¿De qué equipo es la etiqueta?</h3>
        <div class="stack" style="gap:8px;margin-top:16px">
          ${equipos.map(e => `
            <button class="btn btn--ghost equipo-sel-btn" data-equipo-id="${e.id}" data-equipo-nombre="${e.nombre}"
              style="justify-content:flex-start;gap:12px;text-align:left">
              <span>${e.nombre}</span>
              ${e.claseRETIQ
                ? `<span class="retiq-chip retiq-${e.claseRETIQ.toLowerCase()}" style="margin-left:auto">RETIQ ${e.claseRETIQ}</span>`
                : `<span style="color:var(--text-3);font-size:11px;margin-left:auto">Sin etiqueta</span>`}
            </button>`).join('')}
        </div>
        <button class="btn btn--ghost" id="btn-eqsel-cancel" style="margin-top:16px;width:100%;font-size:12px">Cancelar</button>
      </div>`;
    document.body.appendChild(overlay);

    const closeOverlay = () => {
      if (overlay.parentNode) document.body.removeChild(overlay);
      document.removeEventListener('keydown', escSel);
    };
    function escSel(e) { if (e.key === 'Escape') closeOverlay(); }
    document.addEventListener('keydown', escSel);
    document.getElementById('btn-eqsel-cancel').addEventListener('click', closeOverlay);

    overlay.querySelectorAll('.equipo-sel-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id     = btn.dataset.equipoId;
        const nombre = btn.dataset.equipoNombre;
        closeOverlay();
        appendUserMsg(`📷 Etiqueta RETIQ · ${nombre}`);
        const typing = document.getElementById('chat-typing');
        if (typing) typing.classList.add('visible');
        setTimeout(() => {
          if (typing) typing.classList.remove('visible');
          simulateRetiqOCR(id, nombre, (eid, enombre, clase, kwh) => {
            const estrato = perfil.estrato || 4;
            const copMes  = CONFIG.kwhACop(kwh, estrato);
            appendAiMsg(buildReportResponse({
              say: `Registré la etiqueta RETIQ de ${enombre}: Clase ${clase}, ${kwh} kWh/mes.`,
              confirmTrace: [
                { sig: false, nm: `Leí la foto de etiqueta`, dsc: `Extracción OCR: Clase ${clase}, ${kwh} kWh/mes declarados. Res. 41012/2015 (RETIQ).` },
                { sig: true,  nm: 'Registré la etiqueta en tus Equipos', dsc: `Contratos.capturarEtiqueta('${eid}', '${clase}', ${kwh}). Nivel N1 habilitado para ${enombre}.` },
              ],
              confirmFind: {
                eyebrow: `RETIQ capturada · ${enombre}`,
                title: `${enombre}: <span class="it">Clase ${clase}</span> · ${kwh} kWh/mes.`,
                body: `Consumo declarado en etiqueta: ${kwh} kWh/mes → ~$${fmt(copMes)}/mes (estrato ${estrato}). Ahora puedes preguntar "¿cuánto consume mi ${enombre.toLowerCase()}?" para ver el dato N1.`,
                ev: [`Clase RETIQ ${clase}`, `${kwh} kWh/mes`, `~$${fmt(copMes)}/mes`, 'nivel N1 habilitado'],
              },
            }, null));
          });
        }, 1200);
      });
    });
  }

  function initChatFoto() {
    const fileInput = document.getElementById('chat-retiq-foto');
    if (!fileInput) return;
    fileInput.addEventListener('change', () => {
      if (!fileInput.files[0]) return;
      fileInput.value = '';
      showChatEquipoSelector();
    });
  }

  // =========================================================================
  // ASESOR DE EQUIPOS — P6 (vista previa) + P10-N1
  // =========================================================================
  function seedEquiposStore() {
    if (Store.get('equipos', []).length) return;
    const defs = [
      { id: 'ac',         nombre: 'Aire acondicionado', tipo: 'climatización', show: hogarUI.tipo_vent === 'ac' || hogarUI.tipo_vent === 'ambos' },
      { id: 'nevera',     nombre: 'Nevera',              tipo: 'refrigeración', show: !!hogarUI.tiene_nevera },
      { id: 'calentador', nombre: 'Calentador de agua',  tipo: 'calor',         show: !!hogarUI.tiene_calentador },
      { id: 'lavadora',   nombre: 'Lavadora',            tipo: 'lavado',        show: !!hogarUI.tiene_lavadora },
      { id: 'airfryer',   nombre: 'Airfryer',            tipo: 'cocción',       show: !!hogarUI.tiene_airfryer },
      { id: 'arrocera',   nombre: 'Arrocera',            tipo: 'cocción',       show: !!hogarUI.tiene_arrocera },
    ];
    Store.set('equipos', defs.filter(d => d.show).map(({ id, nombre, tipo }) =>
      Entidades.Equipo({ id, nombre, tipo })
    ));
  }

  function renderAsesorEquipos() {
    const cont = document.getElementById('equipos-list');
    if (!cont) return;
    seedEquiposStore();
    const equipos  = Store.get('equipos', []);
    const HORAS    = { ac: hogarUI.horas_vent, nevera: 24, calentador: 2, lavadora: null, airfryer: 1, arrocera: 1 };
    const estrato  = perfil.estrato || 4;

    cont.innerHTML = equipos.map(e => {
      const hasRetiq = !!e.claseRETIQ;
      const horas    = HORAS[e.id];
      const horasStr = horas ? ` · ${horas} h/día` : '';
      const copMes   = hasRetiq ? CONFIG.kwhACop(e.consumoDeclaradoKwh, estrato) : null;
      return `
        <div class="equipo-card ${hasRetiq ? 'has-retiq' : ''}">
          <div class="equipo-head">
            <div>
              <div class="equipo-nombre">${e.nombre}</div>
              <div class="equipo-tipo">${e.tipo}${horasStr}</div>
            </div>
            ${hasRetiq
              ? `<span class="retiq-chip retiq-${e.claseRETIQ.toLowerCase()}">RETIQ ${e.claseRETIQ}</span>`
              : `<span class="retiq-chip retiq-none">Sin etiqueta</span>`}
          </div>
          ${hasRetiq ? `
            <div class="equipo-n1">
              <div class="kv"><span class="kk">Consumo declarado</span><span class="vv hi">${e.consumoDeclaradoKwh} kWh/mes</span></div>
              <div class="kv"><span class="kk">Costo estimado (estrato ${estrato})</span><span class="vv">$${fmt(copMes)}/mes</span></div>
              <div class="linaje" style="margin-top:10px">
                <span class="linaje-tag">N1 cuantitativo</span>
                <span class="linaje-tag linaje-estimado">estimado</span>
                <span class="linaje-fuente">Fuente: RETIQ Res.41012/2015 · Metricas v0.1</span>
              </div>
            </div>` : `
            <p class="equipo-hint">Captura la etiqueta RETIQ para obtener cifras reales de consumo y costo.</p>
            <button class="btn btn--quiet equipo-btn-retiq" data-equipo-id="${e.id}" data-equipo-nombre="${e.nombre}">
              Capturar etiqueta RETIQ
            </button>`}
        </div>`;
    }).join('');

    cont.querySelectorAll('.equipo-btn-retiq').forEach(btn => {
      btn.addEventListener('click', () => simulateRetiqOCR(btn.dataset.equipoId, btn.dataset.equipoNombre));
    });
  }

  function simulateRetiqOCR(equipoId, equipoNombre, onSaved) {
    const CLASES   = ['A', 'A', 'B'];
    const BASE_KWH = { ac: 112, nevera: 38, calentador: 55, lavadora: 16, airfryer: 11, arrocera: 8 };
    const clase    = CLASES[Math.floor(Math.random() * CLASES.length)];
    const kwh      = Math.round((BASE_KWH[equipoId] || 25) * (0.9 + Math.random() * 0.2));
    const estrato  = perfil.estrato || 4;
    const copMes   = CONFIG.kwhACop(kwh, estrato);

    const overlay = document.createElement('div');
    overlay.className = 'retiq-overlay';
    overlay.innerHTML = `
      <div class="retiq-modal">
        <div class="eyebrow">RETIQ · lectura simulada</div>
        <h3 style="font-family:var(--serif);font-size:18px;font-weight:400;margin:12px 0">${equipoNombre}</h3>
        <div class="retiq-label-display">
          <span class="retiq-chip retiq-${clase.toLowerCase()}" style="font-size:22px;padding:8px 20px;border-radius:8px">Clase ${clase}</span>
        </div>
        <div class="kv" style="margin-top:20px"><span class="kk">Consumo declarado en etiqueta</span><span class="vv hi">${kwh} kWh/mes</span></div>
        <div class="kv"><span class="kk">Costo estimado (estrato ${estrato})</span><span class="vv">$${fmt(copMes)}/mes</span></div>
        <div class="linaje" style="margin-top:12px">
          <span class="linaje-tag">Res. 41012/2015 (RETIQ)</span>
          <span class="linaje-tag linaje-estimado">estimado · no medido</span>
        </div>
        <p style="font-size:12px;color:var(--text-3);margin-top:14px;line-height:1.55">Melior usará este dato para calcular el costo de tus hábitos con este equipo (Nivel N1). En el Diagnóstico, pregunta "¿qué consume más?" para ver las cifras actualizadas.</p>
        <div class="row" style="margin-top:20px;gap:8px">
          <button class="btn btn--loud" id="btn-retiq-ok">Guardar etiqueta</button>
          <button class="btn btn--ghost" id="btn-retiq-cancel">Cancelar</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    const closeOverlay = () => {
      if (overlay.parentNode) document.body.removeChild(overlay);
      document.removeEventListener('keydown', escHandler);
    };
    function escHandler(e) { if (e.key === 'Escape') closeOverlay(); }
    document.addEventListener('keydown', escHandler);

    document.getElementById('btn-retiq-ok').addEventListener('click', () => {
      Contratos.capturarEtiqueta(equipoId, clase, kwh);
      closeOverlay();
      if (onSaved) onSaved(equipoId, equipoNombre, clase, kwh);
      else renderAsesorEquipos();
    });
    document.getElementById('btn-retiq-cancel').addEventListener('click', closeOverlay);
  }

  function buildN1ConsumoScript(equiposConRetiq) {
    const estrato  = perfil.estrato || 4;
    const total    = equiposConRetiq.reduce((s, e) => s + (e.consumoDeclaradoKwh || 0), 0);
    const copTotal = CONFIG.kwhACop(total, estrato);
    const evItems  = equiposConRetiq.map(e =>
      `${e.nombre}: <b>${e.consumoDeclaradoKwh} kWh</b> · RETIQ ${e.claseRETIQ}`
    );
    return {
      say: 'Crucé tus etiquetas RETIQ con el perfil de uso y la tarifa. Ahora tengo cifras reales de consumo por equipo.',
      trace: [
        { sig: false, nm: 'Leí tus Equipos con RETIQ', obj: 'Equipos', dsc: `RETIQ capturada: ${equiposConRetiq.map(e => `${e.nombre} (${e.claseRETIQ})`).join(', ')}.` },
        { sig: true,  nm: 'Calculé la distribución N1', obj: 'Equipos · Tarifa', dsc: `Consumo total de equipos con RETIQ: ${total} kWh/mes → ~$${fmt(copTotal)}/mes (estrato ${estrato}).` },
        { sig: false, nm: 'Contrasté con UPME', obj: null, dsc: 'Distribución coherente con PROURE 2022 para hogar con AC en clima cálido. N1: estimado sobre consumo declarado en etiqueta.' },
      ],
      find: {
        eyebrow: 'Hallazgo · N1 cuantitativo (con RETIQ)',
        title: 'Ahora tienes cifras reales: <span class="it">consumo y costo por equipo</span>.',
        body: `Con las etiquetas RETIQ, el consumo estimado de tus equipos es <b>${total} kWh/mes</b> (~$${fmt(copTotal)}/mes). Dato: estimado sobre consumo declarado en etiqueta — no medido en tiempo real.`,
        ev: evItems,
        linaje: { def: 'Distribución cuantitativa por Equipo (N1 — con RETIQ)', version: 'v0.1', tipo: 'estimado', fuente: 'RETIQ Res.41012/2015 · Metricas v0.1' },
      },
      rec: 'Para medición en tiempo real: conecta tu medidor inteligente (Así funcionará · Fase 4).',
      navBtn: { label: 'Ver Asesor de equipos', view: 'asesor-equipos' },
    };
  }

  // =========================================================================
  // INIT
  // =========================================================================
  function init() {
    Store.migrarV1aV2();

    if (!pipeResult && perfil.onboarding_done) {
      pipeResult = Pipeline.run(uiToHogar(hogarUI), perfil.baseline_kwh || 310, perfil.estrato || 4);
      LS.set('pipe_result', pipeResult);
    }
    if (pipeResult && !Store.get('recomendaciones', []).length) {
      saveRecomendaciones(pipeResult.recomendaciones);
    }

    renderFooter();
    go(perfil.onboarding_done ? 'inicio' : 'landing');

    // Navegación global
    document.querySelectorAll('[data-view]').forEach(el => {
      el.addEventListener('click', e => { e.preventDefault(); go(el.dataset.view); });
    });

    // Landing
    document.getElementById('btn-empezar')?.addEventListener('click', () => go('paso1'));
    document.getElementById('btn-ver-demo')?.addEventListener('click', () => {
      perfil     = { ...SEED_DEMO_PERFIL };
      hogarUI    = { ...SEED_HOGAR_UI };
      serie      = SEED_SERIE.map(m => ({ ...m }));
      pipeResult = Pipeline.run(uiToHogar(hogarUI), perfil.baseline_kwh, perfil.estrato);
      saveRecomendaciones(pipeResult.recomendaciones);
      LS.set('perfil', perfil); LS.set('hogar_ui', hogarUI);
      LS.set('serie',  serie);  LS.set('pipe_result', pipeResult);
      renderFooter();
      go('inicio');
    });

    // Menú móvil
    document.querySelector('.menu')?.addEventListener('click', () => {
      document.getElementById('side')?.classList.toggle('open');
    });

    // Reiniciar
    document.getElementById('btn-reset')?.addEventListener('click', () => { LS.clear(); location.reload(); });

    // Chat
    const btnCons  = document.getElementById('btn-consultar');
    const inputChat = document.getElementById('input-chat');
    if (btnCons && inputChat) {
      btnCons.addEventListener('click', () => { sendChat(inputChat.value); inputChat.value = ''; });
      inputChat.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(inputChat.value); inputChat.value = ''; }
      });
    }
    document.querySelectorAll('.chip-btn').forEach(ch => {
      ch.addEventListener('click', () => { sendChat(ch.textContent.trim()); });
    });

    initRegistro();
    initPaso2();
    initRegistroMes();
    seedEquiposStore();
    initChatFoto();
  }

  return { init, go };
})();

document.addEventListener('DOMContentLoaded', () => App.init());
