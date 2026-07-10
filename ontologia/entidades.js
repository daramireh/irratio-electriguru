// ontologia/entidades.js — constructores de entidades del dominio (F2 v0.3)
// Produce objetos planos serializables. No hay lógica de negocio aquí.
'use strict';

const Entidades = (() => {

  function Hogar({ vivienda, tenencia, estrato, condicionesLocativas = null } = {}) {
    return { _entidad: 'Hogar', vivienda, tenencia, estrato, condicionesLocativas };
  }

  // claseRETIQ y consumoDeclaradoKwh: null hasta que el usuario capture la etiqueta (F4 P6)
  function Equipo({ id, nombre, tipo, claseRETIQ = null, consumoDeclaradoKwh = null, condicionesLocativas = null } = {}) {
    return { _entidad: 'Equipo', id, nombre, tipo, claseRETIQ, consumoDeclaradoKwh, condicionesLocativas };
  }

  // tipo: 'consumo' | 'ahorro' | 'co2'
  function Meta({ tipo, valor, lineaBase, diaCorte = 15, alertas = 'si' } = {}) {
    return { _entidad: 'Meta', tipo, valor, lineaBase, diaCorte, alertas, fechaCreacion: new Date().toISOString() };
  }

  // fuente: 'manual' | 'foto' | 'estimado'
  function RegistroDeConsumo({ periodo, kwh, fuente = 'manual', fechaCaptura = new Date().toISOString() } = {}) {
    return { _entidad: 'RegistroDeConsumo', periodo, kwh, fuente, fechaCaptura };
  }

  // Ciclo de vida: propuesta → aceptada → aplicada | ajustada → verificada
  //                                      → descartada(motivo)
  //                                      → obsoleta
  function Recomendacion({ id, titulo, categoria, porQue, kwhMes, copMes, dificultad, estado = 'propuesta' } = {}) {
    return {
      _entidad: 'Recomendacion',
      id, titulo, categoria, porQue, kwhMes, copMes, dificultad,
      estado,
      motivoDescarte: null,
      restriccion: null,
      fechaEstado: null,
    };
  }

  function Intervencion({ recomendacionId, tipo, descripcion, fecha = new Date().toISOString() } = {}) {
    return { _entidad: 'Intervencion', recomendacionId, tipo, descripcion, fecha };
  }

  // respuesta: 'aplicada' | 'ajustada' | 'descartada'
  function RetroalimentacionDeRecomendacion({ recomendacionId, respuesta, motivo = null, fecha = new Date().toISOString() } = {}) {
    return { _entidad: 'RetroalimentacionDeRecomendacion', recomendacionId, respuesta, motivo, fecha };
  }

  function MantenimientoDeEquipo({ equipoId, tipo, fecha = new Date().toISOString(), notas = '' } = {}) {
    return { _entidad: 'MantenimientoDeEquipo', equipoId, tipo, fecha, notas };
  }

  // estado: 'iniciado' | 'en_curso' | 'resuelto' | 'cerrado'
  function Reclamo({ facturaId, tipo, descripcion = '', estado = 'iniciado' } = {}) {
    return { _entidad: 'Reclamo', facturaId, tipo, descripcion, estado, fechaCreacion: new Date().toISOString() };
  }

  function Factura({ periodo, kwh, copTotal, operador = null } = {}) {
    return { _entidad: 'Factura', periodo, kwh, copTotal, operador };
  }

  function PeriodoDeFacturacion({ mes, anio, diaCorte } = {}) {
    return { _entidad: 'PeriodoDeFacturacion', mes, anio, diaCorte };
  }

  function Tarifa({ copPorKwh, estrato, vigencia = '2024' } = {}) {
    return { _entidad: 'Tarifa', copPorKwh, estrato, vigencia };
  }

  function ContextoClimatico({ ciudad, temperatura, fuente = 'IDEAM' } = {}) {
    return { _entidad: 'ContextoClimatico', ciudad, temperatura, fuente };
  }

  function Senal({ tipo, valor, confianza, descripcion } = {}) {
    return { _entidad: 'Senal', tipo, valor, confianza, descripcion };
  }

  function Operador({ nombre, region } = {}) {
    return { _entidad: 'Operador', nombre, region };
  }

  return {
    Hogar, Equipo, Meta, RegistroDeConsumo, Recomendacion,
    Intervencion, RetroalimentacionDeRecomendacion, MantenimientoDeEquipo,
    Reclamo, Factura, PeriodoDeFacturacion, Tarifa, ContextoClimatico, Senal, Operador,
  };
})();
