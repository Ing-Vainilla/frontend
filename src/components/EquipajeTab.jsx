import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

function nowLocalInput() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function EquipajeTab({ boletos, equipajes, onApiResult, onRefresh }) {
  // Endpoint 7: Documentar equipaje
  const [idBoleto, setIdBoleto] = useState('1');
  const [codigoTalon, setCodigoTalon] = useState('');
  const [descripcion, setDescripcion] = useState('Maleta de cabina negra');
  const [pesoKg, setPesoKg] = useState('14.5');

  // Endpoint 8: Actualizar estado
  const [selectedEqId, setSelectedEqId] = useState('1');
  const [nuevoEstado, setNuevoEstado] = useState('ENTREGADO');
  const [validadoPorTalon, setValidadoPorTalon] = useState(false);
  const [fechaEntrega, setFechaEntrega] = useState('');
  const [observacion, setObservacion] = useState('Entrega en banda destino');

  const [historialEquipaje, setHistorialEquipaje] = useState([]);
  const [loading, setLoading] = useState(false);

  const cargarHistorial = async (eqId) => {
    if (!eqId) return;
    const res = await apiRequest(`/api/equipaje/${eqId}/historial`);
    if (res.ok) setHistorialEquipaje(res.data);
  };

  useEffect(() => {
    if (equipajes.length > 0 && !equipajes.some((e) => String(e.id_equipaje) === String(selectedEqId))) {
      setSelectedEqId(String(equipajes[0].id_equipaje));
    }
  }, [equipajes, selectedEqId]);

  useEffect(() => {
    if (selectedEqId) cargarHistorial(selectedEqId);
  }, [selectedEqId]);

  const handleDocumentar = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await apiRequest(`/api/boletos/${idBoleto}/equipaje`, {
        method: 'POST',
        body: JSON.stringify({
          codigo_talon: codigoTalon.trim() || undefined,
          descripcion,
          peso_kg: Number(pesoKg)
        })
      });
      onApiResult(result);
      if (result.ok) {
        setCodigoTalon('');
        await onRefresh();
        if (result.data?.equipaje?.id_equipaje) {
          setSelectedEqId(String(result.data.equipaje.id_equipaje));
          await cargarHistorial(result.data.equipaje.id_equipaje);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleActualizarEstado = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await apiRequest(`/api/equipaje/${selectedEqId}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({
          estado: nuevoEstado,
          validado_por_talon: validadoPorTalon,
          fecha_entrega: fechaEntrega ? new Date(fechaEntrega).toISOString() : null,
          observacion_estado: observacion
        })
      });
      onApiResult(result);
      if (result.ok) {
        await onRefresh();
        await cargarHistorial(selectedEqId);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="grid-2">
        {/* Endpoint 7: Documentar Equipaje */}
        <div className="card">
          <h2>
            Documentar Equipaje en Bodega
            <span className="endpoint-tag">7. POST /api/boletos/:id/equipaje</span>
          </h2>
          <div className="hint-box">
            Registra la pieza vinculada al boleto y corrida con estado inicial <code>DOCUMENTADO</code>. El trigger <code>trg_after_insert_equipaje</code> crea automáticamente el primer evento en <code>historial_equipaje</code>.
          </div>

          <form onSubmit={handleDocumentar}>
            <div className="form-grid">
              <div className="form-field full">
                <label>Boleto Asociado</label>
                <select value={idBoleto} onChange={(e) => setIdBoleto(e.target.value)}>
                  {boletos.map((b) => (
                    <option key={b.id_boleto} value={b.id_boleto}>
                      #{b.id_boleto} — {b.nombre_pasajero} (Corrida #{b.id_corrida}) [{b.estado}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label>Código de Talón (opcional, autogenerable)</label>
                <input
                  placeholder="Ej. RM-TAL-2001"
                  value={codigoTalon}
                  onChange={(e) => setCodigoTalon(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label>Peso (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  value={pesoKg}
                  onChange={(e) => setPesoKg(e.target.value)}
                  required
                />
              </div>

              <div className="form-field full">
                <label>Descripción de la Pieza</label>
                <input
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="actions-row">
              <button type="submit" className="btn btn-primary" disabled={loading}>
                Documentar Equipaje
              </button>
            </div>
          </form>
        </div>

        {/* Endpoint 8: Actualizar Estado y Validar Talón */}
        <div className="card">
          <h2>
            Cambio de Estado y Validación de Entrega
            <span className="endpoint-tag">8. PATCH /api/equipaje/:id/estado</span>
          </h2>
          <div className="hint-box">
            <strong>Trigger <code>trg_after_update_equipaje</code>:</strong> exige <code>validado_por_talon = TRUE</code> y <code>fecha_entrega</code> al marcar <code>ENTREGADO</code>, y audita cada transición en <code>historial_equipaje</code>.
            <br />
            <em>Tip de prueba:</em> Intenta marcar <code>ENTREGADO</code> sin marcar la casilla o sin fecha para ver el bloqueo de PostgreSQL.
          </div>

          <form onSubmit={handleActualizarEstado}>
            <div className="form-grid">
              <div className="form-field full">
                <label>Equipaje</label>
                <select value={selectedEqId} onChange={(e) => setSelectedEqId(e.target.value)}>
                  {equipajes.map((eq) => (
                    <option key={eq.id_equipaje} value={eq.id_equipaje}>
                      #{eq.id_equipaje} — {eq.codigo_talon} | {eq.descripcion} [{eq.estado}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label>Nuevo Estado</label>
                <select value={nuevoEstado} onChange={(e) => setNuevoEstado(e.target.value)}>
                  <option value="EN_TRANSITO">EN_TRANSITO</option>
                  <option value="DESCARGADO">DESCARGADO</option>
                  <option value="ENTREGADO">ENTREGADO</option>
                  <option value="DEVOLUCION_PENDIENTE">DEVOLUCION_PENDIENTE</option>
                </select>
              </div>

              <div className="checkbox-row">
                <input
                  id="chkTalon"
                  type="checkbox"
                  checked={validadoPorTalon}
                  onChange={(e) => setValidadoPorTalon(e.target.checked)}
                />
                <label htmlFor="chkTalon" style={{ margin: 0, color: '#14213d' }}>
                  Talón Validado (`validado_por_talon`)
                </label>
              </div>

              <div className="form-field">
                <label>Fecha/Hora de Entrega</label>
                <input
                  type="datetime-local"
                  value={fechaEntrega}
                  onChange={(e) => setFechaEntrega(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label>Observación de Auditoría</label>
                <input value={observacion} onChange={(e) => setObservacion(e.target.value)} />
              </div>
            </div>

            <div className="actions-row">
              <button type="submit" className="btn btn-primary" disabled={loading || !selectedEqId}>
                Actualizar Estado
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setValidadoPorTalon(true);
                  setFechaEntrega(nowLocalInput());
                }}
              >
                Completar Talón + Fecha Actual
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Tabla de Equipaje + Auditoría Histórica */}
      <div className="grid-2">
        <div className="card">
          <h3>Piezas de Equipaje Registradas</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID / Talón</th>
                  <th>Pasajero / Corrida</th>
                  <th>Descripción / Peso</th>
                  <th>Estado</th>
                  <th>Talón OK</th>
                </tr>
              </thead>
              <tbody>
                {equipajes.map((eq) => (
                  <tr
                    key={eq.id_equipaje}
                    onClick={() => setSelectedEqId(String(eq.id_equipaje))}
                    style={{
                      cursor: 'pointer',
                      background: String(eq.id_equipaje) === String(selectedEqId) ? '#eff6ff' : 'transparent'
                    }}
                  >
                    <td>
                      <strong>#{eq.id_equipaje}</strong>
                      <div style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{eq.codigo_talon}</div>
                    </td>
                    <td>
                      <div>{eq.nombre_pasajero}</div>
                      <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Corrida #{eq.id_corrida}</div>
                    </td>
                    <td>{eq.descripcion} ({eq.peso_kg} kg)</td>
                    <td>
                      <span
                        className={`badge ${
                          eq.estado === 'ENTREGADO'
                            ? 'badge-ok'
                            : eq.estado === 'DEVOLUCION_PENDIENTE'
                            ? 'badge-danger'
                            : 'badge-warn'
                        }`}
                      >
                        {eq.estado}
                      </span>
                    </td>
                    <td>{eq.validado_por_talon ? 'Sí' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3>Auditoría Automática (`historial_equipaje`) — Equipaje #{selectedEqId}</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Estado Anterior</th>
                  <th>Estado Nuevo</th>
                  <th>Fecha Cambio</th>
                  <th>Observación</th>
                </tr>
              </thead>
              <tbody>
                {historialEquipaje.length === 0 ? (
                  <tr><td colSpan="4" style={{ color: '#64748b' }}>Sin eventos registrados.</td></tr>
                ) : (
                  historialEquipaje.map((h) => (
                    <tr key={h.id_historial}>
                      <td>{h.estado_anterior || <em>(INICIAL)</em>}</td>
                      <td><span className="badge badge-info">{h.estado_nuevo}</span></td>
                      <td>{new Date(h.fecha_cambio).toLocaleString()}</td>
                      <td>{h.observacion}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
