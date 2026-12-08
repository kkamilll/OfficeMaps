import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { ASSET_DEFINITIONS, DEMO_OFFICE_TEMPLATE, DEVICE_STATUSES } from '../data/assets';
import type {
  AuthUser,
  BuildingWithFloors,
  FloorPreviewItem,
  FloorSummary,
  GlobalSearchResult,
  OverviewResponse
} from '../types/map';

interface BuildingsDashboardProps {
  user: AuthUser;
  isLightTheme: boolean;
  onToggleTheme: () => void;
  onLogout: () => void;
  onOpenFloor: (roomId: string, focusElementId?: string) => void;
  onOpenUsers: () => void;
  onOpenHelp: () => void;
}

const ROLE_NAMES: Record<string, string> = { admin: 'Admin', editor: 'Edytor', viewer: 'Podgląd' };

const FloorMiniPreview: React.FC<{ items: FloorPreviewItem[] }> = ({ items }) => {
  if (!items || items.length === 0) {
    return (
      <div className="floor-thumb-empty">
        <span>Pusty rzut</span>
      </div>
    );
  }

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  items.forEach((it) => {
    minX = Math.min(minX, it.x);
    minY = Math.min(minY, it.y);
    maxX = Math.max(maxX, it.x + it.w);
    maxY = Math.max(maxY, it.y + it.h);
  });

  const pad = 40;
  const vx = minX - pad;
  const vy = minY - pad;
  const vw = Math.max(200, maxX - minX + pad * 2);
  const vh = Math.max(140, maxY - minY + pad * 2);

  return (
    <svg className="floor-thumb-svg" viewBox={`${vx} ${vy} ${vw} ${vh}`} preserveAspectRatio="xMidYMid meet">
      {items.map((it, idx) => {
        if (it.t === 'zone') {
          return (
            <rect
              key={idx}
              x={it.x}
              y={it.y}
              width={it.w}
              height={it.h}
              rx={10}
              fill="rgba(16, 185, 129, 0.09)"
              stroke={it.c || '#10b981'}
              strokeWidth={4}
              strokeDasharray="10 6"
            />
          );
        }
        if (it.t === 'wall' || it.t === 'wall_straight' || it.t === 'window_elem' || it.t === 'door' || it.t === 'glass_wall' || it.t === 'door_double') {
          return (
            <rect
              key={idx}
              x={it.x}
              y={it.y}
              width={Math.max(8, it.w)}
              height={Math.max(8, it.h)}
              fill={it.t === 'window_elem' || it.t === 'glass_wall' ? '#14b8a6' : '#64748b'}
            />
          );
        }
        const isIT = !!ASSET_DEFINITIONS[it.t]?.isITAsset;
        if (isIT) {
          const color = (it.s && DEVICE_STATUSES[it.s as keyof typeof DEVICE_STATUSES]?.color) || '#10b981';
          return (
            <rect
              key={idx}
              x={it.x}
              y={it.y}
              width={Math.max(18, it.w)}
              height={Math.max(18, it.h)}
              rx={6}
              fill={color}
            />
          );
        }
        return (
          <rect
            key={idx}
            x={it.x}
            y={it.y}
            width={it.w}
            height={it.h}
            rx={4}
            fill="rgba(148, 163, 184, 0.35)"
          />
        );
      })}
    </svg>
  );
};

export const BuildingsDashboard: React.FC<BuildingsDashboardProps> = ({
  user,
  isLightTheme,
  onToggleTheme,
  onLogout,
  onOpenFloor,
  onOpenUsers,
  onOpenHelp
}) => {
  const canEdit = user.role !== 'viewer';
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Global search
  const [searchQ, setSearchQ] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchResults, setSearchResults] = useState<GlobalSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  // Modal: Building
  const [buildingModal, setBuildingModal] = useState<{
    mode: 'create' | 'edit';
    id?: string;
    name: string;
    address: string;
    description: string;
  } | null>(null);

  // Modal: Floor
  const [floorModal, setFloorModal] = useState<{
    mode: 'create' | 'edit';
    id?: string;
    buildingId: string;
    name: string;
    floorNumber: number;
    description: string;
    template: 'empty' | 'demo' | 'clone';
    cloneFromRoomId: string;
  } | null>(null);

  const loadOverview = async () => {
    try {
      setError(null);
      const data = await api.getOverview();
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się pobrać listy budynków.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  useEffect(() => {
    const q = searchQ.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.searchGlobal(q);
        setSearchResults(res);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchQ]);

  const allFloors = useMemo(() => {
    if (!overview) return [];
    return overview.buildings.flatMap((b) =>
      b.floors.map((f) => ({ ...f, buildingName: b.name }))
    );
  }, [overview]);

  const handleSaveBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buildingModal) return;
    try {
      if (buildingModal.mode === 'create') {
        await api.createBuilding({
          name: buildingModal.name,
          address: buildingModal.address,
          description: buildingModal.description
        });
      } else if (buildingModal.id) {
        await api.updateBuilding(buildingModal.id, {
          name: buildingModal.name,
          address: buildingModal.address,
          description: buildingModal.description
        });
      }
      setBuildingModal(null);
      await loadOverview();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Błąd zapisu budynku.');
    }
  };

  const handleDeleteBuilding = async (b: BuildingWithFloors) => {
    if (!confirm(`Usunąć budynek "${b.name}" wraz ze wszystkimi jego piętrami (${b.floors.length})?`)) return;
    try {
      await api.deleteBuilding(b.id);
      await loadOverview();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Nie można usunąć budynku.');
    }
  };

  const handleSaveFloor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!floorModal) return;
    try {
      if (floorModal.mode === 'create') {
        const created = await api.createFloor({
          buildingId: floorModal.buildingId,
          name: floorModal.name,
          floorNumber: floorModal.floorNumber,
          description: floorModal.description,
          template: floorModal.template,
          cloneFromRoomId: floorModal.template === 'clone' ? floorModal.cloneFromRoomId : undefined
        });
        if (floorModal.template === 'demo') {
          await api.saveRoomState(created.id, {
            elements: DEMO_OFFICE_TEMPLATE.elements,
            cables: DEMO_OFFICE_TEMPLATE.cables
          });
        }
        setFloorModal(null);
        onOpenFloor(created.id);
      } else if (floorModal.id) {
        await api.updateFloor(floorModal.id, {
          buildingId: floorModal.buildingId,
          name: floorModal.name,
          floorNumber: floorModal.floorNumber,
          description: floorModal.description
        });
        setFloorModal(null);
        await loadOverview();
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Błąd zapisu piętra.');
    }
  };

  const handleDuplicateFloor = async (floor: FloorSummary) => {
    try {
      await api.createFloor({
        buildingId: floor.buildingId,
        name: `${floor.name} (Kopia)`,
        floorNumber: floor.floorNumber + 1,
        description: floor.description,
        template: 'clone',
        cloneFromRoomId: floor.id
      });
      await loadOverview();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Błąd duplikowania piętra.');
    }
  };

  const handleDeleteFloor = async (floor: FloorSummary) => {
    if (!confirm(`Czy na pewno usunąć piętro "${floor.name}" i cały jego plan?`)) return;
    try {
      await api.deleteRoom(floor.id);
      await loadOverview();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Błąd usuwania piętra.');
    }
  };

  const formatFloorBadge = (n: number) => {
    if (n === 0) return 'Parter';
    if (n < 0) return `Poziom ${n}`;
    return `Piętro ${n}`;
  };

  return (
    <div className="dashboard-page">
      {/* NAGŁÓWEK DASHBOARDU */}
      <header className="app-header dashboard-header">
        <div className="header-left">
          <div className="logo-brand">
            <span className="logo-mark">◫</span>
            <span>Office IT Maps</span>
          </div>
          <span className="badge-tag">Budynki</span>
        </div>

        <div className="header-center">
          <div className="search-container">
            <div className="search-input-wrapper">
              <span className="search-icon">⌕</span>
              <input
                type="text"
                className="header-search-input"
                value={searchQ}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setSearchFocused(false);
                  else if (e.key === 'Enter' && searchResults[0]) {
                    onOpenFloor(searchResults[0].roomId, searchResults[0].elementId);
                  }
                }}
                onChange={(e) => { setSearchQ(e.target.value); setSearchFocused(true); }}
                placeholder="Szukaj: pracownik, IP, S/N"
              />
              {searchQ && (
                <button type="button" className="search-clear-btn" onClick={() => setSearchQ('')}>
                  &times;
                </button>
              )}
            </div>
            {searchFocused && searchQ.trim().length >= 2 && (
              <div className="search-dropdown">
                {searching ? (
                  <div className="search-empty">Przeszukiwanie budynków...</div>
                ) : searchResults.length === 0 ? (
                  <div className="search-empty">Brak dopasowań we wszystkich budynkach</div>
                ) : (
                  searchResults.map((res) => (
                    <div
                      key={`${res.roomId}-${res.elementId}`}
                      className="search-result-item"
                      onMouseDown={() => onOpenFloor(res.roomId, res.elementId)}
                    >
                      <div className="result-info">
                        <div className="result-title">
                          {res.employee || res.model || res.type}
                          {res.serialNumber && <span className="result-badge">{res.serialNumber}</span>}
                        </div>
                        <div className="result-subtitle">
                          {res.buildingName} &rsaquo; {res.roomName}
                          {res.ipAddress ? ` • IP: ${res.ipAddress}` : ''}
                        </div>
                      </div>
                      <span className="badge-tag">Otwórz →</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        <div className="header-right">
          {canEdit && (
            <button
              className="btn btn-primary"
              onClick={() =>
                setBuildingModal({ mode: 'create', name: '', address: '', description: '' })
              }
            >
              + Budynek
            </button>
          )}
          <button className="btn btn-secondary" onClick={onOpenUsers} title="Konta użytkowników">
            Konta
          </button>
          <button className="btn btn-secondary" onClick={onOpenHelp} title="Legenda i skróty">
            ?
          </button>
          <button className="btn btn-secondary" onClick={onToggleTheme} title="Motyw">
            {isLightTheme ? 'Ciemny' : 'Jasny'}
          </button>
          <button className="btn btn-secondary" onClick={onLogout} title={`Wyloguj (${ROLE_NAMES[user.role] || user.role})`}>
            Wyloguj ({user.username})
          </button>
        </div>
      </header>

      {/* ZAWARTOŚĆ DASHBOARDU */}
      <div className="dashboard-content">
        {/* KPI SUMMARY */}
        {overview && (
          <section className="dashboard-kpi-grid">
            <div className="kpi-card">
              <div>
                <div className="kpi-value">{overview.summary.buildings}</div>
                <div className="kpi-label">Budynki</div>
              </div>
            </div>
            <div className="kpi-card">
              <div>
                <div className="kpi-value">{overview.summary.floors}</div>
                <div className="kpi-label">Piętra</div>
              </div>
            </div>
            <div className="kpi-card">
              <div>
                <div className="kpi-value">{overview.summary.itAssets}</div>
                <div className="kpi-label">
                  Urządzenia IT{overview.summary.repair > 0 ? ` · ${overview.summary.repair} w serwisie` : ''}
                </div>
              </div>
            </div>
            <div className="kpi-card">
              <div>
                <div className="kpi-value">{overview.summary.cables}</div>
                <div className="kpi-label">Kable</div>
              </div>
            </div>
          </section>
        )}

        {loading && <div className="dashboard-state">Ładowanie...</div>}
        {error && <div className="auth-error">{error}</div>}

        {/* LISTA BUDYNKÓW */}
        {overview &&
          overview.buildings.map((building) => (
            <section key={building.id} className="building-section">
              <div className="building-header">
                <div className="building-title-group">
                  <h2>{building.name}</h2>
                  {(building.address || building.description) && (
                    <p className="building-meta">
                      {building.address}
                      {building.address && building.description ? ' • ' : ''}
                      {building.description}
                    </p>
                  )}
                </div>

                {canEdit && (
                <div className="building-actions">
                  <button
                    className="btn btn-primary"
                    onClick={() =>
                      setFloorModal({
                        mode: 'create',
                        buildingId: building.id,
                        name: `Piętro ${building.floors.length + 1}`,
                        floorNumber: building.floors.length + 1,
                        description: '',
                        template: 'empty',
                        cloneFromRoomId: allFloors[0]?.id || ''
                      })
                    }
                  >
                    + Piętro
                  </button>
                  <button
                    className="btn btn-secondary"
                    onClick={() =>
                      setBuildingModal({
                        mode: 'edit',
                        id: building.id,
                        name: building.name,
                        address: building.address,
                        description: building.description
                      })
                    }
                    title="Edytuj budynek"
                  >
                    Edytuj
                  </button>
                  {overview.buildings.length > 1 && (
                    <button
                      className="btn btn-danger"
                      onClick={() => handleDeleteBuilding(building)}
                      title="Usuń budynek"
                    >
                      Usuń
                    </button>
                  )}
                </div>
                )}
              </div>

              {building.floors.length === 0 ? (
                <div className="floors-empty">Brak pięter.</div>
              ) : (
                <div className="floors-grid">
                  {building.floors.map((floor) => (
                    <article key={floor.id} className="floor-card">
                      <div
                        className="floor-card-thumb"
                        onClick={() => onOpenFloor(floor.id)}
                        title="Otwórz"
                      >
                        <FloorMiniPreview items={floor.preview} />
                        <span className="floor-level-pill">{formatFloorBadge(floor.floorNumber)}</span>
                      </div>

                      <div className="floor-card-body">
                        <div className="floor-card-title-row">
                          <h3 onClick={() => onOpenFloor(floor.id)}>{floor.name}</h3>
                        </div>
                        {floor.description && <p className="floor-card-desc">{floor.description}</p>}

                        <div className="floor-card-stats">
                          <span>{floor.stats.itAssets} IT</span>
                          <span>{floor.stats.cables} kabli</span>
                          {floor.stats.repair > 0 && (
                            <span style={{ color: 'var(--accent-amber)' }}>{floor.stats.repair} w serwisie</span>
                          )}
                        </div>

                        <div className="floor-card-footer">
                          <button className="btn btn-primary floor-open-btn" onClick={() => onOpenFloor(floor.id)}>
                            Otwórz
                          </button>
                          {canEdit && (
                          <div className="floor-card-mini-actions">
                            <button className="btn-icon" title="Duplikuj piętro" onClick={() => handleDuplicateFloor(floor)}>
                              ⧉
                            </button>
                            <button
                              className="btn-icon"
                              title="Edytuj piętro"
                              onClick={() =>
                                setFloorModal({
                                  mode: 'edit',
                                  id: floor.id,
                                  buildingId: floor.buildingId,
                                  name: floor.name,
                                  floorNumber: floor.floorNumber,
                                  description: floor.description,
                                  template: 'empty',
                                  cloneFromRoomId: ''
                                })
                              }
                            >
                              ✎
                            </button>
                            <button className="btn-icon" title="Usuń piętro" onClick={() => handleDeleteFloor(floor)}>
                              &times;
                            </button>
                          </div>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ))}
      </div>

      {/* MODAL BUDYNKU */}
      {buildingModal && (
        <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setBuildingModal(null); }}>
          <div className="modal-window modal-small">
            <div className="modal-header">
              <div className="modal-title">
                {buildingModal.mode === 'create' ? 'Nowy budynek' : 'Edycja budynku'}
              </div>
              <button className="btn-icon" style={{ border: 'none' }} onClick={() => setBuildingModal(null)}>
                &times;
              </button>
            </div>
            <form className="modal-form-body" onSubmit={handleSaveBuilding}>
              <div className="form-group">
                <label>Nazwa budynku</label>
                <input
                  type="text"
                  className="form-input"
                  value={buildingModal.name}
                  onChange={(e) => setBuildingModal({ ...buildingModal, name: e.target.value })}
                  placeholder="np. Siedziba Główna / Biurowiec A"
                  required
                />
              </div>
              <div className="form-group">
                <label>Adres (opcjonalnie)</label>
                <input
                  type="text"
                  className="form-input"
                  value={buildingModal.address}
                  onChange={(e) => setBuildingModal({ ...buildingModal, address: e.target.value })}
                  placeholder="np. ul. Przykładowa 12, Warszawa"
                />
              </div>
              <div className="form-group">
                <label>Opis (opcjonalnie)</label>
                <input
                  type="text"
                  className="form-input"
                  value={buildingModal.description}
                  onChange={(e) => setBuildingModal({ ...buildingModal, description: e.target.value })}
                  placeholder="np. Dział IT, serwerownia, sprzedaż"
                />
              </div>
              <div className="modal-form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setBuildingModal(null)}>Anuluj</button>
                <button type="submit" className="btn btn-primary">Zapisz budynek</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PIĘTRA */}
      {floorModal && overview && (
        <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setFloorModal(null); }}>
          <div className="modal-window modal-small">
            <div className="modal-header">
              <div className="modal-title">
                {floorModal.mode === 'create' ? 'Nowe piętro' : 'Edycja piętra'}
              </div>
              <button className="btn-icon" style={{ border: 'none' }} onClick={() => setFloorModal(null)}>
                &times;
              </button>
            </div>
            <form className="modal-form-body" onSubmit={handleSaveFloor}>
              <div className="form-row">
                <div className="form-group col-6">
                  <label>Budynek</label>
                  <select
                    className="form-select"
                    value={floorModal.buildingId}
                    onChange={(e) => setFloorModal({ ...floorModal, buildingId: e.target.value })}
                  >
                    {overview.buildings.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group col-6">
                  <label>Numer piętra</label>
                  <input
                    type="number"
                    className="form-input"
                    value={floorModal.floorNumber}
                    onChange={(e) => setFloorModal({ ...floorModal, floorNumber: parseInt(e.target.value, 10) || 0 })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Nazwa piętra / pomieszczenia</label>
                <input
                  type="text"
                  className="form-input"
                  value={floorModal.name}
                  onChange={(e) => setFloorModal({ ...floorModal, name: e.target.value })}
                  placeholder="np. Piętro 2 — Open Space & Księgowość"
                  required
                />
              </div>
              <div className="form-group">
                <label>Opis (opcjonalnie)</label>
                <input
                  type="text"
                  className="form-input"
                  value={floorModal.description}
                  onChange={(e) => setFloorModal({ ...floorModal, description: e.target.value })}
                  placeholder="np. 24 stanowiska, 2 sale konferencyjne"
                />
              </div>

              {floorModal.mode === 'create' && (
                <>
                  <div className="form-group">
                    <label>Szablon startowy</label>
                    <select
                      className="form-select"
                      value={floorModal.template}
                      onChange={(e) =>
                        setFloorModal({ ...floorModal, template: e.target.value as 'empty' | 'demo' | 'clone' })
                      }
                    >
                      <option value="empty">Pusty rzut (zacznij od zera)</option>
                      <option value="demo">Przykładowe biuro IT (szablon)</option>
                      {allFloors.length > 0 && <option value="clone">Skopiuj układ z istniejącego piętra</option>}
                    </select>
                  </div>

                  {floorModal.template === 'clone' && allFloors.length > 0 && (
                    <div className="form-group">
                      <label>Kopiuj z piętra</label>
                      <select
                        className="form-select"
                        value={floorModal.cloneFromRoomId}
                        onChange={(e) => setFloorModal({ ...floorModal, cloneFromRoomId: e.target.value })}
                      >
                        {allFloors.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.buildingName} — {f.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}

              <div className="modal-form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setFloorModal(null)}>Anuluj</button>
                <button type="submit" className="btn btn-primary">
                  {floorModal.mode === 'create' ? 'Utwórz i otwórz mapę' : 'Zapisz zmiany'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
