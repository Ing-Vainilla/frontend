import React, { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api/client';

export default function BoletosTab({ corridas, boletos, onApiResult, onRefresh }) {
  const [selectedCorridaId, setSelectedCorridaId] = useState('1');
  const [detalleCorrida, setDetalleCorrida] = useState(null);

  // Venta (Endpoint 5)
  const [idAsiento, setIdAsiento] = useState('1');
  const [ordenOrigen, setOrdenOrigen] = useState('2');
  const [ordenDestino, setOrdenDestino] = useState('4');
  const [nombrePasajero, setNombrePasajero] = useState('Luis Fernando Chan');
  const [tipoDescuento, setTipoDescuento] = useState('ESTUDIANTE');

  // Reubicación (Endpoint 6)
  const [editBoletoId, setEditBoletoId] = useState('');
  const [nuevoAsientoId, setNuevoAsientoId] = useState('');
  const [nuevoOrigen, setNuevoOrigen] = useState('1');
  const [nuevoDestino, setNuevoDestino] = useState('3');
  const [motivoCambio, setMotivoCambio] = useState('Cambio solicitado en taquilla');

  // Historial
  const [historialView, setHistorialView] = useState(null);
  const [loading, setLoading] = useState(false);

  const cargarDetalle = async (cid) => {
    const res = await apiRequest(`/api/corridas/${cid}`);
    if (res.ok) {
      setDetalleCorrida(res.data);
      const firstSeat = res.data.asientos?.[0];
      if (firstSeat && !res.data.asientos.some((s) => String(s.id_asiento) === String(idAsiento))) {
        setIdAsiento(String(firstSeat.id_asiento));
      }
      if (res.data.escalas?.length >= 2) {
        const maxOrd = res.data.escalas[res.data.escalas.length - 1].orden_escala;
        if (Number(ordenDestino) > maxOrd) setOrdenDestino(String(maxOrd));
      }
    }
  };

  useEffect(() => {
    if (selectedCorridaId) {
      cargarDetalle(selectedCorridaId);
    }
  }, [selectedCorridaId]);

  useEffect(() => {
    const activeTicket = boletos.find((b) => b.estado !== 'CANCELADO');
    if (activeTicket && !editBoletoId) {
      setEditBoletoId(String(activeTicket.id_boleto));
      setNuevoAsientoId(String(activeTicket.id_asiento));
      setNuevoOrigen(String(activeTicket.orden_escala_origen));
      setNuevoDestino(String(activeTicket.orden_escala_destino));
    }
  }, [boletos, editBoletoId]);

  const escalas = detalleCorrida?.escalas || [];
  const asientos = detalleCorrida?.asientos || [];

  const precioEstimado = useMemo(() => {
    const orig = escalas.find((e) => e.orden_escala === Number(ordenOrigen));
    const dest = escalas.find((e) => e.orden_escala === Number(ordenDestino));
    if (!orig || !dest || Number(ordenOrigen) >= Number(ordenDestino)) return null;
    const base = Number(dest.tarifa_base_desde_origen) - Number(orig.tarifa_base_desde_origen);
    const mult = { ECONOMICO: 1.0, PRIMERA_CLASE: 1.35, EJECUTIVO: 1.7 }[detalleCorrida?.corrida?.tipo_servicio] || 1.0;
    const desc = { NINGUNO: 0, ESTUDIANTE: 0.5, INAPAM: 0.5, MENOR: 0.5, VIAJE_REDONDO: 0.15 }[tipoDescuento] || 0;
    return (base * mult * (1 - desc)).toFixed(2);
  }, [escalas, ordenOrigen, ordenDestino, detalleCorrida, tipoDescuento]);

  const handleVenderBoleto = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await apiRequest('/api/boletos', {
        method: 'POST',
        body: JSON.stringify({
          id_corrida: Number(selectedCorridaId),
          id_asiento: Number(idAsiento),
          orden_escala_origen: Number(ordenOrigen),
          orden_escala_destino: Number(ordenDestino),
          nombre_pasajero: nombrePasajero,
          tipo_descuento: tipoDescuento
        })
      });
      onApiResult(result);
      if (result.ok) {
        await onRefresh();
        await cargarDetalle(selectedCorridaId);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCambiarAsiento = async (e) => {
    e.preventDefault();
    if (!editBoletoId) return;
    setLoading(true);
    try {
      const result = await apiRequest(`/api/boletos/${editBoletoId}/cambiar-asiento`, {
        method: 'PATCH',
        body: JSON.stringify({
          id_asiento: Number(nuevoAsientoId),
          orden_escala_origen: Number(nuevoOrigen),
          orden_escala_destino: Number(nuevoDestino),
          motivo: motivoCambio
        })
      });
      onApiResult(result);
      if (result.ok) {
        await onRefresh();
        await cargarDetalle(selectedCorridaId);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerHistorial = async (idBoleto) => {
    const res = await apiRequest(`/api/boletos/${idBoleto}/historial`);
    if (res.ok) {
      setHistorialView({ idBoleto, ...res.data });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="grid-2">
        {/* Endpoint 5: Venta de Boleto por Tramo */}
        <div className="card">
          <h2>
            Venta de Boletos por Tramo
            <span className="endpoint-tag">5. POST /api/boletos</span>
          </h2>
          <div className="hint-box">
            <strong>Trigger <code>trg_before_boleto_traslape</code> (INSERT):</strong> En Corrida #1, el <strong>Asiento 01</strong> ya está ocupado en tramo <code>1→2</code>. Puedes vender el <strong>Asiento 01</strong> en <code>2→4</code> (éxito) o intentar <code>1→3</code> (bloqueo por traslape).
          </div>

          <form onSubmit={handleVenderBoleto}>
            <div className="form-grid">
              <div className="form-field full">
                <label>Corrida</label>
                <select value={selectedCorridaId} onChange={(e) => setSelectedCorridaId(e.target.value)}>
                  {corridas.map((c) => (
                    <option key={c.id_corrida} value={c.id_corrida}>
                      #{c.id_corrida} — {c.nombre_ruta} ({c.tipo_servicio}) [{c.estado}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label>Escala Origen</label>
                <select value={ordenOrigen} onChange={(e) => setOrdenOrigen(e.target.value)}>
                  {escalas.map((esc) => (
                    <option key={esc.id_ruta_escala} value={esc.orden_escala}>
                      {esc.orden_escala}. {esc.codigo_terminal} ({esc.nombre_terminal})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label>Escala Destino</label>
                <select value={ordenDestino} onChange={(e) => setOrdenDestino(e.target.value)}>
                  {escalas.map((esc) => (
                    <option key={esc.id_ruta_escala} value={esc.orden_escala}>
                      {esc.orden_escala}. {esc.codigo_terminal} ({esc.nombre_terminal})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label>Asiento Seleccionado</label>
                <select value={idAsiento} onChange={(e) => setIdAsiento(e.target.value)}>
                  {asientos.map((a) => (
                    <option key={a.id_asiento} value={a.id_asiento}>
                      Asiento {a.numero_asiento} ({a.ubicacion}) — ID {a.id_asiento}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label>Descuento</label>
                <select value={tipoDescuento} onChange={(e) => setTipoDescuento(e.target.value)}>
                  <option value="NINGUNO">NINGUNO (0%)</option>
                  <option value="ESTUDIANTE">ESTUDIANTE (50%)</option>
                  <option value="INAPAM">INAPAM (50%)</option>
                  <option value="MENOR">MENOR (50%)</option>
                  <option value="VIAJE_REDONDO">VIAJE_REDONDO (15%)</option>
                </select>
              </div>

              <div className="form-field full">
                <label>Nombre del Pasajero</label>
                <input
                  value={nombrePasajero}
                  onChange={(e) => setNombrePasajero(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="actions-row" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                Tarifa calculada:{' '}
                <strong>{precioEstimado ? `$${precioEstimado} MXN` : 'Tramo inválido'}</strong>
              </div>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                Emitir Boleto
              </button>
            </div>
          </form>

          <h3 style={{ marginTop: 18 }}>
            Mapa Dinámico de Asientos — Bus {detalleCorrida?.unidad_activa?.numero_economico || 'N/A'}
          </h3>
          <div className="seat-grid">
            {asientos.map((a) => {
              const occupied = a.tramos_ocupados?.length > 0;
              return (
                <div
                  key={a.id_asiento}
                  className={`seat-box ${String(a.id_asiento) === String(idAsiento) ? 'selected' : occupied ? 'partial' : 'free'}`}
                  onClick={() => setIdAsiento(String(a.id_asiento))}
                >
                  <div><strong>Asiento {a.numero_asiento}</strong></div>
                  <div style={{ fontSize: '0.74rem', color: '#475569' }}>{a.ubicacion}</div>
                  {occupied ? (
                    a.tramos_ocupados.map((t) => (
                      <div key={t.id_boleto} className="badge badge-warn" style={{ marginTop: 4 }}>
                        Tramo {t.orden_escala_origen}→{t.orden_escala_destino} (#{t.id_boleto})
                      </div>
                    ))
                  ) : (
                    <div className="badge badge-ok" style={{ marginTop: 4 }}>Libre todo el viaje</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Endpoint 6: Cambiar Asiento / Tramo */}
        <div className="card">
          <h2>
            Cambio de Asiento o Tramo
            <span className="endpoint-tag">6. PATCH /api/boletos/:id/cambiar-asiento</span>
          </h2>
          <div className="hint-box">
            <strong>Trigger <code>trg_before_boleto_traslape</code> (UPDATE):</strong> Reubica un boleto existente validando que el nuevo asiento/tramo no choque, calcula diferencia tarifaria y guarda trazabilidad en <code>historial_boleto</code> y <code>pago_boleto</code>.
          </div>

          <form onSubmit={handleCambiarAsiento}>
            <div className="form-grid">
              <div className="form-field full">
                <label>Boleto a Reubicar</label>
                <select
                  value={editBoletoId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setEditBoletoId(id);
                    const b = boletos.find((x) => String(x.id_boleto) === id);
                    if (b) {
                      setNuevoAsientoId(String(b.id_asiento));
                      setNuevoOrigen(String(b.orden_escala_origen));
                      setNuevoDestino(String(b.orden_escala_destino));
                    }
                  }}
                >
                  {boletos.map((b) => (
                    <option key={b.id_boleto} value={b.id_boleto}>
                      #{b.id_boleto} — {b.nombre_pasajero} | Corrida #{b.id_corrida} | Asiento {b.numero_asiento} | Tramo {b.orden_escala_origen}→{b.orden_escala_destino} [{b.estado}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label>Nuevo Asiento</label>
                <select value={nuevoAsientoId} onChange={(e) => setNuevoAsientoId(e.target.value)}>
                  {asientos.map((a) => (
                    <option key={a.id_asiento} value={a.id_asiento}>
                      Asiento {a.numero_asiento} (ID {a.id_asiento})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label>Nuevo Origen (orden)</label>
                <input
                  type="number"
                  min="1"
                  value={nuevoOrigen}
                  onChange={(e) => setNuevoOrigen(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label>Nuevo Destino (orden)</label>
                <input
                  type="number"
                  min="2"
                  value={nuevoDestino}
                  onChange={(e) => setNuevoDestino(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label>Motivo del Cambio</label>
                <input value={motivoCambio} onChange={(e) => setMotivoCambio(e.target.value)} />
              </div>
            </div>

            <div className="actions-row">
              <button type="submit" className="btn btn-primary" disabled={loading || !editBoletoId}>
                Aplicar Cambio de Asiento/Tramo
              </button>
            </div>
          </form>

          <h3 style={{ marginTop: 18 }}>Boletos Registrados</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Pasajero</th>
                  <th>Corrida / Asiento</th>
                  <th>Tramo</th>
                  <th>Pagado</th>
                  <th>Estado</th>
                  <th>Historial</th>
                </tr>
              </thead>
              <tbody>
                {boletos.map((b) => (
                  <tr key={b.id_boleto}>
                    <td><strong>#{b.id_boleto}</strong></td>
                    <td>
                      <div>{b.nombre_pasajero}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{b.tipo_descuento}</div>
                    </td>
                    <td>#{b.id_corrida} / Asiento {b.numero_asiento}</td>
                    <td>
                      {b.orden_escala_origen}→{b.orden_escala_destino} ({b.codigo_origen}→{b.codigo_destino})
                    </td>
                    <td>
                      <div>${b.precio_pagado}</div>
                      {Number(b.monto_reembolso) > 0 && (
                        <div style={{ fontSize: '0.75rem', color: '#b91c1c' }}>
                          Reembolso: ${b.monto_reembolso}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${b.estado === 'CANCELADO' ? 'badge-danger' : 'badge-ok'}`}>
                        {b.estado}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleVerHistorial(b.id_boleto)}
                      >
                        Ver
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {historialView && (
        <div className="card">
          <h3>
            Auditoría de Cambios y Pagos — Boleto #{historialView.idBoleto}
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setHistorialView(null)}>
              Cerrar
            </button>
          </h3>
          <div className="grid-2">
            <div>
              <strong>Historial de Cambios (`historial_boleto`)</strong>
              <table>
                <thead>
                  <tr>
                    <th>Evento</th>
                    <th>Asiento</th>
                    <th>Tramo</th>
                    <th>Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {historialView.cambios.map((c) => (
                    <tr key={c.id_historial_boleto}>
                      <td><span className="badge badge-info">{c.tipo_evento}</span></td>
                      <td>{c.asiento_anterior || '-'} → {c.asiento_nuevo || '-'}</td>
                      <td>
                        {c.orden_origen_anterior ? `${c.orden_origen_anterior}→${c.orden_destino_anterior}` : '-'} ⇒ {c.orden_origen_nuevo}→{c.orden_destino_nuevo}
                      </td>
                      <td>{c.motivo}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <strong>Movimientos de Pago (`pago_boleto`)</strong>
              <table>
                <thead>
                  <tr>
                    <th>Movimiento</th>
                    <th>Monto</th>
                    <th>Método</th>
                    <th>Referencia</th>
                  </tr>
                </thead>
                <tbody>
                  {historialView.pagos.map((p) => (
                    <tr key={p.id_pago}>
                      <td><span className="badge badge-warn">{p.tipo_movimiento}</span></td>
                      <td>${p.monto}</td>
                      <td>{p.metodo_pago}</td>
                      <td>{p.referencia}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
