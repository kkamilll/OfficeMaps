import React from 'react';
import { ASSET_DEFINITIONS, CABLE_TYPES } from '../data/assets';
import type { AlignDirection, Cable, CableTypeId, DeviceStatusId, MapElement } from '../types/map';

interface InspectorProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  selectedElements: MapElement[];
  selectedCable: Cable | null;
  allElements: MapElement[];
  allCables: Cable[];
  onUpdateElementProp: (field: string, value: string | number) => void;
  onUpdateCable: (patch: { type?: CableTypeId; label?: string }) => void;
  onRemoveCable: (cableId: string) => void;
  onRotate: (deg: number) => void;
  onDuplicate: () => void;
  onToggleLock: () => void;
  onDelete: () => void;
  onAlign: (dir: AlignDirection) => void;
  onDistribute: (axis: 'h' | 'v') => void;
  readOnly?: boolean;
}

const LABELED_TYPES = new Set([
  'conf_table', 'round_table', 'reception_desk', 'sofa_lounge', 'cabinet_storage',
  'kitchenette', 'stairs', 'elevator', 'fire_extinguisher'
]);

const ZONE_SWATCHES = ['#10b981', '#14b8a6', '#f59e0b', '#8b5cf6', '#f43f5e', '#3b82f6'];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(16, 185, 129, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const Inspector: React.FC<InspectorProps> = ({
  collapsed,
  mobileOpen,
  onCloseMobile,
  selectedElements,
  selectedCable,
  allElements,
  allCables,
  onUpdateElementProp,
  onUpdateCable,
  onRemoveCable,
  onRotate,
  onDuplicate,
  onToggleLock,
  onDelete,
  onAlign,
  onDistribute,
  readOnly = false
}) => {
  const itCount = allElements.filter((e) => ASSET_DEFINITIONS[e.type]?.isITAsset).length;

  const handleZoneColor = (hex: string) => {
    onUpdateElementProp('borderColor', hex);
    onUpdateElementProp('fillColor', hexToRgba(hex, 0.08));
  };

  const renderBody = () => {
    if (selectedCable) {
      const fromEl = allElements.find((e) => e.id === selectedCable.fromId);
      const toEl = allElements.find((e) => e.id === selectedCable.toId);
      const fromName = fromEl?.props?.employee || ASSET_DEFINITIONS[fromEl?.type || '']?.name || 'Urządzenie 1';
      const toName = toEl?.props?.employee || ASSET_DEFINITIONS[toEl?.type || '']?.name || 'Urządzenie 2';

      return (
        <>
          <div className="inspector-header">
            <div className="inspector-item-icon" style={{ fontSize: '1.25rem', color: selectedCable.color }}>
              ⊶
            </div>
            <div>
              <h3 className="inspector-item-title">Połączenie kablowe</h3>
              <div className="text-muted small">
                {fromName} ↔ {toName}
              </div>
            </div>
          </div>

          <div className="form-group">
            <label>Typ medium</label>
            <select
              className="form-select"
              value={selectedCable.type}
              onChange={(e) => onUpdateCable({ type: e.target.value as CableTypeId })}
            >
              {Object.values(CABLE_TYPES).map((ct) => (
                <option key={ct.id} value={ct.id}>
                  {ct.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Etykieta / Oznaczenie trasy</label>
            <input
              type="text"
              className="form-input"
              value={selectedCable.label || ''}
              onChange={(e) => onUpdateCable({ label: e.target.value })}
              placeholder="np. Gniazdo DEV 1 / Trunk 10G"
            />
          </div>

          <div style={{ marginTop: 16 }}>
            <button className="btn btn-danger" style={{ width: '100%' }} onClick={() => onRemoveCable(selectedCable.id)}>
              Usuń połączenie
            </button>
          </div>
        </>
      );
    }

    if (selectedElements.length === 0) {
      return (
        <div className="inspector-empty-state">
          <div className="empty-icon">◫</div>
          <p>Zaznacz obiekt na mapie.</p>
          <div className="inspector-stats-row">
            <div className="stat-pill"><strong>{itCount}</strong> urządzeń IT</div>
            <div className="stat-pill"><strong>{allCables.length}</strong> połączeń</div>
          </div>
        </div>
      );
    }

    if (selectedElements.length > 1) {
      return (
        <div className="inspector-multi-state">
          <h3>Zaznaczono: {selectedElements.length} obiektów</h3>
          <div className="form-section-title">Wyrównywanie grupy</div>
          <div className="align-grid">
            <button className="btn btn-secondary" title="Wyrównaj do lewej" onClick={() => onAlign('left')}>◧ Lewo</button>
            <button className="btn btn-secondary" title="Wyśrodkuj poziomo" onClick={() => onAlign('center')}>◫ Pion</button>
            <button className="btn btn-secondary" title="Wyrównaj do prawej" onClick={() => onAlign('right')}>◨ Prawo</button>
            <button className="btn btn-secondary" title="Wyrównaj do góry" onClick={() => onAlign('top')}>⬒ Góra</button>
            <button className="btn btn-secondary" title="Wyśrodkuj pionowo" onClick={() => onAlign('middle')}>⊟ Poziom</button>
            <button className="btn btn-secondary" title="Wyrównaj do dołu" onClick={() => onAlign('bottom')}>⬓ Dół</button>
          </div>
          {selectedElements.length >= 3 && (
            <div className="align-grid" style={{ gridTemplateColumns: '1fr 1fr', marginTop: 6 }}>
              <button className="btn btn-secondary" onClick={() => onDistribute('h')}>↔ Rozłóż poz.</button>
              <button className="btn btn-secondary" onClick={() => onDistribute('v')}>↕ Rozłóż pion.</button>
            </div>
          )}
          <div className="form-section-title">Operacje grupowe</div>
          <div className="action-buttons-group">
            <button className="btn btn-secondary" onClick={() => onRotate(45)}>↻ Obróć 45°</button>
            <button className="btn btn-secondary" onClick={onDuplicate}>Duplikuj</button>
            <button className="btn btn-secondary" onClick={onToggleLock}>Zablokuj / Odblokuj</button>
            <button className="btn btn-danger" onClick={onDelete}>Usuń wybrane</button>
          </div>
        </div>
      );
    }

    const el = selectedElements[0];
    const def = ASSET_DEFINITIONS[el.type];
    const p = el.props || {};
    const connectedCables = allCables.filter((c) => c.fromId === el.id || c.toId === el.id);

    return (
      <>
        <div className="inspector-header">
          <div
            className="inspector-item-icon"
            dangerouslySetInnerHTML={{ __html: def?.svg || '' }}
          />
          <div>
            <h3 className="inspector-item-title">{def?.name || el.type}</h3>
            <div className="text-muted small hud-mono">
              {(el.width / 40).toFixed(2)}m × {(el.height / 40).toFixed(2)}m
            </div>
          </div>
        </div>

        {def?.isITAsset && (
          <>
            <div className="form-group">
              <label>Pracownik / Użytkownik</label>
              <input
                type="text"
                className="form-input"
                value={String(p.employee || '')}
                onChange={(e) => onUpdateElementProp('employee', e.target.value)}
                placeholder="np. Jan Kowalski"
              />
            </div>

            <div className="form-row">
              <div className="form-group col-6">
                <label>Dział / Rola</label>
                <input
                  type="text"
                  className="form-input"
                  value={String(p.department || '')}
                  onChange={(e) => onUpdateElementProp('department', e.target.value)}
                  placeholder="np. DevOps"
                />
              </div>
              <div className="form-group col-6">
                <label>Status</label>
                <select
                  className="form-select"
                  value={(p.status as DeviceStatusId) || 'active'}
                  onChange={(e) => onUpdateElementProp('status', e.target.value)}
                >
                  <option value="active">● Aktywny</option>
                  <option value="repair">● W naprawie</option>
                  <option value="spare">● Zapasowy</option>
                  <option value="decommissioned">● Wycofany</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label>Model urządzenia</label>
              <input
                type="text"
                className="form-input"
                value={String(p.model || '')}
                onChange={(e) => onUpdateElementProp('model', e.target.value)}
                placeholder="np. Dell OptiPlex 7090"
              />
            </div>

            <div className="form-group">
              <label>Specyfikacja (CPU / RAM / Dysk)</label>
              <input
                type="text"
                className="form-input"
                value={String(p.cpuRam || '')}
                onChange={(e) => onUpdateElementProp('cpuRam', e.target.value)}
                placeholder="np. i7-13700 / 32GB / 1TB NVMe"
              />
            </div>

            <div className="form-row">
              <div className="form-group col-6">
                <label>Adres IP</label>
                <input
                  type="text"
                  className="form-input hud-mono"
                  value={String(p.ipAddress || '')}
                  onChange={(e) => onUpdateElementProp('ipAddress', e.target.value)}
                  placeholder="192.168.1.10"
                />
              </div>
              <div className="form-group col-6">
                <label>Adres MAC</label>
                <input
                  type="text"
                  className="form-input hud-mono"
                  value={String(p.macAddress || '')}
                  onChange={(e) => onUpdateElementProp('macAddress', e.target.value)}
                  placeholder="00:1A:2B:3C:4D:5E"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group col-6">
                <label>Nr seryjny (S/N)</label>
                <input
                  type="text"
                  className="form-input hud-mono"
                  value={String(p.serialNumber || '')}
                  onChange={(e) => onUpdateElementProp('serialNumber', e.target.value)}
                  placeholder="SN-001"
                />
              </div>
              <div className="form-group col-6">
                <label>Port switcha</label>
                <input
                  type="text"
                  className="form-input hud-mono"
                  value={String(p.switchPort || '')}
                  onChange={(e) => onUpdateElementProp('switchPort', e.target.value)}
                  placeholder="SW1-P05"
                />
              </div>
            </div>
          </>
        )}

        {(el.type === 'lan_wall_socket' || el.type === 'floor_box') && (
          <>
            <div className="form-group">
              <label>Oznaczenie gniazda</label>
              <input
                type="text"
                className="form-input"
                value={String(p.label || '')}
                onChange={(e) => onUpdateElementProp('label', e.target.value)}
                placeholder="np. Gniazdo G-01"
              />
            </div>
            <div className="form-row">
              <div className="form-group col-6">
                <label>Patch Panel</label>
                <input
                  type="text"
                  className="form-input hud-mono"
                  value={String(p.patchPort || '')}
                  onChange={(e) => onUpdateElementProp('patchPort', e.target.value)}
                  placeholder="PP-A12"
                />
              </div>
              <div className="form-group col-6">
                <label>Port switcha</label>
                <input
                  type="text"
                  className="form-input hud-mono"
                  value={String(p.switchPort || '')}
                  onChange={(e) => onUpdateElementProp('switchPort', e.target.value)}
                  placeholder="SW1-P12"
                />
              </div>
            </div>
          </>
        )}

        {el.type === 'zone' && (
          <>
            <div className="form-group">
              <label>Nazwa strefy / pomieszczenia</label>
              <input
                type="text"
                className="form-input"
                value={String(p.label || '')}
                onChange={(e) => onUpdateElementProp('label', e.target.value)}
                placeholder="np. Dział Inżynierii"
              />
            </div>
            <div className="form-group">
              <label>Kolor strefy</label>
              <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
                {ZONE_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => handleZoneColor(hex)}
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 6,
                      background: hex,
                      border: p.borderColor === hex ? '2px solid #fff' : '1px solid rgba(255,255,255,0.2)',
                      cursor: 'pointer'
                    }}
                    title={hex}
                  />
                ))}
              </div>
              <input
                type="color"
                className="form-input"
                value={String(p.borderColor || '#10b981')}
                onChange={(e) => handleZoneColor(e.target.value)}
              />
            </div>
          </>
        )}

        {el.type === 'text_note' && (
          <>
            <div className="form-group">
              <label>Treść</label>
              <input
                type="text"
                className="form-input"
                value={String(p.label || '')}
                onChange={(e) => onUpdateElementProp('label', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Kolor</label>
              <div style={{ display: 'flex', gap: 6 }}>
                {ZONE_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onUpdateElementProp('borderColor', hex)}
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 6,
                      background: hex,
                      border: p.borderColor === hex ? '2px solid #fff' : '1px solid rgba(255,255,255,0.2)',
                      cursor: 'pointer'
                    }}
                    title={hex}
                  />
                ))}
              </div>
            </div>
          </>
        )}

        {(el.type.startsWith('desk_') || LABELED_TYPES.has(el.type)) && (
          <div className="form-group">
            <label>Etykieta</label>
            <input
              type="text"
              className="form-input"
              value={String(p.label || '')}
              onChange={(e) => onUpdateElementProp('label', e.target.value)}
              placeholder="np. Wyspa DEV 1"
            />
          </div>
        )}

        {connectedCables.length > 0 && (
          <>
            <div className="form-section-title">Połączenia ({connectedCables.length})</div>
            <div className="cable-items-list">
              {connectedCables.map((c) => {
                const otherId = c.fromId === el.id ? c.toId : c.fromId;
                const otherEl = allElements.find((item) => item.id === otherId);
                const otherName = otherEl?.props?.employee || ASSET_DEFINITIONS[otherEl?.type || '']?.name || 'Urządzenie';
                return (
                  <div key={c.id} className="cable-item-badge">
                    <span className="cable-color-dot" style={{ background: c.color }} />
                    <span className="cable-dest">→ {otherName}</span>
                    <button className="btn-del-cable" onClick={() => onRemoveCable(c.id)} title="Rozłącz">
                      &times;
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        <div className="form-section-title">Geometria i blokada</div>
        <div className="form-row">
          <div className="form-group col-6">
            <label>Szerokość (px)</label>
            <input
              type="number"
              className="form-input hud-mono"
              value={Math.round(el.width)}
              onChange={(e) => onUpdateElementProp('width', Math.max(10, parseInt(e.target.value, 10) || 10))}
            />
          </div>
          <div className="form-group col-6">
            <label>Wysokość (px)</label>
            <input
              type="number"
              className="form-input hud-mono"
              value={Math.round(el.height)}
              onChange={(e) => onUpdateElementProp('height', Math.max(10, parseInt(e.target.value, 10) || 10))}
            />
          </div>
        </div>
        <div className="form-row">
          <div className="form-group col-6">
            <label>Kąt obrotu (°)</label>
            <input
              type="number"
              className="form-input hud-mono"
              value={Math.round(el.rotation || 0)}
              onChange={(e) => onUpdateElementProp('rotation', parseInt(e.target.value, 10) || 0)}
            />
          </div>
          <div className="form-group col-6">
            <label>Pozycja</label>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={onToggleLock}
            >
              {el.locked ? 'Odblokuj' : 'Zablokuj'}
            </button>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, marginBottom: 12 }}>
          {[0, 90, 180, 270].map((deg) => (
            <button
              key={deg}
              type="button"
              className="btn btn-secondary"
              style={{ padding: '4px 0', fontSize: '0.72rem' }}
              onClick={() => onUpdateElementProp('rotation', deg)}
            >
              {deg}°
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
          <button className="btn btn-secondary" onClick={() => onRotate(45)} title="Obróć o 45°">↻ 45°</button>
          <button className="btn btn-secondary" onClick={onDuplicate} title="Duplikuj (Ctrl+D)">Kopiuj</button>
          <button className="btn btn-danger" onClick={onDelete} title="Usuń (Del)">Usuń</button>
        </div>
      </>
    );
  };

  return (
    <aside
      id="sidebar-inspector"
      className={`sidebar-inspector${collapsed ? ' collapsed' : ''}${mobileOpen ? ' open' : ''}`}
    >
      <div className="inspector-header-bar">
        <span>Właściwości</span>
        <button
          className="btn-icon mobile-only"
          style={{ width: 28, height: 28, marginLeft: 'auto' }}
          onClick={onCloseMobile}
        >
          &times;
        </button>
      </div>
      <div id="inspector-content" className="inspector-content">
        <fieldset className="inspector-fieldset" disabled={readOnly}>
          {renderBody()}
        </fieldset>
      </div>
    </aside>
  );
};
