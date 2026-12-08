import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ASSET_DEFINITIONS, CABLE_TYPES, DEMO_OFFICE_TEMPLATE, DEVICE_STATUSES } from './data/assets';
import { OfficeCanvas } from './engine/OfficeCanvas';
import { api } from './services/api';
import {
  exportInventoryToCSV,
  exportMapToJSON,
  exportMapToPDF,
  exportMapToPNG,
  importMapFromJSON
} from './services/exporters';
import { AuthScreen } from './components/AuthScreen';
import { BuildingsDashboard } from './components/BuildingsDashboard';
import { Palette } from './components/Palette';
import { Inspector } from './components/Inspector';
import { InventoryModal } from './components/InventoryModal';
import { UsersModal } from './components/UsersModal';
import { HelpInfoModal } from './components/HelpInfoModal';
import type {
  AuthSessionState,
  Cable,
  CableRoutingMode,
  CableTypeId,
  ContextMenuPayload,
  MapElement,
  MapToolId,
  Room,
  ViewState
} from './types/map';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export const App: React.FC = () => {
  // --- AUTH ---
  const [authLoading, setAuthLoading] = useState(true);
  const [session, setSession] = useState<AuthSessionState>({
    authenticated: false,
    needsSetup: false,
    user: null,
    csrfToken: null
  });

  // --- WIDOK: DASHBOARD BUDYNKÓW vs EDYTOR MAPY ---
  const [activePage, setActivePage] = useState<'dashboard' | 'editor'>('dashboard');
  const pendingFocusIdRef = useRef<string | null>(null);

  // --- ROOMS & SAVE ---
  const [rooms, setRooms] = useState<Room[]>([{ id: 'room_default', name: 'Główne Biuro IT (Floor 1)' }]);
  const [currentRoomId, setCurrentRoomId] = useState('room_default');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');

  // --- CANVAS REF & SYNCED UI STATE ---
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<OfficeCanvas | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const [tick, setTick] = useState(0); // wymusza synchronizację Reacta ze stanem Canvasa
  const [tool, setTool] = useState<MapToolId>('select');
  const [cableType, setCableType] = useState<CableTypeId>('lan');
  const [cableRouting, setCableRouting] = useState<CableRoutingMode>('orthogonal');
  const [layers, setLayers] = useState({
    grid: true,
    snap: true,
    labels: true,
    cables: true,
    dimensions: true,
    minimap: true
  });
  const [view, setView] = useState<ViewState>({ scale: 1, panX: 80, panY: 60, mouseX: 0, mouseY: 0 });
  const [hoverInfo, setHoverInfo] = useState<{
    el: MapElement | null;
    cable: Cable | null;
    x: number;
    y: number;
  } | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuPayload | null>(null);

  // --- PANELS, SEARCH, THEME, MODAL ---
  const [isCompact, setIsCompact] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 1024px)').matches : false
  );
  const [paletteCollapsed, setPaletteCollapsed] = useState(false);
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState<'none' | 'palette' | 'inspector'>('none');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [usersOpen, setUsersOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [isLightTheme, setIsLightTheme] = useState(() => {
    try {
      return localStorage.getItem('office_maps_theme') === 'light';
    } catch {
      return false;
    }
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  const forceSync = useCallback(() => setTick((t) => t + 1), []);
  const readOnly = session.user?.role === 'viewer';
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;

  // 1. Sprawdź sesję przy starcie + nasłuchuj progu responsywnego (1024px)
  useEffect(() => {
    api
      .getAuthMe()
      .then((res) => setSession(res))
      .catch(() => {})
      .finally(() => setAuthLoading(false));

    const mq = window.matchMedia('(max-width: 1024px)');
    const onChange = (ev: MediaQueryListEvent) => {
      setIsCompact(ev.matches);
      if (!ev.matches) setMobileDrawer('none');
    };
    mq.addEventListener('change', onChange);
    const closeMenus = () => {
      setMoreMenuOpen(false);
      setExportMenuOpen(false);
    };
    window.addEventListener('click', closeMenus);
    return () => {
      mq.removeEventListener('change', onChange);
      window.removeEventListener('click', closeMenus);
    };
  }, []);

  // 2. Motyw ciemny / jasny z trwałym zapisem preferencji
  useEffect(() => {
    document.body.classList.toggle('light-theme', isLightTheme);
    try {
      localStorage.setItem('office_maps_theme', isLightTheme ? 'light' : 'dark');
    } catch {
      // ignore
    }
    engineRef.current?.render();
  }, [isLightTheme]);

  // 3. Auto-zapis do SQLite (debounce 300ms + natychmiastowy flush przy wyjściu)
  const flushSaveNow = useCallback(async (roomId: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    try {
      await api.saveRoomState(roomId, {
        elements: engine.elements,
        cables: engine.cables,
        panX: engine.panX,
        panY: engine.panY,
        scale: engine.scale
      });
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  }, []);

  const scheduleAutoSave = useCallback((roomId: string) => {
    const engine = engineRef.current;
    if (!engine || readOnlyRef.current) return;
    setSaveStatus('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      flushSaveNow(roomId);
    }, 300);
  }, [flushSaveNow]);

  // 4. Ładowanie pokoju z SQLite
  const loadRoomData = useCallback(async (roomId: string, engine: OfficeCanvas) => {
    try {
      const state = await api.getRoomState(roomId);
      if (state && Array.isArray(state.elements)) {
        engine.elements = state.elements;
        engine.cables = state.cables || [];
        engine.selectedIds.clear();
        engine.selectedCableId = null;
        engine.fitToContent(false);
      } else if (roomId === 'room_default') {
        engine.elements = JSON.parse(JSON.stringify(DEMO_OFFICE_TEMPLATE.elements));
        engine.cables = JSON.parse(JSON.stringify(DEMO_OFFICE_TEMPLATE.cables));
        engine.fitToContent(false);
        scheduleAutoSave(roomId);
      } else {
        engine.elements = [];
        engine.cables = [];
        engine.fitToContent(false);
      }
      engine.render();
      forceSync();
    } catch (err) {
      console.error('Błąd ładowania pokoju:', err);
    }
  }, [forceSync, scheduleAutoSave]);

  // 5. Inicjalizacja silnika mapy po wejściu do edytora
  const currentRoomIdRef = useRef(currentRoomId);
  currentRoomIdRef.current = currentRoomId;

  useEffect(() => {
    if (!session.authenticated || activePage !== 'editor' || !canvasElRef.current || !viewportRef.current) return;

    const engine = new OfficeCanvas(canvasElRef.current, viewportRef.current);
    engine.readOnly = readOnlyRef.current;
    engineRef.current = engine;

    engine.onElementsChange = () => {
      forceSync();
      scheduleAutoSave(currentRoomIdRef.current);
    };
    engine.onSelectionChange = () => forceSync();
    engine.onToolChange = (newTool) => setTool(newTool);
    engine.onViewChange = (v) => setView(v);
    engine.onContextMenu = (payload) => {
      setHoverInfo(null);
      setContextMenu(payload);
    };
    engine.onHoverChange = (el, cable, screenPos) => {
      if (
        !screenPos ||
        engine.isDragging ||
        engine.isPanning ||
        engine.isResizing ||
        engine.isRotating ||
        engine.isBoxSelecting ||
        (!el && !cable) ||
        (el && !ASSET_DEFINITIONS[el.type]?.isITAsset && !cable)
      ) {
        setHoverInfo(null);
        return;
      }
      setHoverInfo({ el, cable, x: screenPos.x, y: screenPos.y });
    };
    engine.onDoubleClickElement = (el) => {
      if (window.matchMedia('(max-width: 1024px)').matches) {
        setMobileDrawer('inspector');
      } else {
        setInspectorCollapsed(false);
      }
      engine.selectElement(el.id, false);
      setTimeout(() => {
        const input = document.querySelector<HTMLInputElement>('#inspector-content input[type="text"]');
        input?.focus();
        input?.select();
      }, 60);
    };

    const targetRoomId = currentRoomIdRef.current;
    api
      .getRooms()
      .then((serverRooms) => {
        if (serverRooms.length > 0) setRooms(serverRooms);
        return loadRoomData(targetRoomId, engine);
      })
      .then(() => {
        if (pendingFocusIdRef.current) {
          const focusId = pendingFocusIdRef.current;
          pendingFocusIdRef.current = null;
          setTimeout(() => engine.focusElement(focusId), 120);
        }
      })
      .catch(() => loadRoomData(targetRoomId, engine));

    const closeCtx = () => setContextMenu(null);
    window.addEventListener('click', closeCtx);

    return () => {
      window.removeEventListener('click', closeCtx);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      engine.destroy();
      engineRef.current = null;
    };
  }, [session.authenticated, activePage, forceSync, loadRoomData, scheduleAutoSave]);

  // --- DANE POCHODNE ---
  const engine = engineRef.current;
  const allElements = useMemo(() => (engine ? [...engine.elements] : []), [engine, tick]);
  const allCables = useMemo(() => (engine ? [...engine.cables] : []), [engine, tick]);
  const selectedElements = useMemo(() => (engine ? engine.getSelectedElements() : []), [engine, tick]);
  const selectedCable = useMemo(() => (engine ? engine.getSelectedCable() : null), [engine, tick]);
  const itCount = useMemo(
    () => allElements.filter((e) => ASSET_DEFINITIONS[e.type]?.isITAsset).length,
    [allElements]
  );

  // Szybka wyszukiwarka
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return allElements
      .filter((e) => ASSET_DEFINITIONS[e.type]?.isITAsset)
      .filter((el) => {
        const def = ASSET_DEFINITIONS[el.type];
        const p = el.props || {};
        return [def?.name, p.employee, p.department, p.serialNumber, p.ipAddress, p.model, p.macAddress]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .slice(0, 8);
  }, [allElements, searchQuery]);

  // Skala metryczna HUD
  const scaleBar = useMemo(() => {
    const ppm = 40;
    const niceMeters = [0.5, 1, 2, 5, 10, 20];
    let chosen = 1;
    for (const m of niceMeters) {
      const px = m * ppm * view.scale;
      if (px >= 36 && px <= 110) { chosen = m; break; }
      if (px < 36) chosen = m;
    }
    return {
      label: `${chosen} m`,
      widthPx: Math.max(24, Math.min(120, Math.round(chosen * ppm * view.scale)))
    };
  }, [view.scale]);

  // --- AKCJE ---
  const handleBackToDashboard = async () => {
    if (saveTimerRef.current) {
      await flushSaveNow(currentRoomIdRef.current);
    }
    setActivePage('dashboard');
  };

  const handleRoomChange = async (newRoomId: string) => {
    if (!engine) return;
    if (saveTimerRef.current) {
      await flushSaveNow(currentRoomIdRef.current);
    }
    setCurrentRoomId(newRoomId);
    currentRoomIdRef.current = newRoomId;
    await loadRoomData(newRoomId, engine);
  };

  const handleAddRoom = async () => {
    await handleBackToDashboard();
  };

  const handleAddAsset = (type: string) => {
    if (!engine || readOnly) return;
    const rect = engine.canvas.getBoundingClientRect();
    const center = engine.screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
    engine.addElement(type, center.x, center.y);
    if (isCompact) setMobileDrawer('none');
  };

  const handleToggleLayer = (key: keyof typeof layers) => {
    if (!engine) return;
    const next = !layers[key];
    setLayers((prev) => ({ ...prev, [key]: next }));
    if (key === 'grid') engine.showGrid = next;
    if (key === 'snap') { engine.snapToGrid = next; engine.smartGuidesEnabled = next; }
    if (key === 'labels') engine.showLabels = next;
    if (key === 'cables') engine.showCables = next;
    if (key === 'dimensions') engine.showDimensions = next;
    if (key === 'minimap') engine.showMinimap = next;
    engine.render();
  };

  const handleUpdateElementProp = (field: string, value: string | number) => {
    if (!engine || readOnly) return;
    const el = engine.getFirstSelected();
    if (!el) return;
    if (field === 'width') el.width = Number(value);
    else if (field === 'height') el.height = Number(value);
    else if (field === 'rotation') el.rotation = Number(value);
    else el.props[field] = value;
    engine.render();
    forceSync();
    scheduleAutoSave(currentRoomId);
  };

  const handleUpdateCable = (patch: { type?: CableTypeId; label?: string }) => {
    if (!engine || readOnly) return;
    const cable = engine.getSelectedCable();
    if (!cable) return;
    if (patch.type) {
      cable.type = patch.type;
      cable.color = CABLE_TYPES[patch.type]?.color || '#3b82f6';
    }
    if (patch.label !== undefined) cable.label = patch.label;
    engine.render();
    forceSync();
    scheduleAutoSave(currentRoomId);
  };

  const handleLoadDemo = () => {
    if (!engine) return;
    if (!confirm('Załadować przykładowe biuro demo? Spowoduje to zastąpienie bieżącego widoku.')) return;
    engine.saveState();
    engine.elements = JSON.parse(JSON.stringify(DEMO_OFFICE_TEMPLATE.elements));
    engine.cables = JSON.parse(JSON.stringify(DEMO_OFFICE_TEMPLATE.cables));
    engine.selectedIds.clear();
    engine.selectedCableId = null;
    engine.fitToContent(true);
    forceSync();
    scheduleAutoSave(currentRoomId);
  };

  const handleClearCanvas = () => {
    if (!engine) return;
    if (!confirm('Czy na pewno wyczyścić cały rzut biura?')) return;
    engine.saveState();
    engine.elements = [];
    engine.cables = [];
    engine.selectedIds.clear();
    engine.selectedCableId = null;
    engine.render();
    forceSync();
    scheduleAutoSave(currentRoomId);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !engine) return;
    try {
      const data = await importMapFromJSON(file);
      engine.saveState();
      engine.elements = data.elements;
      engine.cables = data.cables;
      engine.selectedIds.clear();
      engine.selectedCableId = null;
      engine.fitToContent(true);
      forceSync();
      scheduleAutoSave(currentRoomId);
    } catch (err) {
      alert('Błąd wczytywania JSON: ' + (err instanceof Error ? err.message : 'Nieznany błąd'));
    } finally {
      e.target.value = '';
    }
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setSession({ authenticated: false, needsSetup: false, user: null, csrfToken: null });
  };

  const currentRoomName = rooms.find((r) => r.id === currentRoomId)?.name || 'Biuro';

  // --- EKRAN ŁADOWANIA / AUTORYZACJI ---
  if (authLoading) {
    return <div className="auth-screen"><div className="auth-card" style={{ textAlign: 'center' }}>Ładowanie...</div></div>;
  }

  if (!session.authenticated) {
    return (
      <AuthScreen
        needsSetup={session.needsSetup}
        isLightTheme={isLightTheme}
        onToggleTheme={() => setIsLightTheme((v) => !v)}
        onAuthenticated={(newSession) => setSession({ ...newSession, needsSetup: false })}
      />
    );
  }

  if (activePage === 'dashboard') {
    return (
      <>
        <BuildingsDashboard
          user={session.user || { id: 0, username: 'admin', role: 'admin' }}
          isLightTheme={isLightTheme}
          onToggleTheme={() => setIsLightTheme((v) => !v)}
          onLogout={handleLogout}
          onOpenUsers={() => setUsersOpen(true)}
          onOpenHelp={() => setHelpOpen(true)}
          onOpenFloor={(roomId, focusElementId) => {
            setCurrentRoomId(roomId);
            currentRoomIdRef.current = roomId;
            pendingFocusIdRef.current = focusElementId || null;
            setActivePage('editor');
          }}
        />
        {session.user && (
          <UsersModal open={usersOpen} currentUser={session.user} onClose={() => setUsersOpen(false)} />
        )}
        <HelpInfoModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      </>
    );
  }

  const toolBannerText =
    tool === 'wall'
      ? 'Ściana · przeciągnij · Esc kończy'
      : tool === 'room'
        ? 'Pokój · przeciągnij prostokąt · Esc kończy'
        : tool === 'cable'
          ? 'Kabel · kliknij dwa urządzenia · Esc anuluje'
          : null;

  const vpRect = viewportRef.current?.getBoundingClientRect();

  return (
    <div className="app-root">
      {/* NAGŁÓWEK */}
      <header className="app-header">
        <div className="header-left">
          <button
            className="btn btn-secondary"
            onClick={handleBackToDashboard}
            title="Wróć do listy budynków i pięter"
          >
            ← Budynki
          </button>

          <div className="room-selector-wrapper">
            <select
              className="room-select"
              value={currentRoomId}
              onChange={(e) => handleRoomChange(e.target.value)}
              title="Przełącz piętro / pomieszczenie"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
            {!readOnly && <button className="btn-icon" title="Dodaj piętro" onClick={handleAddRoom}>+</button>}
          </div>

          {readOnly ? (
            <span className="badge-tag">Podgląd</span>
          ) : (
          <span
            className="badge-tag"
            style={
              saveStatus === 'saving'
                ? { background: 'rgba(245,158,11,0.14)', color: '#f59e0b', borderColor: 'rgba(245,158,11,0.34)' }
                : saveStatus === 'error'
                  ? { background: 'rgba(244,63,94,0.14)', color: '#f43f5e', borderColor: 'rgba(244,63,94,0.34)' }
                  : undefined
            }
          >
            {saveStatus === 'saving' ? 'Zapis...' : saveStatus === 'error' ? 'Błąd zapisu' : 'Zapisano'}
          </span>
          )}
          <span className="badge-tag hide-on-mobile">{itCount} IT</span>
        </div>

        {/* WYSZUKIWARKA */}
        <div className="header-center">
          <div className="search-container">
            <div className="search-input-wrapper">
              <span className="search-icon">⌕</span>
              <input
                type="text"
                className="header-search-input"
                placeholder="Szukaj: pracownik, IP, S/N"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setSearchOpen(false);
                  else if (e.key === 'Enter' && searchResults[0]) {
                    engine?.focusElement(searchResults[0].id);
                    setSearchQuery('');
                    setSearchOpen(false);
                  }
                }}
                onChange={(e) => { setSearchQuery(e.target.value); setSearchOpen(true); }}
              />
              {searchQuery && (
                <button type="button" className="search-clear-btn" onClick={() => setSearchQuery('')}>
                  &times;
                </button>
              )}
            </div>
            {searchOpen && searchQuery.trim() && (
              <div className="search-dropdown">
                {searchResults.length === 0 ? (
                  <div className="search-empty">Nie znaleziono urządzeń</div>
                ) : (
                  searchResults.map((el) => {
                    const def = ASSET_DEFINITIONS[el.type];
                    const p = el.props || {};
                    return (
                      <div
                        key={el.id}
                        className="search-result-item"
                        onMouseDown={() => {
                          engine?.focusElement(el.id);
                          setSearchQuery('');
                          setSearchOpen(false);
                        }}
                      >
                        <div className="result-icon" dangerouslySetInnerHTML={{ __html: def?.svg || '' }} />
                        <div className="result-info">
                          <div className="result-title">
                            {p.employee || def?.name}
                            {p.serialNumber && <span className="result-badge">{p.serialNumber}</span>}
                          </div>
                          <div className="result-subtitle">
                            {p.department || ''} {p.ipAddress ? `• IP: ${p.ipAddress}` : ''} {p.model ? `• ${p.model}` : ''}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        <div className="header-right">
          <button className="btn btn-secondary" onClick={() => setInventoryOpen(true)} title="Spis sprzętu IT">
            Ewidencja
          </button>

          <div className="header-dropdown-wrap" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => { setExportMenuOpen((v) => !v); setMoreMenuOpen(false); }}
            >
              Eksport ▾
            </button>
            {exportMenuOpen && (
              <div className="header-dropdown-menu">
                <button className="ctx-menu-item" onClick={() => { setExportMenuOpen(false); if (engine) exportMapToPDF(engine, currentRoomName); }}>
                  <span>PDF</span><span className="ctx-menu-shortcut">A4</span>
                </button>
                <button className="ctx-menu-item" onClick={() => { setExportMenuOpen(false); if (engine) exportMapToPNG(engine, currentRoomName, isLightTheme); }}>
                  <span>PNG</span>
                </button>
                <button className="ctx-menu-item" onClick={() => { setExportMenuOpen(false); exportInventoryToCSV(allElements); }}>
                  <span>CSV</span><span className="ctx-menu-shortcut">Excel</span>
                </button>
                <button className="ctx-menu-item" onClick={() => { setExportMenuOpen(false); exportMapToJSON(currentRoomName, allElements, allCables); }}>
                  <span>JSON</span>
                </button>
                {!readOnly && (
                  <>
                    <div className="ctx-menu-divider" />
                    <button className="ctx-menu-item" onClick={() => { setExportMenuOpen(false); fileInputRef.current?.click(); }}>
                      <span>Wczytaj JSON</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="header-dropdown-wrap" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => { setMoreMenuOpen((v) => !v); setExportMenuOpen(false); }}
              title="Więcej"
            >
              ⋯
            </button>
            {moreMenuOpen && (
              <div className="header-dropdown-menu">
                <button className="ctx-menu-item" onClick={() => { setMoreMenuOpen(false); setUsersOpen(true); }}>
                  <span>Konta</span>
                </button>
                <button className="ctx-menu-item" onClick={() => { setMoreMenuOpen(false); setHelpOpen(true); }}>
                  <span>Legenda i skróty</span>
                </button>
                <button className="ctx-menu-item" onClick={() => { setMoreMenuOpen(false); setIsLightTheme((v) => !v); }}>
                  <span>{isLightTheme ? 'Motyw ciemny' : 'Motyw jasny'}</span>
                </button>
                {!readOnly && (
                  <>
                    <div className="ctx-menu-divider" />
                    <button className="ctx-menu-item" onClick={() => { setMoreMenuOpen(false); handleLoadDemo(); }}>
                      <span>Przykładowe biuro</span>
                    </button>
                    <button className="ctx-menu-item danger" onClick={() => { setMoreMenuOpen(false); handleClearCanvas(); }}>
                      <span>Wyczyść rzut</span>
                    </button>
                  </>
                )}
                <div className="ctx-menu-divider" />
                <button className="ctx-menu-item" onClick={() => { setMoreMenuOpen(false); handleLogout(); }}>
                  <span>Wyloguj</span><span className="ctx-menu-shortcut">{session.user?.username}</span>
                </button>
              </div>
            )}
          </div>
          <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleImportJson} />
        </div>
      </header>

      {/* PASEK NARZĘDZI */}
      <div className="app-toolbar">
        <div className="toolbar-group">
          <button
            className={`tool-btn${(isCompact ? mobileDrawer === 'palette' : !paletteCollapsed) ? ' active' : ''}`}
            onClick={() => {
              if (isCompact) setMobileDrawer((d) => (d === 'palette' ? 'none' : 'palette'));
              else setPaletteCollapsed((c) => !c);
            }}
          >
            Obiekty
          </button>
          {isCompact && (
            <button
              className={`tool-btn${mobileDrawer === 'inspector' ? ' active' : ''}`}
              onClick={() => setMobileDrawer((d) => (d === 'inspector' ? 'none' : 'inspector'))}
            >
              Właściwości
            </button>
          )}
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <button className={`tool-btn${tool === 'select' ? ' active' : ''}`} onClick={() => engine?.setTool('select')} title="Wskaźnik (V)">
            Wskaźnik
          </button>
          <button className={`tool-btn${tool === 'pan' ? ' active' : ''}`} onClick={() => engine?.setTool('pan')} title="Przesuwanie (H)">
            Rączka
          </button>
          {!readOnly && (
            <>
              <button className={`tool-btn${tool === 'wall' ? ' active' : ''}`} onClick={() => engine?.setTool('wall')} title="Ściana (W)">
                Ściana
              </button>
              <button className={`tool-btn${tool === 'room' ? ' active' : ''}`} onClick={() => engine?.setTool('room')} title="Pokój (B)">
                Pokój
              </button>
              <button
                className={`tool-btn${tool === 'cable' ? ' active' : ''}`}
                onClick={() => {
                  if (engine) {
                    engine.cableType = cableType;
                    engine.setTool('cable');
                  }
                }}
                title="Kabel (C)"
              >
                Kabel
              </button>
            </>
          )}
        </div>

        {tool === 'cable' && (
          <div className="cable-options-group">
            <select
              className="form-select"
              style={{ padding: '2px 6px', fontSize: '0.76rem', width: 'auto' }}
              value={cableType}
              onChange={(e) => {
                const val = e.target.value as CableTypeId;
                setCableType(val);
                if (engine) engine.cableType = val;
              }}
            >
              <option value="lan">LAN</option>
              <option value="fiber">Światłowód</option>
              <option value="power">Zasilanie</option>
              <option value="hdmi">HDMI/DP</option>
            </select>
            <button
              className="tool-btn active"
              style={{ padding: '2px 8px', fontSize: '0.72rem' }}
              onClick={() => {
                const next: CableRoutingMode = cableRouting === 'orthogonal' ? 'curved' : 'orthogonal';
                setCableRouting(next);
                if (engine) {
                  engine.cableRouting = next;
                  engine.render();
                }
              }}
            >
              {cableRouting === 'orthogonal' ? '90°' : 'Łuk'}
            </button>
          </div>
        )}

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          {([
            ['grid', 'Siatka'],
            ['snap', 'Snap'],
            ['labels', 'Podpisy'],
            ['cables', 'Kable'],
            ['dimensions', 'Wymiary'],
            ['minimap', 'Minimapa']
          ] as const).map(([key, label]) => (
            <button
              key={key}
              className={`tool-btn${layers[key] ? ' active' : ''}`}
              onClick={() => handleToggleLayer(key)}
            >
              {label}
            </button>
          ))}
          <button className={`tool-btn${legendOpen ? ' active' : ''}`} onClick={() => setLegendOpen((v) => !v)}>
            Legenda
          </button>
        </div>

        {!readOnly && (
          <>
            <div className="toolbar-divider" />
            <div className="toolbar-group">
              <button className="btn-icon" title="Cofnij (Ctrl+Z)" onClick={() => engine?.undo()}>↶</button>
              <button className="btn-icon" title="Ponów (Ctrl+Y)" onClick={() => engine?.redo()}>↷</button>
              <button className="btn-icon" title="Obróć -45°" onClick={() => engine?.rotateSelected(-45)}>↺</button>
              <button className="btn-icon" title="Obróć +45°" onClick={() => engine?.rotateSelected(45)}>↻</button>
              <button className="btn-icon" title="Duplikuj (Ctrl+D)" onClick={() => engine?.duplicateSelected()}>⧉</button>
              <button className="btn-icon" title="Zablokuj / odblokuj (L)" onClick={() => engine?.toggleLockSelected()}>⌂</button>
              <button className="btn-icon" title="Usuń (Delete)" onClick={() => engine?.removeSelected()}>✕</button>
            </div>
          </>
        )}

        {!isCompact && (
          <button
            className={`tool-btn${!inspectorCollapsed ? ' active' : ''}`}
            style={{ marginLeft: 'auto' }}
            onClick={() => setInspectorCollapsed((c) => !c)}
          >
            Właściwości
          </button>
        )}
      </div>

      {/* GŁÓWNY OBSZAR ROBOCZY */}
      <main className="main-workspace">
        {mobileDrawer !== 'none' && (
          <div className="sidebar-backdrop" onClick={() => setMobileDrawer('none')} />
        )}

        <Palette
          collapsed={!isCompact && paletteCollapsed}
          mobileOpen={mobileDrawer === 'palette'}
          onCloseMobile={() => setMobileDrawer('none')}
          onAddAsset={handleAddAsset}
          readOnly={readOnly}
        />

        {/* CENTRUM: MAPA + HUD */}
        <div id="canvas-viewport" ref={viewportRef} className="canvas-viewport">
          <canvas id="office-canvas" ref={canvasElRef} />

          {toolBannerText && <div className="map-tool-banner">{toolBannerText}</div>}

          {legendOpen && (
            <div className="map-floating-legend">
              {Object.values(CABLE_TYPES).map((ct) => (
                <div key={ct.id} className="legend-row">
                  <span
                    className="legend-cable-sample"
                    style={{ borderBottomColor: ct.color, borderBottomStyle: ct.dash.length ? 'dashed' : 'solid' }}
                  />
                  <span>{ct.name}</span>
                </div>
              ))}
              <div className="ctx-menu-divider" />
              {Object.values(DEVICE_STATUSES).map((st) => (
                <div key={st.id} className="legend-row">
                  <span className="status-dot" style={{ background: st.color, width: 8, height: 8 }} />
                  <span>{st.name}</span>
                </div>
              ))}
              <div className="ctx-menu-divider" />
              <div className="text-muted small">1 kratka = 0,5 m</div>
            </div>
          )}

          <div className="canvas-status-bar">
            <span className="hud-mono">
              X: {(view.mouseX / 40).toFixed(1)}m &nbsp; Y: {(view.mouseY / 40).toFixed(1)}m
            </span>
            <span className="hud-sep">|</span>
            <div className="hud-scale-ruler">
              <div className="hud-scale-line" style={{ width: scaleBar.widthPx }} />
              <span className="hud-mono">{scaleBar.label}</span>
            </div>
          </div>

          <div className="map-zoom-controls">
            <button className="hud-btn" onClick={() => engine?.zoomOut()} title="Pomniejsz">−</button>
            <button
              className="hud-zoom-readout"
              title="Ustaw 100%"
              onClick={() => {
                if (!engine) return;
                const rect = engine.canvas.getBoundingClientRect();
                const cx = rect.width / 2;
                const cy = rect.height / 2;
                engine.animateCameraTo(
                  cx - (cx - engine.panX) * (1 / engine.scale),
                  cy - (cy - engine.panY) * (1 / engine.scale),
                  1,
                  200
                );
              }}
            >
              {Math.round(view.scale * 100)}%
            </button>
            <button className="hud-btn" onClick={() => engine?.zoomIn()} title="Powiększ">+</button>
            <div className="hud-btn-divider" />
            <button className="hud-btn hud-btn-fit" onClick={() => engine?.fitToContent(true)} title="Dopasuj plan (F)">
              ⛶
            </button>
          </div>

          {/* HOVER TOOLTIP */}
          {hoverInfo && vpRect && (
            <div
              className="map-hover-tooltip"
              style={{
                left: Math.max(8, Math.min(vpRect.width - 250, hoverInfo.x - vpRect.left + 16)),
                top: Math.max(8, Math.min(vpRect.height - 140, hoverInfo.y - vpRect.top + 16))
              }}
            >
              {hoverInfo.el && ASSET_DEFINITIONS[hoverInfo.el.type]?.isITAsset ? (() => {
                const el = hoverInfo.el!;
                const def = ASSET_DEFINITIONS[el.type];
                const p = el.props || {};
                const st = (p.status && DEVICE_STATUSES[p.status]) || DEVICE_STATUSES.active;
                const cCount = allCables.filter((c) => c.fromId === el.id || c.toId === el.id).length;
                return (
                  <>
                    <div className="tooltip-header">
                      <span className="tooltip-title">{p.employee || def.name}</span>
                      <span className="tooltip-status" style={{ color: st.color, background: st.bg }}>
                        ● {st.name}
                      </span>
                    </div>
                    {p.model && <div className="tooltip-row"><span>Model</span><strong>{p.model}</strong></div>}
                    {p.ipAddress && <div className="tooltip-row"><span>IP</span><strong className="hud-mono">{p.ipAddress}</strong></div>}
                    {p.switchPort && <div className="tooltip-row"><span>Port</span><strong>{p.switchPort}</strong></div>}
                    {p.serialNumber && <div className="tooltip-row"><span>S/N</span><strong className="hud-mono">{p.serialNumber}</strong></div>}
                    <div className="tooltip-row"><span>Połączenia</span><strong>{cCount} kabli</strong></div>
                  </>
                );
              })() : hoverInfo.cable ? (() => {
                const c = hoverInfo.cable!;
                const fromEl = allElements.find((e) => e.id === c.fromId);
                const toEl = allElements.find((e) => e.id === c.toId);
                const fromName = fromEl?.props?.employee || ASSET_DEFINITIONS[fromEl?.type || '']?.name || '?';
                const toName = toEl?.props?.employee || ASSET_DEFINITIONS[toEl?.type || '']?.name || '?';
                return (
                  <>
                    <div className="tooltip-header">
                      <span className="tooltip-title" style={{ color: c.color }}>{CABLE_TYPES[c.type]?.name || c.type}</span>
                    </div>
                    <div className="tooltip-row"><span>Trasa</span><strong>{fromName} ↔ {toName}</strong></div>
                    {c.label && <div className="tooltip-row"><span>Etykieta</span><strong>{c.label}</strong></div>}
                  </>
                );
              })() : null}
            </div>
          )}

          {/* MENU KONTEKSTOWE PPM */}
          {contextMenu && vpRect && (
            <div
              className="map-context-menu"
              style={{
                left: Math.max(8, Math.min(vpRect.width - 210, contextMenu.clientX - vpRect.left)),
                top: Math.max(8, Math.min(vpRect.height - 230, contextMenu.clientY - vpRect.top))
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {contextMenu.element && !readOnly ? (
                <>
                  <button className="ctx-menu-item" onClick={() => { if (engine) { engine.setTool('cable'); engine.cableStartElementId = contextMenu.element!.id; engine.render(); } setContextMenu(null); }}>
                    <span>Połącz kablem</span><span className="ctx-menu-shortcut">C</span>
                  </button>
                  <button className="ctx-menu-item" onClick={() => { engine?.rotateSelected(45); setContextMenu(null); }}>
                    <span>Obróć o 45°</span><span className="ctx-menu-shortcut">R</span>
                  </button>
                  <button className="ctx-menu-item" onClick={() => { engine?.copySelected(); setContextMenu(null); }}>
                    <span>Kopiuj</span><span className="ctx-menu-shortcut">Ctrl+C</span>
                  </button>
                  <button className="ctx-menu-item" onClick={() => { engine?.duplicateSelected(); setContextMenu(null); }}>
                    <span>Duplikuj</span><span className="ctx-menu-shortcut">Ctrl+D</span>
                  </button>
                  <button className="ctx-menu-item" onClick={() => { engine?.toggleLockSelected(); setContextMenu(null); }}>
                    <span>{contextMenu.element.locked ? 'Odblokuj' : 'Zablokuj'}</span><span className="ctx-menu-shortcut">L</span>
                  </button>
                  <div className="ctx-menu-divider" />
                  <button className="ctx-menu-item" onClick={() => { engine?.bringToFront(contextMenu.element!.id); setContextMenu(null); }}>
                    <span>Na wierzch</span>
                  </button>
                  <button className="ctx-menu-item" onClick={() => { engine?.sendToBack(contextMenu.element!.id); setContextMenu(null); }}>
                    <span>Pod spód</span>
                  </button>
                  <div className="ctx-menu-divider" />
                  <button className="ctx-menu-item danger" onClick={() => { engine?.removeSelected(); setContextMenu(null); }}>
                    <span>Usuń</span><span className="ctx-menu-shortcut">Del</span>
                  </button>
                </>
              ) : contextMenu.cable && !readOnly ? (
                <button className="ctx-menu-item danger" onClick={() => { engine?.removeCable(contextMenu.cable!.id); setContextMenu(null); }}>
                  <span>Usuń kabel</span><span className="ctx-menu-shortcut">Del</span>
                </button>
              ) : readOnly ? (
                <button className="ctx-menu-item" onClick={() => { engine?.fitToContent(true); setContextMenu(null); }}>
                  <span>Dopasuj plan</span><span className="ctx-menu-shortcut">F</span>
                </button>
              ) : (
                <>
                  <button className="ctx-menu-item" onClick={() => { engine?.setTool('wall'); setContextMenu(null); }}>
                    <span>Rysuj ścianę</span><span className="ctx-menu-shortcut">W</span>
                  </button>
                  <button className="ctx-menu-item" onClick={() => { engine?.setTool('cable'); setContextMenu(null); }}>
                    <span>Połącz kablem</span><span className="ctx-menu-shortcut">C</span>
                  </button>
                  <div className="ctx-menu-divider" />
                  <button className="ctx-menu-item" onClick={() => { engine?.pasteClipboard(); setContextMenu(null); }}>
                    <span>Wklej</span><span className="ctx-menu-shortcut">Ctrl+V</span>
                  </button>
                  <div className="ctx-menu-divider" />
                  <button className="ctx-menu-item" onClick={() => { engine?.fitToContent(true); setContextMenu(null); }}>
                    <span>Dopasuj plan</span><span className="ctx-menu-shortcut">F</span>
                  </button>
                  <button className="ctx-menu-item" onClick={() => { engine?.selectAll(); setContextMenu(null); }}>
                    <span>Zaznacz wszystko</span><span className="ctx-menu-shortcut">Ctrl+A</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <Inspector
          collapsed={!isCompact && inspectorCollapsed}
          mobileOpen={mobileDrawer === 'inspector'}
          onCloseMobile={() => setMobileDrawer('none')}
          selectedElements={selectedElements}
          selectedCable={selectedCable}
          allElements={allElements}
          allCables={allCables}
          onUpdateElementProp={handleUpdateElementProp}
          onUpdateCable={handleUpdateCable}
          onRemoveCable={(id) => engine?.removeCable(id)}
          onRotate={(deg) => engine?.rotateSelected(deg)}
          onDuplicate={() => engine?.duplicateSelected()}
          onToggleLock={() => engine?.toggleLockSelected()}
          onDelete={() => engine?.removeSelected()}
          onAlign={(dir) => engine?.alignSelected(dir)}
          onDistribute={(axis) => engine?.distributeSelected(axis)}
          readOnly={readOnly}
        />
      </main>

      <InventoryModal
        open={inventoryOpen}
        elements={allElements}
        onClose={() => setInventoryOpen(false)}
        onFocusElement={(id) => engine?.focusElement(id)}
        onRemoveElement={(id) => { if (!readOnly) engine?.removeElement(id); }}
        onExportCSV={() => exportInventoryToCSV(allElements)}
        readOnly={readOnly}
      />
      {session.user && (
        <UsersModal open={usersOpen} currentUser={session.user} onClose={() => setUsersOpen(false)} />
      )}
      <HelpInfoModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
};
