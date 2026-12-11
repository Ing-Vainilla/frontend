import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from './api/client';
import ResponseBanner from './components/ResponseBanner';
import CorridasTab from './components/CorridasTab';
import RecursosTab from './components/RecursosTab';
import BoletosTab from './components/BoletosTab';
import EquipajeTab from './components/EquipajeTab';

const TABS = [
  { id: 'corridas', label: '1. Corridas y Cancelación (Endpoints 1–2)' },
  { id: 'recursos', label: '2. Conductores y Andenes (Endpoints 3–4)' },
  { id: 'boletos', label: '3. Boletos por Tramo (Endpoints 5–6)' },
  { id: 'equipaje', label: '4. Equipaje y Auditoría (Endpoints 7–8)' }
];

export default function App() {
  const [activeTab, setActiveTab] = useState('corridas');
  const [catalogos, setCatalogos] = useState(null);
  const [corridas, setCorridas] = useState([]);
  const [boletos, setBoletos] = useState([]);
  const [equipajes, setEquipajes] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [lastResponse, setLastResponse] = useState(null);
  const [history, setHistory] = useState([]);

  const handleApiResult = useCallback((result) => {
    setLastResponse(result);
    setHistory((prev) => [result, ...prev].slice(0, 10));
  }, []);

  const loadAll = useCallback(async () => {
    const [catRes, corRes, bolRes, eqRes] = await Promise.all([
      apiRequest('/api/catalogos'),
      apiRequest('/api/corridas'),
      apiRequest('/api/boletos'),
      apiRequest('/api/equipaje')
    ]);

    if (catRes.ok) setCatalogos(catRes.data);
    if (corRes.ok) setCorridas(corRes.data);
    if (bolRes.ok) setBoletos(bolRes.data);
    if (eqRes.ok) setEquipajes(eqRes.data);
    setLoadingInit(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  return (
    <div>
      <header className="app-header">
        <div>
          <h1>Terminal de Autobuses "RutaMaya"</h1>
          <p>Sistema de Gestión Integral — PostgreSQL Triggers + 8 Endpoints Transaccionales</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={loadAll}>
          Recargar Datos
        </button>
      </header>

      <main className="container">
        <ResponseBanner lastResponse={lastResponse} history={history} />

        <nav className="tabs">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {loadingInit || !catalogos ? (
          <div className="card">Cargando catálogos desde la API...</div>
        ) : (
          <>
            {activeTab === 'corridas' && (
              <CorridasTab
                catalogos={catalogos}
                corridas={corridas}
                onApiResult={handleApiResult}
                onRefresh={loadAll}
              />
            )}
            {activeTab === 'recursos' && (
              <RecursosTab
                catalogos={catalogos}
                corridas={corridas}
                onApiResult={handleApiResult}
                onRefresh={loadAll}
              />
            )}
            {activeTab === 'boletos' && (
              <BoletosTab
                corridas={corridas}
                boletos={boletos}
                onApiResult={handleApiResult}
                onRefresh={loadAll}
              />
            )}
            {activeTab === 'equipaje' && (
              <EquipajeTab
                boletos={boletos}
                equipajes={equipajes}
                onApiResult={handleApiResult}
                onRefresh={loadAll}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
