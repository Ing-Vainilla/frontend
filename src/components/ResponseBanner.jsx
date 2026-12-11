import React, { useState } from 'react';

export default function ResponseBanner({ lastResponse, history }) {
  const [showJson, setShowJson] = useState(false);

  if (!lastResponse) {
    return (
      <div className="hint-box">
        <strong>Consola Transaccional PostgreSQL:</strong> Ejecuta cualquiera de los 8 endpoints para ver aquí la respuesta exitosa o el bloqueo emitido por los triggers PL/pgSQL (`SQLSTATE P0001`).
      </div>
    );
  }

  const isOk = Boolean(lastResponse.ok);
  const err = lastResponse.error || {};

  return (
    <div className={`response-banner ${isOk ? 'ok' : 'error'}`}>
      <div className="response-banner-head">
        <div>
          <strong>
            {isOk ? 'OPERACIÓN EXITOSA' : 'OPERACIÓN BLOQUEADA'} — {lastResponse.method} {lastResponse.path}
          </strong>{' '}
          <span className={`badge ${isOk ? 'badge-ok' : 'badge-danger'}`}>
            HTTP {lastResponse.httpStatus}
          </span>{' '}
          {!isOk && err.sqlstate && (
            <span className="badge badge-warn">SQLSTATE {err.sqlstate}</span>
          )}{' '}
          {!isOk && err.source && (
            <span className="badge badge-info">{err.source}</span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <span style={{ fontSize: '0.78rem', opacity: 0.85 }}>{lastResponse.timestamp}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowJson((v) => !v)}
          >
            {showJson ? 'Ocultar JSON' : 'Ver Payload JSON'}
          </button>
        </div>
      </div>

      <div style={{ fontSize: '0.94rem', fontWeight: 600 }}>
        {isOk ? lastResponse.message : err.message}
      </div>

      {!isOk && err.constraint && (
        <div style={{ fontSize: '0.82rem', marginTop: 4 }}>
          Restricción: <code>{err.constraint}</code>
        </div>
      )}

      {showJson && (
        <pre>{JSON.stringify(lastResponse, null, 2)}</pre>
      )}

      {history.length > 1 && (
        <div style={{ marginTop: 8, fontSize: '0.78rem', opacity: 0.85 }}>
          Últimas llamadas:{' '}
          {history.slice(0, 5).map((item, idx) => (
            <span key={idx} style={{ marginRight: 10 }}>
              [{item.ok ? 'OK' : `ERR ${item.httpStatus}`}] {item.method} {item.path}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
