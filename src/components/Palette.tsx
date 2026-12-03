import React, { useState } from 'react';
import { ASSET_DEFINITIONS } from '../data/assets';
import type { AssetCategoryId } from '../types/map';

interface PaletteProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onAddAsset: (type: string) => void;
}

const TABS: Array<{ id: AssetCategoryId; label: string }> = [
  { id: 'it_workstation', label: 'Komputery' },
  { id: 'it_network', label: 'Sieć' },
  { id: 'it_peripherals', label: 'Peryferia' },
  { id: 'furniture', label: 'Meble' },
  { id: 'infrastructure', label: 'Ściany' },
  { id: 'zones', label: 'Strefy' }
];

export const Palette: React.FC<PaletteProps> = ({
  collapsed,
  mobileOpen,
  onCloseMobile,
  onAddAsset
}) => {
  const [activeCategory, setActiveCategory] = useState<AssetCategoryId>('it_workstation');
  const [filterText, setFilterText] = useState('');

  const q = filterText.trim().toLowerCase();
  const items = Object.values(ASSET_DEFINITIONS).filter((def) =>
    q ? def.name.toLowerCase().includes(q) : def.category === activeCategory
  );

  return (
    <aside
      id="sidebar-palette"
      className={`sidebar-palette${collapsed ? ' collapsed' : ''}${mobileOpen ? ' open' : ''}`}
    >
      <div className="palette-header-bar mobile-only">
        <span>📦 Paleta obiektów</span>
        <button className="btn-icon" style={{ width: 28, height: 28 }} onClick={onCloseMobile}>
          &times;
        </button>
      </div>

      <div className="palette-search-box">
        <div className="palette-search-wrapper">
          <input
            type="text"
            className="form-input"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filtruj obiekty (np. biurko, switch)..."
          />
          {filterText && (
            <button
              type="button"
              className="palette-search-clear"
              onClick={() => setFilterText('')}
              title="Wyczyść filtr"
            >
              &times;
            </button>
          )}
        </div>
      </div>

      {!q && (
        <div className="palette-tabs-nav">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              className={`palette-tab-btn${activeCategory === tab.id ? ' active' : ''}`}
              onClick={() => setActiveCategory(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      <div className="palette-content">
        <div className="palette-items-grid">
          {items.length === 0 ? (
            <div className="palette-empty-state">
              Brak obiektów pasujących do „{filterText}”
            </div>
          ) : (
            items.map((def) => (
              <div
                key={def.type}
                className="palette-item-card"
                draggable
                title={`Przeciągnij lub kliknij, aby dodać: ${def.name}`}
                onDragStart={(e) => e.dataTransfer.setData('application/asset-type', def.type)}
                onClick={() => onAddAsset(def.type)}
              >
                <div
                  className="palette-item-icon"
                  dangerouslySetInnerHTML={{ __html: def.svg }}
                />
                <div className="palette-item-info">
                  <span className="palette-item-title">{def.name}</span>
                  <span className="palette-item-dims">
                    {(def.width / 40).toFixed(1)} &times; {(def.height / 40).toFixed(1)} m
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </aside>
  );
};
