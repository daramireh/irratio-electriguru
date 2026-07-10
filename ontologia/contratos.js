// ontologia/contratos.js — contratos de acción del dominio (F4)
// Fase 0: stubs que validan y persisten vía Store.
// Fase 1: dispararán actualizaciones de estado en UI (ciclo de vida de Recomendacion).
// Depende de: Store, Entidades
'use strict';

const Contratos = (() => {

  function marcarAplicada(rec) {
    const recs = Store.get('recomendaciones', []);
    const idx  = recs.findIndex(r => r.id === rec.id);
    if (idx >= 0) {
      recs[idx].estado     = 'aplicada';
      recs[idx].fechaEstado = new Date().toISOString();
      Store.set('recomendaciones', recs);
    }
  }

  function descartar(rec, motivo) {
    const recs = Store.get('recomendaciones', []);
    const idx  = recs.findIndex(r => r.id === rec.id);
    if (idx >= 0) {
      recs[idx].estado        = 'descartada';
      recs[idx].motivoDescarte = motivo || null;
      recs[idx].fechaEstado   = new Date().toISOString();
      Store.set('recomendaciones', recs);
    }
  }

  function reportarRestriccion(rec, restriccion) {
    const recs = Store.get('recomendaciones', []);
    const idx  = recs.findIndex(r => r.id === rec.id);
    if (idx >= 0) {
      recs[idx].estado      = 'ajustada';
      recs[idx].restriccion  = restriccion;
      recs[idx].fechaEstado  = new Date().toISOString();
      Store.set('recomendaciones', recs);
    }
  }

  function registrarConsumo(periodo, kwh, fuente) {
    const reg      = Entidades.RegistroDeConsumo({ periodo, kwh, fuente });
    const registros = Store.get('registros', []);
    const idx       = registros.findIndex(r => r.periodo === periodo);
    if (idx >= 0) { registros[idx] = reg; } else { registros.push(reg); }
    Store.set('registros', registros);
    return reg;
  }

  function replantearMeta(tipo, valor) {
    const meta  = Store.get('meta', {});
    const nueva = { ...meta, tipo, valor, fechaActualizacion: new Date().toISOString() };
    Store.set('meta', nueva);
    return nueva;
  }

  function registrarMantenimiento(equipoId, tipo, notas) {
    const m    = Entidades.MantenimientoDeEquipo({ equipoId, tipo, notas });
    const hist = Store.get('mantenimientos', []);
    hist.push(m);
    Store.set('mantenimientos', hist);
    return m;
  }

  function capturarEtiqueta(equipoId, claseRETIQ, consumoDeclaradoKwh) {
    const equipos = Store.get('equipos', []);
    const idx     = equipos.findIndex(e => e.id === equipoId);
    if (idx >= 0) {
      equipos[idx].claseRETIQ          = claseRETIQ;
      equipos[idx].consumoDeclaradoKwh = consumoDeclaradoKwh;
      Store.set('equipos', equipos);
    }
  }

  function registrarDecisionInversion(tipo, descripcion) {
    const hist = Store.get('inversiones', []);
    hist.push({ tipo, descripcion, fecha: new Date().toISOString() });
    Store.set('inversiones', hist);
  }

  function marcarVerificada(rec) {
    const recs = Store.get('recomendaciones', []);
    const idx  = recs.findIndex(r => r.id === rec.id);
    if (idx >= 0) {
      recs[idx].estado     = 'verificada';
      recs[idx].fechaEstado = new Date().toISOString();
      Store.set('recomendaciones', recs);
    }
  }

  function registrarReclamo(facturaId, tipo, descripcion) {
    const r       = Entidades.Reclamo({ facturaId, tipo, descripcion });
    const reclamos = Store.get('reclamos', []);
    reclamos.push(r);
    Store.set('reclamos', reclamos);
    return r;
  }

  return {
    marcarAplicada, marcarVerificada, descartar, reportarRestriccion, registrarConsumo,
    replantearMeta, registrarMantenimiento, capturarEtiqueta,
    registrarDecisionInversion, registrarReclamo,
  };
})();
