import React, { useState } from 'react';
import { apiRequest } from '../api/client';

function defaultTomorrowTime() {
  const d = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  d.setHours(10, 0, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function CorridasTab({ catalogos, corridas, onApiResult, onRefresh }) {
  const [idRuta, setIdRuta] = useState('1');
  const [idAutobus, setIdAutobus] = useState('5');
  const [tipoServicio, setTipoServicio] = useState('EJECUTIVO');
  const [fechaSalida, setFechaSalida] = useState(defaultTomorrowTime);
  const [loading, setLoading] = useState(false);

  const handleCrearCorrida = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await apiRequest('/api/corridas', {
        method: 'POST',
        body: JSON.stringify({
          id_ruta: Number(idRuta),
          id_autobus: Number(idAutobus),
          tipo_servicio: tipoServicio,
          fecha_hora_salida_prog: new Date(fechaSalida).toISOString()
        })
      });
      onApiResult(result);
      if (result.ok) await onRefresh();
    } finally {
      setLoading(false);
    }
  };

  const handleCancelarCorrida = async (idCorrida) => {
    setLoading(true);
    try {
      const result = await apiRequest(`/api/corridas/${idCorrida}/cancelar`, {
        method: 'PATCH'
      });
      onApiResult(result);
      if (result.ok) await onRefresh();
    } finally {
      setLoading(false);
    }
  };

  const handleBusChange = (newBusId) => {
    setIdAutobus(newBusId);
    const bus = catalogos.autobuses.find((b) => String(b.id_autobus) === String(newBusId));
    if (bus) setTipoServicio(bus.tipo_servicio);
  };

  return (
    <div className="grid-2">
      <div className="card">
        <h2>
          Programar Nueva Corrida
          <span className="endpoint-tag">1. POST /api/corridas</span>
        </h2>
        <div className="hint-box">
          Crea la corrida, genera automáticamente sus escalas en <code>corrida_escala</code> y asigna el autobús validando que no esté en <code>MANTENIMIENTO</code> ni traslapado.
        </div>
        <form onSubmit={handleCrearCorrida}>
          <div className="form-grid">
            <div className="form-field full">
              <label>Ruta</label>
              <select value={idRuta} onChange={(e) => setIdRuta(e.target.value)} required>
                {catalogos.rutas.map((r) => (
                  <option key={r.id_ruta} value={r.id_ruta}>
                    #{r.id_ruta} — {r.nombre_ruta} ({r.tiempo_estimado_min} min)
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Autobús (Flotilla)</label>
              <select value={idAutobus} onChange={(e) => handleBusChange(e.target.value)} required>
                {catalogos.autobuses.map((b) => (
                  <option key={b.id_autobus} value={b.id_autobus}>
                    {b.numero_economico} ({b.tipo_servicio}) — {b.estado_operativo}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Tipo de Servicio</label>
              <select value={tipoServicio} onChange={(e) => setTipoServicio(e.target.value)} required>
                <option value="ECONOMICO">ECONOMICO</option>
                <option value="PRIMERA_CLASE">PRIMERA_CLASE</option>
                <option value="EJECUTIVO">EJECUTIVO</option>
              </select>
            </div>

            <div className="form-field full">
              <label>Fecha y Hora de Salida Programada</label>
              <input
                type="datetime-local"
                value={fechaSalida}
                onChange={(e) => setFechaSalida(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="actions-row">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Procesando...' : 'Programar Corrida'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2>
          Corridas Programadas y Cancelación en Cascada
          <span className="endpoint-tag">2. PATCH /api/corridas/:id/cancelar</span>
        </h2>
        <div className="hint-box">
          Cancelar una corrida dispara <code>trg_after_cancelar_corrida</code>: cancela boletos activos, libera conductores y unidad (con <code>fecha_liberacion</code>), libera andenes y marca el equipaje como <code>DEVOLUCION_PENDIENTE</code>.
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Ruta / Servicio</th>
                <th>Salida / Llegada</th>
                <th>Unidad / Recursos</th>
                <th>Estado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {corridas.map((c) => (
                <tr key={c.id_corrida}>
                  <td><strong>#{c.id_corrida}</strong></td>
                  <td>
                    <div>{c.nombre_ruta}</div>
                    <span className="badge badge-info">{c.tipo_servicio}</span>
                  </td>
                  <td>
                    <div>{new Date(c.fecha_hora_salida_prog).toLocaleString()}</div>
                    <div style={{ color: '#64748b', fontSize: '0.78rem' }}>
                      → {new Date(c.fecha_hora_llegada_prog).toLocaleString()}
                    </div>
                  </td>
                  <td>
                    <div>Bus: <strong>{c.numero_economico || 'LIBERADO'}</strong></div>
                    <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                      Cond: {c.conductores_activos?.length || 0} | Boletos: {c.boletos_activos} | Andenes: {c.andenes_reservados}
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${c.estado === 'CANCELADA' ? 'badge-danger' : 'badge-ok'}`}>
                      {c.estado}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={loading || c.estado === 'CANCELADA' || c.estado === 'FINALIZADA'}
                      onClick={() => handleCancelarCorrida(c.id_corrida)}
                    >
                      Cancelar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
