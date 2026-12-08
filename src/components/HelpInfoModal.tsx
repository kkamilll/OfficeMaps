import React from 'react';
import { CABLE_TYPES, DEVICE_STATUSES } from '../data/assets';

interface HelpInfoModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS: Array<[string, string]> = [
  ['V', 'Wskaźnik'],
  ['H / Spacja', 'Przesuwanie'],
  ['W', 'Ściana'],
  ['B', 'Pokój'],
  ['C', 'Kabel'],
  ['F', 'Dopasuj widok'],
  ['R', 'Obrót 45°'],
  ['L', 'Blokada'],
  ['Ctrl+C / V', 'Kopiuj / Wklej'],
  ['Ctrl+Z / Y', 'Cofnij / Ponów'],
  ['PPM', 'Menu'],
  ['Dwuklik', 'Edycja']
];

export const HelpInfoModal: React.FC<HelpInfoModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-window" style={{ maxWidth: 640, height: 'auto', maxHeight: '88dvh' }}>
        <div className="modal-header">
          <div className="modal-title">Legenda</div>
          <button className="btn-icon" style={{ border: 'none', fontSize: '1.2rem' }} onClick={onClose}>
            &times;
          </button>
        </div>

        <div className="modal-form-body" style={{ gap: 16 }}>
          <div className="text-muted small">Skala: 1 kratka = 0,5 m</div>

          <div className="legend-two-cols">
            <div>
              <h4 className="section-heading">Kable</h4>
              {Object.values(CABLE_TYPES).map((ct) => (
                <div key={ct.id} className="legend-row">
                  <span
                    className="legend-cable-sample"
                    style={{
                      borderBottomColor: ct.color,
                      borderBottomStyle: ct.dash.length ? 'dashed' : 'solid'
                    }}
                  />
                  <span>{ct.name}</span>
                </div>
              ))}
            </div>
            <div>
              <h4 className="section-heading">Statusy</h4>
              {Object.values(DEVICE_STATUSES).map((st) => (
                <div key={st.id} className="legend-row">
                  <span className="status-dot" style={{ background: st.color, width: 9, height: 9 }} />
                  <span>{st.name}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="section-heading">Skróty</h4>
            <div className="shortcuts-grid">
              {SHORTCUTS.map(([key, label]) => (
                <div key={key}><code>{key}</code> {label}</div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
