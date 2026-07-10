// ontologia/metricas.js — definiciones versionadas de métricas del dominio
// Fuente de verdad para toda cifra que aparece en el producto.
// config.js delega a este módulo; pipeline.js y app.js leen de él vía CONFIG.
'use strict';

const Metricas = (() => {

  const VERSION = '0.1';

  // Tarifa COP/kWh por estrato — parametrizable por operador
  // Fuente: CREG / EPM / Air-e / Codensa (rangos vigentes a 2024)
  const tarifa = { 1: 700, 2: 750, 3: 820, 4: 900, 5: 950, 6: 960 };

  // Factor de emisión kgCO₂/kWh — SIN colombiano (~90% hidráulico → factor bajo)
  // Fuente: UPME / XM — Informe de Sostenibilidad del SIN
  const factorEmision = 0.175;

  // Equivalencias para comunicar CO₂ evitado de forma tangible
  const equiv = {
    arbolAnio: 21,     // kg CO₂ absorbido por árbol maduro/año (FAO)
    kmAutoGas: 0.195,  // kg CO₂ por km en auto de gasolina (IDEAM)
  };

  // Incentivos solares — Ley 1715 de 2014 + CREG 174/2021
  const solar = {
    costoPorKwp:       4_800_000, // COP/kWp instalado (rango típico Colombia 2024)
    deduccionRenta:    0.50,      // 50% deducción en impuesto de renta (Ley 1715, Art. 11)
    ivaExcluido:       true,      // Equipos y servicios excluidos de IVA (Ley 1715, Art. 12)
    depreciacionAnios: 5,         // Depreciación acelerada (Decreto 829 de 2020)
    marcoLegal:        'Ley 1715 de 2014 · Decreto 829 de 2020',
    autogeneracion:    'CREG 174/2021 (autogeneración a pequeña escala · net-metering)',
    horasSolPico:      4.5,       // HSP promedio Colombia (varía: Caribe ~5.2, Bogotá ~4.0)
    eficienciaSistema: 0.80,      // Factor de rendimiento DC→AC, temperatura
  };

  // Consumo típico kWh/mes por electrodoméstico — uso promedio colombiano
  // Referencia: UPME / programa PROURE
  const equipos = {
    aire_acondicionado: { nombre: 'Aire acondicionado', ic: '◈', kwh: 180 },
    nevera:             { nombre: 'Nevera',             ic: '▣', kwh: 45  },
    lavadora:           { nombre: 'Lavadora',           ic: '◎', kwh: 18  },
    calentador:         { nombre: 'Calentador de agua', ic: '◉', kwh: 60  },
    airfryer:           { nombre: 'Air fryer',          ic: '◆', kwh: 12  },
    arrocera:           { nombre: 'Arrocera',           ic: '◇', kwh: 10  },
  };

  function facturaAKwh(cop, estrato) {
    return Math.round(cop / (tarifa[estrato] || 900));
  }

  function kwhACop(kwh, estrato) {
    return Math.round(kwh * (tarifa[estrato] || 900));
  }

  function kwhACo2(kwh) {
    return +(kwh * factorEmision).toFixed(1);
  }

  // Tamaño solar sugerido en kWp dado consumo mensual
  function kwhAKwp(kwhMes) {
    return +(kwhMes / (solar.horasSolPico * 30 * solar.eficienciaSistema)).toFixed(1);
  }

  // Payback simple en años (con deducción de renta aplicada)
  function payback(kwp, ahorroAnualCop) {
    const inversion = kwp * solar.costoPorKwp;
    const inversionEfectiva = inversion * (1 - solar.deduccionRenta);
    return +(inversionEfectiva / ahorroAnualCop).toFixed(1);
  }

  return { VERSION, tarifa, factorEmision, equiv, solar, equipos, facturaAKwh, kwhACop, kwhACo2, kwhAKwp, payback };
})();
