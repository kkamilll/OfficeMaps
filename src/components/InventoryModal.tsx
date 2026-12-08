import React, { useMemo, useState } from 'react';
import { ASSET_DEFINITIONS, DEVICE_STATUSES } from '../data/assets';
import type { MapElement } from '../types/map';

interface InventoryModalProps {
  open: boolean;
  elements: MapElement[];
  onClose: () => void;
  onFocusElement: (id: string) => void;
  onRemoveElement: (id: string) => void;
  onExportCSV: () => void;
  readOnly?: boolean;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  open,
  elements,
  onClose,
  onFocusElement,
  onRemoveElement,
  onExportCSV,
  readOnly = false
}) => {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const itAssets = useMemo(
    () => elements.filter((e) => ASSET_DEFINITIONS[e.type]?.isITAsset),
    [elements]
  );

  const itAssetTypes = useMemo(
    () => Object.values(ASSET_DEFINITIONS).filter((d) => d.isITAsset),
    []
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return itAssets.filter((el) => {
      const def = ASSET_DEFINITIONS[el.type];
      const p = el.props || {};
      if (typeFilter !== 'all' && el.type !== typeFilter) return false;
      if (statusFilter !== 'all' && (p.status || 'active') !== statusFilter) return false;
      if (q) {
        const hay = [def?.name, p.employee, p.department, p.serialNumber, p.ipAddress, p.model, p.macAddress]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [itAssets, query, typeFilter, statusFilter]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-window">
        <div className="modal-header">
          <div className="modal-title">
            <span>Ewidencja sprzętu IT</span>
            <span className="badge-tag">{filtered.length} / {itAssets.length}</span>
          </div>
          <button className="btn-icon" style={{ border: 'none', fontSize: '1.2rem' }} onClick={onClose}>
            &times;
          </button>
        </div>

        <div className="modal-toolbar">
          <div className="modal-filters">
            <input
              type="text"
              className="form-input"
              style={{ maxWidth: 280 }}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtruj wg pracownika, S/N, IP, modelu..."
            />
            <select
              className="form-select"
              style={{ maxWidth: 220 }}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="all">Wszystkie typy urządzeń</option>
              {itAssetTypes.map((t) => (
                <option key={t.type} value={t.type}>{t.name}</option>
              ))}
            </select>
            <select
              className="form-select"
              style={{ maxWidth: 180 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Wszystkie statusy</option>
              <option value="active">Aktywne</option>
              <option value="repair">W naprawie</option>
              <option value="spare">Zapasowe</option>
              <option value="decommissioned">Wycofane</option>
            </select>
          </div>
          <button className="btn btn-primary" onClick={onExportCSV}>
            Eksport CSV
          </button>
        </div>

        <div className="modal-body-table">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Urządzenie / Model</th>
                <th>Pracownik / Dział</th>
                <th>Nr Seryjny (S/N)</th>
                <th>Adres IP</th>
                <th>Adres MAC</th>
                <th>Port Switcha</th>
                <th>Status</th>
                <th style={{ width: 80 }}>Akcje</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="table-empty">Brak wyników spełniających kryteria.</td>
                </tr>
              ) : (
                filtered.map((el) => {
                  const def = ASSET_DEFINITIONS[el.type];
                  const p = el.props || {};
                  const statusInfo = (p.status && DEVICE_STATUSES[p.status]) || DEVICE_STATUSES.active;
                  return (
                    <tr key={el.id}>
                      <td data-label="Urządzenie">
                        <div className="table-device-cell">
                          <span className="table-dev-icon" dangerouslySetInnerHTML={{ __html: def?.svg || '' }} />
                          <div>
                            <strong>{def?.name || el.type}</strong>
                            <div className="text-muted small">{p.model || '-'}</div>
                          </div>
                        </div>
                      </td>
                      <td data-label="Pracownik">
                        <strong>{p.employee || <span className="text-muted">Nieprzypisany</span>}</strong>
                        <div className="text-muted small">{p.department || '-'}</div>
                      </td>
                      <td data-label="Nr Seryjny"><code>{p.serialNumber || '-'}</code></td>
                      <td data-label="Adres IP"><code className="text-cyan">{p.ipAddress || '-'}</code></td>
                      <td data-label="Adres MAC"><span className="text-muted small">{p.macAddress || '-'}</span></td>
                      <td data-label="Port Switcha"><span className="badge-tag">{p.switchPort || '-'}</span></td>
                      <td data-label="Status">
                        <span className="status-pill" style={{ color: statusInfo.color, background: statusInfo.bg }}>
                          <span className="status-dot" style={{ background: statusInfo.color }} />
                          {statusInfo.name}
                        </span>
                      </td>
                      <td data-label="Akcje" className="table-actions">
                        <button
                          className="btn-icon-small"
                          title="Pokaż na mapie"
                          onClick={() => {
                            onClose();
                            onFocusElement(el.id);
                          }}
                        >
                          ⌖
                        </button>
                        {!readOnly && (
                          <button
                            className="btn-icon-small"
                            title="Usuń z mapy"
                            onClick={() => {
                              if (confirm(`Czy na pewno usunąć "${p.employee || def?.name || el.type}"?`)) {
                                onRemoveElement(el.id);
                              }
                            }}
                          >
                            &times;
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
