import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

function toLocalInput(isoStr) {
  const d = new Date(isoStr);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function RecursosTab({ catalogos, corridas, onApiResult, onRefresh }) {
  const [idCorridaCond, setIdCorridaCond] = useState('2');
  const [idConductor, setIdConductor] = useState('1');
  const [rol, setRol] = useState('TITULAR');

  const [idCorridaAnden, setIdCorridaAnden] = useState('2');
  const [idAnden, setIdAnden] = useState('1');
  const [horaInicio, setHoraInicio] = useState('');
  const [horaFin, setHoraFin] = useState('');
  const [detalleAndenCorrida, setDetalleAndenCorrida] = useState([]);
  const [loading, setLoading] = useState(false);

  // Inicializar ventana horaria del andén acorde a Corrida 1 (para probar cupo fácilmente) o corrida seleccionada
  useEffect(() => {
    const corrida1 = corridas.find((c) => c.id_corrida === 1) || corridas[0];
    if (corrida1 && !horaInicio) {
      const sal = new Date(corrida1.fecha_hora_salida_prog);
      const ini = new Date(sal.getTime() - 25 * 60000);
      const fin = new Date(sal.getTime() + 10 * 60000);
      setHoraInicio(toLocalInput(ini.toISOString()));
      setHoraFin(toLocalInput(fin.toISOString()));
    }
  }, [corridas, horaInicio]);

  const cargarDetalleCorrida = async (cid) => {
    const res = await apiRequest(`/api/corridas/${cid}`);
    if (res.ok) {
      setDetalleAndenCorrida(res.data.andenes || []);
    }
  };

  useEffect(() => {
    if (idCorridaAnden) {
      cargarDetalleCorrida(idCorridaAnden);
    }
  }, [idCorridaAnden]);

  const handleAsignarConductor = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await apiRequest(`/api/corridas/${idCorridaCond}/asignar-conductor`, {
        method: 'POST',
        body: JSON.stringify({
          id_conductor: Number(idConductor),
          rol
        })
      });
      onApiResult(result);
      if (result.ok) await onRefresh();
    } finally {
      setLoading(false);
    }
  };

  const handleAsignarAnden = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await apiRequest(`/api/corridas/${idCorridaAnden}/asignar-anden`, {
        method: 'POST',
        body: JSON.stringify({
          id_anden: Number(idAnden),
          hora_inicio_prog: new Date(horaInicio).toISOString(),
          hora_fin_prog: new Date(horaFin).toISOString()
        })
      });
      onApiResult(result);
      if (result.ok) {
        await onRefresh();
        await cargarDetalleCorrida(idCorridaAnden);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid-2">
      {/* Endpoint 3: Asignar Conductor */}
      <div className="card">
        <h2>
          Asignación de Conductores
          <span className="endpoint-tag">3. POST /api/corridas/:id/asignar-conductor</span>
        </h2>
        <div className="hint-box">
          <strong>Trigger <code>trg_before_asignar_conductor</code>:</strong> valida licencia vigente, bloqueo de horarios traslapados y mínimo 8 horas de descanso (además de compatibilidad de licencia en el backend).
          <br />
          <em>Tip de prueba:</em> En el seed, <strong>Carlos Pech (ID 1)</strong> opera Corrida #1 (08:00–13:30); asignarlo a Corrida #2 (15:00–20:30) dispara el bloqueo de &lt; 8 h de descanso. <strong>Miguel Noh (ID 4)</strong> tiene licencia vencida.
        </div>

        <form onSubmit={handleAsignarConductor}>
          <div className="form-grid">
            <div className="form-field full">
              <label>Corrida</label>
              <select value={idCorridaCond} onChange={(e) => setIdCorridaCond(e.target.value)}>
                {corridas.map((c) => (
                  <option key={c.id_corrida} value={c.id_corrida}>
                    #{c.id_corrida} — {c.nombre_ruta} ({c.tipo_servicio}) [{c.estado}]
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field full">
              <label>Conductor</label>
              <select value={idConductor} onChange={(e) => setIdConductor(e.target.value)}>
                {catalogos.conductores.map((cond) => (
                  <option key={cond.id_conductor} value={cond.id_conductor}>
                    #{cond.id_conductor} {cond.nombre_completo} | {cond.tipo_licencia} | Vence: {String(cond.fecha_vencimiento_licencia).slice(0, 10)} | {cond.activo ? 'ACTIVO' : 'INACTIVO'}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Rol Operativo</label>
              <select value={rol} onChange={(e) => setRol(e.target.value)}>
                <option value="TITULAR">TITULAR</option>
                <option value="RELEVO">RELEVO</option>
              </select>
            </div>
          </div>

          <div className="actions-row">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              Asignar Conductor
            </button>
          </div>
        </form>

        <h3 style={{ marginTop: 18 }}>Asignaciones Activas por Corrida</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Corrida</th>
                <th>Conductores Activos</th>
              </tr>
            </thead>
            <tbody>
              {corridas.map((c) => (
                <tr key={c.id_corrida}>
                  <td><strong>#{c.id_corrida}</strong> ({c.estado})</td>
                  <td>
                    {c.conductores_activos?.length ? (
                      c.conductores_activos.map((ca) => (
                        <div key={ca.id_asignacion_conductor}>
                          <span className="badge badge-info">{ca.rol}</span> {ca.nombre_completo}
                        </div>
                      ))
                    ) : (
                      <span style={{ color: '#64748b' }}>Sin conductor asignado</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Endpoint 4: Asignar Andén */}
      <div className="card">
        <h2>
          Control y Reserva de Andenes
          <span className="endpoint-tag">4. POST /api/corridas/:id/asignar-anden</span>
        </h2>
        <div className="hint-box">
          <strong>Trigger <code>trg_before_asignar_anden</code>:</strong> bloquea la reserva si se alcanza el <code>cupo_maximo</code> simultáneo del andén en la ventana horaria.
          <br />
          <em>Tip de prueba:</em> Andén <strong>A-01 Mérida (ID 1, cupo 1)</strong> ya está reservado para Corrida #1 en la ventana de salida (07:30–08:15). Reservar A-01 en esa misma ventana para Corrida #2 disparará el bloqueo.
        </div>

        <form onSubmit={handleAsignarAnden}>
          <div className="form-grid">
            <div className="form-field">
              <label>Corrida</label>
              <select value={idCorridaAnden} onChange={(e) => setIdCorridaAnden(e.target.value)}>
                {corridas.map((c) => (
                  <option key={c.id_corrida} value={c.id_corrida}>
                    #{c.id_corrida} — {c.nombre_ruta} [{c.estado}]
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Andén (Terminal / Cupo)</label>
              <select value={idAnden} onChange={(e) => setIdAnden(e.target.value)}>
                {catalogos.andenes.map((a) => (
                  <option key={a.id_anden} value={a.id_anden}>
                    {a.codigo_terminal} — {a.numero_anden} ({a.tipo_operacion}) | Cupo máx: {a.cupo_maximo}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Hora Inicio Programada</label>
              <input
                type="datetime-local"
                value={horaInicio}
                onChange={(e) => setHoraInicio(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label>Hora Fin Programada</label>
              <input
                type="datetime-local"
                value={horaFin}
                onChange={(e) => setHoraFin(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="actions-row">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              Reservar Andén
            </button>
          </div>
        </form>

        <h3 style={{ marginTop: 18 }}>Andenes de Corrida #{idCorridaAnden}</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Andén</th>
                <th>Ventana Programada</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {detalleAndenCorrida.length === 0 ? (
                <tr><td colSpan="3" style={{ color: '#64748b' }}>Sin reservas de andén en esta corrida.</td></tr>
              ) : (
                detalleAndenCorrida.map((aa) => (
                  <tr key={aa.id_asignacion_anden}>
                    <td>{aa.codigo_terminal} {aa.numero_anden} (Cupo: {aa.cupo_maximo})</td>
                    <td>
                      {new Date(aa.hora_inicio_prog).toLocaleString()} → {new Date(aa.hora_fin_prog).toLocaleTimeString()}
                    </td>
                    <td>
                      <span className={`badge ${aa.estado_ocupacion === 'CANCELADA' ? 'badge-danger' : 'badge-ok'}`}>
                        {aa.estado_ocupacion}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
