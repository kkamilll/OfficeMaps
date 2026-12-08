import type {
  AssetCategory,
  AssetCategoryId,
  AssetDefinition,
  Cable,
  CableTypeDef,
  CableTypeId,
  DeviceStatus,
  DeviceStatusId,
  MapElement
} from '../types/map';

export const ASSET_CATEGORIES: Record<AssetCategoryId, AssetCategory> = {
  it_workstation: { id: 'it_workstation', name: 'Stanowiska & Komputery', icon: '▣' },
  it_network: { id: 'it_network', name: 'Sieć & Serwerownia', icon: '◈' },
  it_peripherals: { id: 'it_peripherals', name: 'Peryferia & Bezpieczeństwo', icon: '◎' },
  furniture: { id: 'furniture', name: 'Meble & Wyposażenie', icon: '◫' },
  infrastructure: { id: 'infrastructure', name: 'Architektura & PPOŻ', icon: '⊞' },
  zones: { id: 'zones', name: 'Strefy & Notatki', icon: '⬚' }
};

export const DEVICE_STATUSES: Record<DeviceStatusId, DeviceStatus> = {
  active: { id: 'active', name: 'Aktywny', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)' },
  repair: { id: 'repair', name: 'W naprawie', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)' },
  spare: { id: 'spare', name: 'Zapasowy / Magazyn', color: '#14b8a6', bg: 'rgba(20, 184, 166, 0.15)' },
  decommissioned: { id: 'decommissioned', name: 'Wycofany', color: '#667085', bg: 'rgba(102, 112, 133, 0.16)' }
};

export const CABLE_TYPES: Record<CableTypeId, CableTypeDef> = {
  lan: { id: 'lan', name: 'Ethernet RJ45 (LAN)', color: '#14b8a6', dash: [] },
  fiber: { id: 'fiber', name: 'Światłowód (Fiber)', color: '#a855f7', dash: [5, 4] },
  power: { id: 'power', name: 'Zasilanie (230V)', color: '#f43f5e', dash: [] },
  hdmi: { id: 'hdmi', name: 'Wideo (HDMI/DP)', color: '#f59e0b', dash: [2, 3] }
};

export const ASSET_DEFINITIONS: Record<string, AssetDefinition> = {
  // ==========================================
  // 1. STANOWISKA & KOMPUTERY (6 obiektów)
  // ==========================================
  pc_workstation: {
    type: 'pc_workstation',
    category: 'it_workstation',
    name: 'Komputer Stacjonarny (PC)',
    width: 48,
    height: 44,
    color: '#10b981',
    isITAsset: true,
    defaultProps: {
      employee: '',
      department: 'IT / Dev',
      model: 'Dell OptiPlex 7090 MT + 27"',
      cpuRam: 'i7-13700 / 32GB RAM / 1TB NVMe',
      serialNumber: 'PC-01',
      ipAddress: '192.168.1.10',
      macAddress: '00:1A:2B:3C:4D:5E',
      switchPort: 'SW1-P01',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 48 44" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="4" width="30" height="22" rx="3" fill="#141820" stroke="#10b981" stroke-width="1.8"/>
      <rect x="6" y="7" width="24" height="15" rx="1.5" fill="#0b0e13"/>
      <path d="M9 12h11M9 16h7" stroke="#34d399" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M18 26v5M12 31h12" stroke="#64748b" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="8" y="35" width="20" height="5" rx="1.5" fill="#1e2430" stroke="#475569" stroke-width="1.2"/>
      <rect x="36" y="10" width="9" height="26" rx="2" fill="#141820" stroke="#14b8a6" stroke-width="1.6"/>
      <circle cx="40.5" cy="15" r="1.5" fill="#10b981"/>
      <path d="M38.5 21h4M38.5 25h4M38.5 29h4" stroke="#475569" stroke-width="1.2" stroke-linecap="round"/>
    </svg>`
  },

  laptop: {
    type: 'laptop',
    category: 'it_workstation',
    name: 'Laptop + Stacja Dokująca',
    width: 44,
    height: 36,
    color: '#14b8a6',
    isITAsset: true,
    defaultProps: {
      employee: '',
      department: 'Product / Sales',
      model: 'Lenovo ThinkPad T14 Gen 4',
      cpuRam: 'i7-1355U / 32GB / 512GB SSD',
      serialNumber: 'LTP-01',
      ipAddress: '192.168.1.50',
      macAddress: 'AA:BB:CC:DD:EE:01',
      switchPort: 'Wi-Fi / Dock',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 44 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="7" y="4" width="30" height="19" rx="2.5" fill="#141820" stroke="#14b8a6" stroke-width="1.8"/>
      <rect x="10" y="7" width="24" height="13" rx="1" fill="#0b0e13"/>
      <path d="M14 12h10M14 15.5h6" stroke="#2dd4bf" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M4 23h36l2 7a2 2 0 01-2 2H4a2 2 0 01-2-2l2-7z" fill="#1e2430" stroke="#14b8a6" stroke-width="1.5"/>
      <rect x="18" y="27" width="8" height="3" rx="1" fill="#0b0e13"/>
    </svg>`
  },

  dual_monitor: {
    type: 'dual_monitor',
    category: 'it_workstation',
    name: 'Stanowisko Dual-Monitor',
    width: 64,
    height: 38,
    color: '#10b981',
    isITAsset: true,
    defaultProps: {
      employee: '',
      department: 'Engineering',
      model: '2× Dell UltraSharp 27" 4K + Dock',
      cpuRam: 'USB-C Thunderbolt 4 / 2× 4K',
      serialNumber: 'DUAL-01',
      ipAddress: '192.168.1.60',
      macAddress: '',
      switchPort: 'SW1-P06',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 64 38" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g transform="rotate(-7 16 15)">
        <rect x="3" y="4" width="27" height="18" rx="2.5" fill="#141820" stroke="#10b981" stroke-width="1.7"/>
        <rect x="5.5" y="6.5" width="22" height="13" rx="1" fill="#0b0e13"/>
        <path d="M8 11h10M8 14.5h6" stroke="#34d399" stroke-width="1.4" stroke-linecap="round"/>
      </g>
      <g transform="rotate(7 48 15)">
        <rect x="34" y="4" width="27" height="18" rx="2.5" fill="#141820" stroke="#10b981" stroke-width="1.7"/>
        <rect x="36.5" y="6.5" width="22" height="13" rx="1" fill="#0b0e13"/>
        <path d="M39 11h10M39 14.5h13" stroke="#2dd4bf" stroke-width="1.4" stroke-linecap="round"/>
      </g>
      <path d="M22 27h20M32 22v5" stroke="#64748b" stroke-width="2" stroke-linecap="round"/>
      <rect x="20" y="30" width="24" height="5" rx="1.5" fill="#1e2430" stroke="#475569" stroke-width="1.2"/>
    </svg>`
  },

  ultrawide_setup: {
    type: 'ultrawide_setup',
    category: 'it_workstation',
    name: 'Monitor Ultrawide Curved 38"',
    width: 68,
    height: 36,
    color: '#14b8a6',
    isITAsset: true,
    defaultProps: {
      employee: '',
      department: 'Design / Architektura',
      model: 'LG UltraWide 38WN95C + Mac Studio',
      cpuRam: 'M2 Max / 64GB / 3840×1600 IPS',
      serialNumber: 'UW-01',
      ipAddress: '192.168.1.65',
      macAddress: '',
      switchPort: 'SW1-P08',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 68 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M4 7Q34 13 64 7V23Q34 28 4 23Z" fill="#141820" stroke="#14b8a6" stroke-width="1.8"/>
      <path d="M12 14h16M40 14h14M26 18h16" stroke="#2dd4bf" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M34 25v5M24 30h20" stroke="#64748b" stroke-width="2" stroke-linecap="round"/>
    </svg>`
  },

  all_in_one: {
    type: 'all_in_one',
    category: 'it_workstation',
    name: 'Komputer All-in-One / iMac',
    width: 46,
    height: 36,
    color: '#10b981',
    isITAsset: true,
    defaultProps: {
      employee: '',
      department: 'Recepcja / HR',
      model: 'Apple iMac 24" M3',
      cpuRam: 'Apple M3 / 16GB / 512GB SSD',
      serialNumber: 'AIO-01',
      ipAddress: '192.168.1.70',
      macAddress: '',
      switchPort: 'SW1-P10',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 46 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="5" y="3" width="36" height="22" rx="3" fill="#141820" stroke="#10b981" stroke-width="1.8"/>
      <rect x="8" y="6" width="30" height="15" rx="1.5" fill="#0b0e13"/>
      <circle cx="23" cy="22.8" r="1" fill="#10b981"/>
      <path d="M23 25v6M16 31h14" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
    </svg>`
  },

  pos_terminal: {
    type: 'pos_terminal',
    category: 'it_workstation',
    name: 'Terminal Kiosk / Recepcja',
    width: 34,
    height: 34,
    color: '#f59e0b',
    isITAsset: true,
    defaultProps: {
      employee: 'Punkt Rejestracji Gości',
      department: 'Recepcja Główna',
      model: 'iPad Pro Kiosk / Elo Touch 15"',
      cpuRam: 'PoE / Ekran dotykowy',
      serialNumber: 'KSK-01',
      ipAddress: '192.168.1.75',
      macAddress: '',
      switchPort: 'SW1-P12',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 34 34" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="5" y="4" width="24" height="20" rx="3" fill="#141820" stroke="#f59e0b" stroke-width="1.8"/>
      <rect x="8" y="7" width="18" height="14" rx="1.5" fill="#0b0e13"/>
      <circle cx="17" cy="14" r="3.5" stroke="#fbbf24" stroke-width="1.5"/>
      <path d="M12 29h10M17 24v5" stroke="#64748b" stroke-width="2" stroke-linecap="round"/>
    </svg>`
  },

  // ==========================================
  // 2. SIEĆ & SERWEROWNIA (8 obiektów)
  // ==========================================
  server_rack: {
    type: 'server_rack',
    category: 'it_network',
    name: 'Szafa Serwerowa RACK 42U',
    width: 54,
    height: 54,
    color: '#10b981',
    isITAsset: true,
    defaultProps: {
      employee: 'Zespół Infra / SysAdmin',
      department: 'Serwerownia',
      model: 'Szafa RACK 42U + 3× ProLiant DL380',
      cpuRam: '2× Xeon Gold / 512GB RAM / 24TB NVMe',
      serialNumber: 'RACK-01',
      ipAddress: '192.168.1.2',
      macAddress: 'BC:24:11:99:88:77',
      switchPort: 'Trunk 2×10G SFP+',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 54 54" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="3" width="48" height="48" rx="5" fill="#0b0e13" stroke="#10b981" stroke-width="2.2"/>
      <rect x="8" y="8" width="38" height="8" rx="1.5" fill="#181c24" stroke="#2f3747"/>
      <circle cx="12" cy="12" r="1.6" fill="#10b981"/><circle cx="16.5" cy="12" r="1.6" fill="#14b8a6"/>
      <path d="M23 12h18" stroke="#475569" stroke-width="1.5" stroke-dasharray="2 2"/>
      <rect x="8" y="19" width="38" height="8" rx="1.5" fill="#181c24" stroke="#2f3747"/>
      <circle cx="12" cy="23" r="1.6" fill="#10b981"/><circle cx="16.5" cy="23" r="1.6" fill="#10b981"/>
      <path d="M23 23h18" stroke="#475569" stroke-width="1.5" stroke-dasharray="2 2"/>
      <rect x="8" y="30" width="38" height="8" rx="1.5" fill="#181c24" stroke="#2f3747"/>
      <circle cx="12" cy="34" r="1.6" fill="#10b981"/>
      <path d="M23 34h18" stroke="#475569" stroke-width="1.5" stroke-dasharray="2 2"/>
      <rect x="8" y="41" width="38" height="6" rx="1.5" fill="#181c24" stroke="#2f3747"/>
      <circle cx="12" cy="44" r="1.5" fill="#f59e0b"/>
    </svg>`
  },

  network_switch: {
    type: 'network_switch',
    category: 'it_network',
    name: 'Switch Sieciowy PoE+ 48P',
    width: 50,
    height: 28,
    color: '#14b8a6',
    isITAsset: true,
    defaultProps: {
      employee: 'Sieć Core / Access',
      department: 'Infrastruktura',
      model: 'Cisco Catalyst 9200L 48P PoE+',
      cpuRam: '48× 1GbE PoE+ + 4× 10G SFP+',
      serialNumber: 'SW-48P-01',
      ipAddress: '192.168.1.254',
      macAddress: '00:0C:29:4F:8E:11',
      switchPort: 'Uplink SFP+ 10G',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 50 28" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="4" width="46" height="20" rx="3" fill="#12151b" stroke="#14b8a6" stroke-width="1.9"/>
      <circle cx="7" cy="10" r="1.6" fill="#10b981"/><circle cx="7" cy="17" r="1.6" fill="#10b981"/>
      <line x1="12" y1="6" x2="12" y2="22" stroke="#2f3747"/>
      <rect x="15" y="8" width="4" height="4" rx="0.6" fill="#2dd4bf"/><rect x="21" y="8" width="4" height="4" rx="0.6" fill="#2dd4bf"/>
      <rect x="27" y="8" width="4" height="4" rx="0.6" fill="#2dd4bf"/><rect x="33" y="8" width="4" height="4" rx="0.6" fill="#2dd4bf"/>
      <rect x="40" y="8" width="5" height="4" rx="0.6" fill="#a855f7"/>
      <rect x="15" y="15" width="4" height="4" rx="0.6" fill="#2dd4bf"/><rect x="21" y="15" width="4" height="4" rx="0.6" fill="#2dd4bf"/>
      <rect x="27" y="15" width="4" height="4" rx="0.6" fill="#2dd4bf"/><rect x="33" y="15" width="4" height="4" rx="0.6" fill="#2dd4bf"/>
      <rect x="40" y="15" width="5" height="4" rx="0.6" fill="#a855f7"/>
    </svg>`
  },

  router_firewall: {
    type: 'router_firewall',
    category: 'it_network',
    name: 'Router Brzegowy / Firewall UTM',
    width: 46,
    height: 32,
    color: '#f43f5e',
    isITAsset: true,
    defaultProps: {
      employee: 'Security / NetAdmin',
      department: 'Serwerownia',
      model: 'FortiGate 100F / MikroTik CCR2004',
      cpuRam: 'NGFW / IPS / SD-WAN / 2× WAN Fiber',
      serialNumber: 'FW-UTM-01',
      ipAddress: '192.168.1.1',
      macAddress: '',
      switchPort: 'WAN1 / Core-01',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 46 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="4" width="42" height="24" rx="4" fill="#12151b" stroke="#f43f5e" stroke-width="1.9"/>
      <path d="M14 16h18M27 11l5 5-5 5M19 11l-5 5 5 5" stroke="#fb7185" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="8" cy="10" r="1.6" fill="#10b981"/>
      <circle cx="8" cy="22" r="1.6" fill="#f59e0b"/>
    </svg>`
  },

  patch_panel: {
    type: 'patch_panel',
    category: 'it_network',
    name: 'Patch Panel 24/48× RJ45/FO',
    width: 48,
    height: 22,
    color: '#8b5cf6',
    isITAsset: true,
    defaultProps: {
      employee: 'Punkt Dystrybucyjny',
      department: 'Okablowanie Strukturalne',
      model: 'Patch Panel Kat.6A 24-Port STP',
      cpuRam: 'Gniazda G01 – G24',
      serialNumber: 'PP-A01',
      ipAddress: '',
      macAddress: '',
      switchPort: 'Szafa RACK 1',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 48 22" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="3" width="44" height="16" rx="2.5" fill="#12151b" stroke="#8b5cf6" stroke-width="1.8"/>
      <path d="M8 9h4v4H8zM15 9h4v4h-4zM22 9h4v4h-4zM29 9h4v4h-4zM36 9h4v4h-4z" fill="#a78bfa"/>
    </svg>`
  },

  nas_storage: {
    type: 'nas_storage',
    category: 'it_network',
    name: 'Macierz Dyskowa NAS / Backup',
    width: 40,
    height: 36,
    color: '#10b981',
    isITAsset: true,
    defaultProps: {
      employee: 'Backup & Archiwum',
      department: 'Serwerownia',
      model: 'Synology RackStation RS1221+',
      cpuRam: '8× 16TB RAID6 / 10GbE',
      serialNumber: 'NAS-01',
      ipAddress: '192.168.1.12',
      macAddress: '',
      switchPort: 'SW1-10G-02',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 40 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="32" height="28" rx="3.5" fill="#12151b" stroke="#10b981" stroke-width="1.9"/>
      <rect x="8" y="8" width="5" height="20" rx="1" fill="#1e2430" stroke="#34d399" stroke-width="1.1"/>
      <rect x="15" y="8" width="5" height="20" rx="1" fill="#1e2430" stroke="#34d399" stroke-width="1.1"/>
      <rect x="22" y="8" width="5" height="20" rx="1" fill="#1e2430" stroke="#34d399" stroke-width="1.1"/>
      <circle cx="31.5" cy="12" r="1.6" fill="#10b981"/>
      <circle cx="31.5" cy="18" r="1.6" fill="#14b8a6"/>
    </svg>`
  },

  wifi_ap: {
    type: 'wifi_ap',
    category: 'it_network',
    name: 'Access Point Wi-Fi 6E',
    width: 34,
    height: 34,
    color: '#14b8a6',
    isITAsset: true,
    defaultProps: {
      employee: 'Sieć Bezprzewodowa',
      department: 'Open Space / Goście',
      model: 'Ubiquiti UniFi U6 Enterprise',
      cpuRam: 'Wi-Fi 6E 2.4/5/6 GHz PoE+',
      serialNumber: 'AP-01',
      ipAddress: '192.168.1.20',
      macAddress: '74:83:C2:55:1A:99',
      switchPort: 'SW1-P48 (PoE+)',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 34 34" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="17" cy="17" r="14" fill="#12151b" stroke="#14b8a6" stroke-width="1.9"/>
      <circle cx="17" cy="17" r="8" stroke="#2dd4bf" stroke-opacity="0.5" stroke-width="1.3" stroke-dasharray="3 2"/>
      <circle cx="17" cy="17" r="3.5" fill="#10b981"/>
    </svg>`
  },

  lan_wall_socket: {
    type: 'lan_wall_socket',
    category: 'it_network',
    name: 'Gniazdo Ścienne 2×RJ45 + 230V',
    width: 26,
    height: 26,
    color: '#14b8a6',
    isITAsset: false,
    defaultProps: {
      label: 'G-01',
      patchPort: 'PP-A01',
      switchPort: 'SW1-P01'
    },
    svg: `<svg viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="22" height="22" rx="3" fill="#12151b" stroke="#14b8a6" stroke-width="1.8"/>
      <rect x="5.5" y="6" width="5.5" height="5.5" rx="1" fill="#14b8a6"/>
      <rect x="15" y="6" width="5.5" height="5.5" rx="1" fill="#14b8a6"/>
      <circle cx="8.5" cy="18" r="2.2" fill="#f43f5e"/>
      <circle cx="17.5" cy="18" r="2.2" fill="#f43f5e"/>
    </svg>`
  },

  floor_box: {
    type: 'floor_box',
    category: 'it_network',
    name: 'Floorbox Podłogowy (4×LAN + 230V)',
    width: 32,
    height: 32,
    color: '#f59e0b',
    isITAsset: false,
    defaultProps: {
      label: 'FB-01',
      patchPort: 'PP-B01..04',
      switchPort: 'SW1-P20..23'
    },
    svg: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="28" height="28" rx="4" fill="#141820" stroke="#f59e0b" stroke-width="1.8" stroke-dasharray="4 2"/>
      <rect x="7" y="7" width="7" height="7" rx="1" fill="#14b8a6"/>
      <rect x="18" y="7" width="7" height="7" rx="1" fill="#14b8a6"/>
      <rect x="7" y="18" width="7" height="7" rx="1" fill="#f43f5e"/>
      <rect x="18" y="18" width="7" height="7" rx="1" fill="#f43f5e"/>
    </svg>`
  },

  // ==========================================
  // 3. PERYFERIA & BEZPIECZEŃSTWO (8 obiektów)
  // ==========================================
  printer: {
    type: 'printer',
    category: 'it_peripherals',
    name: 'Drukarka Wielofunkcyjna / MFP',
    width: 46,
    height: 44,
    color: '#f59e0b',
    isITAsset: true,
    defaultProps: {
      employee: 'Drukarka Współdzielona',
      department: 'Korytarz / Open Space',
      model: 'Canon imageRUNNER C3830i',
      cpuRam: 'Kolor A3/A4 / Duplex / LAN',
      serialNumber: 'PRN-01',
      ipAddress: '192.168.1.200',
      macAddress: '',
      switchPort: 'SW1-P24',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 46 44" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="6" y="13" width="34" height="20" rx="3.5" fill="#181c24" stroke="#f59e0b" stroke-width="1.9"/>
      <path d="M13 13V5h20v8" fill="#12151b" stroke="#fbbf24" stroke-width="1.5"/>
      <rect x="13" y="27" width="20" height="11" rx="1.5" fill="#0b0e13" stroke="#fbbf24" stroke-width="1.5"/>
      <path d="M16 32h14M16 35h10" stroke="#94a3b8" stroke-width="1.3" stroke-linecap="round"/>
      <circle cx="34" cy="18" r="1.8" fill="#10b981"/>
    </svg>`
  },

  plotter: {
    type: 'plotter',
    category: 'it_peripherals',
    name: 'Ploter Wielkoformatowy CAD A0',
    width: 72,
    height: 32,
    color: '#f59e0b',
    isITAsset: true,
    defaultProps: {
      employee: 'Dział Projektowy',
      department: 'Architektura / R&D',
      model: 'HP DesignJet T830 36"',
      cpuRam: 'Format A0 / Skaner / Gigabit LAN',
      serialNumber: 'PLT-01',
      ipAddress: '192.168.1.205',
      macAddress: '',
      switchPort: 'SW1-P25',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 72 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="8" width="64" height="16" rx="3" fill="#181c24" stroke="#f59e0b" stroke-width="1.8"/>
      <rect x="14" y="4" width="44" height="6" rx="1" fill="#0b0e13" stroke="#fbbf24" stroke-width="1.3"/>
      <rect x="14" y="22" width="44" height="7" rx="1" fill="#f8fafc" fill-opacity="0.12" stroke="#94a3b8" stroke-width="1.2"/>
      <circle cx="61" cy="16" r="2" fill="#10b981"/>
    </svg>`
  },

  voip_phone: {
    type: 'voip_phone',
    category: 'it_peripherals',
    name: 'Telefon Biurowy VoIP / SIP',
    width: 28,
    height: 28,
    color: '#8b5cf6',
    isITAsset: true,
    defaultProps: {
      employee: '',
      department: 'Biuro',
      model: 'Yealink SIP-T46U',
      cpuRam: 'PoE / Wewn. 100',
      serialNumber: 'VOIP-01',
      ipAddress: '192.168.1.180',
      macAddress: '',
      switchPort: 'SW1-P18',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="3" width="22" height="22" rx="3.5" fill="#12151b" stroke="#8b5cf6" stroke-width="1.8"/>
      <rect x="6" y="6" width="6" height="16" rx="2" fill="#272e3f"/>
      <rect x="14.5" y="6" width="7.5" height="6" rx="1" fill="#a78bfa"/>
      <circle cx="16" cy="15.5" r="1" fill="#cbd5e1"/><circle cx="20" cy="15.5" r="1" fill="#cbd5e1"/>
      <circle cx="16" cy="19.5" r="1" fill="#cbd5e1"/><circle cx="20" cy="19.5" r="1" fill="#cbd5e1"/>
    </svg>`
  },

  tv_display: {
    type: 'tv_display',
    category: 'it_peripherals',
    name: 'Ekran Prezentacyjny TV 75" / VC',
    width: 66,
    height: 20,
    color: '#14b8a6',
    isITAsset: true,
    resizable: true,
    defaultProps: {
      employee: 'Sala Konferencyjna',
      department: 'AV / Wideokonferencje',
      model: 'Sony BRAVIA 75" 4K + Rally Bar',
      cpuRam: 'AirPlay / HDMI / LAN',
      serialNumber: 'TV-01',
      ipAddress: '192.168.1.150',
      macAddress: '',
      switchPort: 'SW1-P15',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 66 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="5" width="62" height="10" rx="2.5" fill="#0b0e13" stroke="#14b8a6" stroke-width="2"/>
      <line x1="8" y1="10" x2="58" y2="10" stroke="#2dd4bf" stroke-width="1.6" stroke-linecap="round"/>
      <rect x="27" y="15" width="12" height="3" rx="1" fill="#475569"/>
    </svg>`
  },

  cctv_camera: {
    type: 'cctv_camera',
    category: 'it_peripherals',
    name: 'Kamera Monitoringu IP (CCTV)',
    width: 30,
    height: 30,
    color: '#f43f5e',
    isITAsset: true,
    defaultProps: {
      employee: 'Monitoring Bezpieczeństwa',
      department: 'Ochrona / Wejście',
      model: 'Hikvision AcuSense 4K PoE Dome',
      cpuRam: 'PoE 802.3af / IR 30m / NVR',
      serialNumber: 'CAM-01',
      ipAddress: '192.168.2.10',
      macAddress: '',
      switchPort: 'SW-CCTV-P01',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 30 30" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M15 15L5 4h20L15 15z" fill="#f43f5e" fill-opacity="0.2"/>
      <path d="M7 5l8 10 8-10" stroke="#f43f5e" stroke-opacity="0.55" stroke-width="1.2" stroke-dasharray="2 2"/>
      <circle cx="15" cy="19" r="7.5" fill="#12151b" stroke="#f43f5e" stroke-width="1.9"/>
      <circle cx="15" cy="19" r="3" fill="#fb7185"/>
    </svg>`
  },

  access_reader: {
    type: 'access_reader',
    category: 'it_peripherals',
    name: 'Czytnik Kart RFID / Kontrola Dostępu',
    width: 24,
    height: 24,
    color: '#10b981',
    isITAsset: true,
    defaultProps: {
      employee: 'Kontrola Dostępu Drzwi',
      department: 'Bezpieczeństwo Fizyczne',
      model: 'Roger RUD / Hikvision RFID + PIN',
      cpuRam: 'Mifare 13.56MHz / PoE',
      serialNumber: 'KD-01',
      ipAddress: '192.168.2.50',
      macAddress: '',
      switchPort: 'SW-KD-P01',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="2" width="16" height="20" rx="3" fill="#12151b" stroke="#10b981" stroke-width="1.8"/>
      <circle cx="12" cy="9" r="3.5" stroke="#34d399" stroke-width="1.4"/>
      <path d="M8.5 16h7M8.5 18.5h7" stroke="#64748b" stroke-width="1.3" stroke-linecap="round"/>
    </svg>`
  },

  ups_battery: {
    type: 'ups_battery',
    category: 'it_peripherals',
    name: 'Zasilacz Awaryjny UPS',
    width: 28,
    height: 36,
    color: '#f59e0b',
    isITAsset: true,
    defaultProps: {
      employee: 'Podtrzymanie Zasilania',
      department: 'Serwerownia',
      model: 'APC Smart-UPS 3000VA On-Line',
      cpuRam: '2700W / Karta zarządzania NMC',
      serialNumber: 'UPS-01',
      ipAddress: '192.168.1.250',
      macAddress: '',
      switchPort: 'SW1-P46',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="2" width="22" height="32" rx="3.5" fill="#12151b" stroke="#f59e0b" stroke-width="1.9"/>
      <path d="M15.5 8L11 16h5l-2.5 8 6.5-9h-5l2.5-7z" fill="#fbbf24"/>
      <circle cx="8" cy="29" r="1.5" fill="#10b981"/>
      <path d="M13 29h8" stroke="#64748b" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`
  },

  ac_unit: {
    type: 'ac_unit',
    category: 'it_peripherals',
    name: 'Klimatyzator (Serwerownia / Biuro)',
    width: 56,
    height: 22,
    color: '#14b8a6',
    isITAsset: true,
    resizable: true,
    defaultProps: {
      employee: 'Klimatyzacja Precyzyjna',
      department: 'HVAC / Serwerownia',
      model: 'Daikin Sensira / Mitsubishi 5.0 kW',
      cpuRam: 'Zadana temp. 19°C / Czujnik IP',
      serialNumber: 'HVAC-01',
      ipAddress: '192.168.2.90',
      macAddress: '',
      switchPort: 'Wi-Fi / Modbus',
      status: 'active'
    },
    svg: `<svg viewBox="0 0 56 22" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="52" height="14" rx="3" fill="#141820" stroke="#14b8a6" stroke-width="1.8"/>
      <path d="M8 12h40" stroke="#2dd4bf" stroke-width="1.4"/>
      <path d="M14 17c0 3-2 4-2 4M28 17v4M42 17c0 3 2 4 2 4" stroke="#5eead4" stroke-width="1.4" stroke-linecap="round"/>
    </svg>`
  },

  // ==========================================
  // 4. MEBLE & WYPOSAŻENIE (12 obiektów)
  // ==========================================
  desk_single: {
    type: 'desk_single',
    category: 'furniture',
    name: 'Biurko Pojedyncze',
    width: 100,
    height: 60,
    color: '#64748b',
    isITAsset: false,
    resizable: true,
    defaultProps: { label: 'Biurko' },
    svg: `<svg viewBox="0 0 100 60" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="96" height="56" rx="5" fill="#181c24" stroke="#3f4a5e" stroke-width="2"/>
      <rect x="6" y="6" width="88" height="48" rx="3" fill="#12151b" stroke="#262e3d" stroke-width="1"/>
      <circle cx="86" cy="14" r="3" fill="#212733" stroke="#526079"/>
    </svg>`
  },

  desk_corner: {
    type: 'desk_corner',
    category: 'furniture',
    name: 'Biurko Narożne (L-Shape)',
    width: 120,
    height: 100,
    color: '#64748b',
    isITAsset: false,
    resizable: true,
    defaultProps: { label: 'Biurko L' },
    svg: `<svg viewBox="0 0 120 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M4 4H116V56H56V96H4V4Z" fill="#181c24" stroke="#3f4a5e" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="20" cy="20" r="3.5" fill="#212733" stroke="#526079"/>
    </svg>`
  },

  desk_bench_double: {
    type: 'desk_bench_double',
    category: 'furniture',
    name: 'Wyspa Podwójna (Bench 2-os.)',
    width: 110,
    height: 120,
    color: '#64748b',
    isITAsset: false,
    resizable: true,
    defaultProps: { label: 'Wyspa 2-os.' },
    svg: `<svg viewBox="0 0 110 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="106" height="116" rx="5" fill="#181c24" stroke="#3f4a5e" stroke-width="2"/>
      <line x1="4" y1="60" x2="106" y2="60" stroke="#10b981" stroke-width="2.8"/>
      <circle cx="95" cy="15" r="3" fill="#212733" stroke="#526079"/>
      <circle cx="95" cy="105" r="3" fill="#212733" stroke="#526079"/>
    </svg>`
  },

  desk_bench_quad: {
    type: 'desk_bench_quad',
    category: 'furniture',
    name: 'Wyspa Poczwórna (Bench 4-os.)',
    width: 210,
    height: 120,
    color: '#64748b',
    isITAsset: false,
    resizable: true,
    defaultProps: { label: 'Wyspa 4-os.' },
    svg: `<svg viewBox="0 0 210 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="206" height="116" rx="6" fill="#181c24" stroke="#3f4a5e" stroke-width="2"/>
      <line x1="4" y1="60" x2="206" y2="60" stroke="#10b981" stroke-width="3"/>
      <line x1="105" y1="4" x2="105" y2="116" stroke="#2f3747" stroke-width="2"/>
      <rect x="88" y="54" width="34" height="12" rx="3" fill="#12151b" stroke="#14b8a6" stroke-width="1.3"/>
    </svg>`
  },

  reception_desk: {
    type: 'reception_desk',
    category: 'furniture',
    name: 'Lada Recepcyjna',
    width: 150,
    height: 70,
    color: '#10b981',
    isITAsset: false,
    resizable: true,
    defaultProps: { label: 'Recepcja' },
    svg: `<svg viewBox="0 0 150 70" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M6 12Q75 -2 144 12V64H118V30Q75 20 32 30V64H6V12Z" fill="#181c24" stroke="#10b981" stroke-width="2"/>
      <path d="M12 18Q75 6 138 18" stroke="#34d399" stroke-opacity="0.5" stroke-width="2"/>
    </svg>`
  },

  conf_table: {
    type: 'conf_table',
    category: 'furniture',
    name: 'Stół Konferencyjny (8–10 os.)',
    width: 180,
    height: 90,
    color: '#14b8a6',
    isITAsset: false,
    resizable: true,
    defaultProps: { label: 'Stół Konferencyjny' },
    svg: `<svg viewBox="0 0 180 90" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="3" width="174" height="84" rx="22" fill="#181c24" stroke="#14b8a6" stroke-width="2"/>
      <rect x="68" y="34" width="44" height="22" rx="4" fill="#12151b" stroke="#2f3747" stroke-width="1.5"/>
      <circle cx="80" cy="45" r="2.2" fill="#10b981"/><circle cx="90" cy="45" r="2.2" fill="#14b8a6"/><circle cx="100" cy="45" r="2.2" fill="#f59e0b"/>
    </svg>`
  },

  round_table: {
    type: 'round_table',
    category: 'furniture',
    name: 'Stolik Okrągły Spotkań (4 os.)',
    width: 76,
    height: 76,
    color: '#64748b',
    isITAsset: false,
    resizable: true,
    defaultProps: { label: 'Stolik' },
    svg: `<svg viewBox="0 0 76 76" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="38" cy="38" r="34" fill="#181c24" stroke="#3f4a5e" stroke-width="2"/>
      <circle cx="38" cy="38" r="6" fill="#12151b" stroke="#526079"/>
    </svg>`
  },

  office_chair: {
    type: 'office_chair',
    category: 'furniture',
    name: 'Fotel Biurowy Obrotowy',
    width: 32,
    height: 32,
    color: '#475569',
    isITAsset: false,
    defaultProps: {},
    svg: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="6" y="8" width="20" height="18" rx="6" fill="#212733" stroke="#526079" stroke-width="1.5"/>
      <path d="M7 10Q16 4 25 10" stroke="#94a3b8" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M4 13v8M28 13v8" stroke="#64748b" stroke-width="2" stroke-linecap="round"/>
    </svg>`
  },

  sofa_lounge: {
    type: 'sofa_lounge',
    category: 'furniture',
    name: 'Sofa 3-osobowa (Chillout / Lobby)',
    width: 120,
    height: 52,
    color: '#8b5cf6',
    isITAsset: false,
    resizable: true,
    defaultProps: { label: 'Strefa Relaksu' },
    svg: `<svg viewBox="0 0 120 52" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="4" width="114" height="44" rx="8" fill="#181c24" stroke="#64748b" stroke-width="2"/>
      <rect x="3" y="4" width="114" height="12" rx="4" fill="#252c3b" stroke="#64748b" stroke-width="1.5"/>
      <rect x="3" y="12" width="12" height="36" rx="4" fill="#252c3b" stroke="#64748b" stroke-width="1.5"/>
      <rect x="105" y="12" width="12" height="36" rx="4" fill="#252c3b" stroke="#64748b" stroke-width="1.5"/>
      <line x1="45" y1="16" x2="45" y2="47" stroke="#334155" stroke-width="1.5"/>
      <line x1="75" y1="16" x2="75" y2="47" stroke="#334155" stroke-width="1.5"/>
    </svg>`
  },

  cabinet_storage: {
    type: 'cabinet_storage',
    category: 'furniture',
    name: 'Szafa Aktowa / Regał Biurowy',
    width: 80,
    height: 36,
    color: '#64748b',
    isITAsset: false,
    resizable: true,
    defaultProps: { label: 'Szafa aktowa' },
    svg: `<svg viewBox="0 0 80 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="76" height="32" rx="3" fill="#181c24" stroke="#475569" stroke-width="2"/>
      <line x1="40" y1="2" x2="40" y2="34" stroke="#475569" stroke-width="1.6"/>
      <line x1="35" y1="14" x2="35" y2="22" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round"/>
      <line x1="45" y1="14" x2="45" y2="22" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`
  },

  kitchenette: {
    type: 'kitchenette',
    category: 'furniture',
    name: 'Aneks Kuchenny / Ekspres',
    width: 140,
    height: 50,
    color: '#64748b',
    isITAsset: false,
    resizable: true,
    defaultProps: { label: 'Kuchnia' },
    svg: `<svg viewBox="0 0 140 50" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="136" height="46" rx="4" fill="#181c24" stroke="#475569" stroke-width="2"/>
      <rect x="14" y="10" width="34" height="30" rx="4" fill="#0b0e13" stroke="#64748b" stroke-width="1.5"/>
      <circle cx="31" cy="25" r="3" fill="#14b8a6"/>
      <rect x="64" y="10" width="26" height="28" rx="3" fill="#12151b" stroke="#f59e0b" stroke-width="1.4"/>
      <circle cx="114" cy="18" r="6" stroke="#64748b" stroke-width="1.5"/>
      <circle cx="114" cy="34" r="6" stroke="#64748b" stroke-width="1.5"/>
    </svg>`
  },

  plant_pot: {
    type: 'plant_pot',
    category: 'furniture',
    name: 'Roślina Biurowa w Donicy',
    width: 32,
    height: 32,
    color: '#10b981',
    isITAsset: false,
    defaultProps: {},
    svg: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="16" cy="16" r="13" fill="#12151b" stroke="#3f4a5e" stroke-width="1.8"/>
      <circle cx="16" cy="11" r="4.5" fill="#10b981" fill-opacity="0.85"/>
      <circle cx="11.5" cy="18" r="4.5" fill="#059669" fill-opacity="0.85"/>
      <circle cx="20.5" cy="18" r="4.5" fill="#14b8a6" fill-opacity="0.85"/>
      <circle cx="16" cy="16" r="2.2" fill="#a7f3d0"/>
    </svg>`
  },

  // ==========================================
  // 5. ARCHITEKTURA & PPOŻ (9 obiektów)
  // ==========================================
  wall: {
    type: 'wall',
    category: 'infrastructure',
    name: 'Ściana Murowana / Działowa',
    width: 160,
    height: 14,
    color: '#94a3b8',
    isITAsset: false,
    resizable: true,
    defaultProps: { thickness: 14 },
    svg: `<svg viewBox="0 0 160 14" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="1" width="158" height="12" rx="2" fill="#3a4354" stroke="#8b95a7" stroke-width="1.5"/>
      <line x1="6" y1="7" x2="154" y2="7" stroke="#ffffff" stroke-opacity="0.2"/>
    </svg>`
  },

  glass_wall: {
    type: 'glass_wall',
    category: 'infrastructure',
    name: 'Ścianka Szklana (Salka / Gabinet)',
    width: 160,
    height: 10,
    color: '#14b8a6',
    isITAsset: false,
    resizable: true,
    defaultProps: {},
    svg: `<svg viewBox="0 0 160 10" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="2" width="158" height="6" rx="1.5" fill="#0f3d3a" stroke="#2dd4bf" stroke-width="1.5"/>
      <line x1="40" y1="1" x2="40" y2="9" stroke="#5eead4" stroke-width="2"/>
      <line x1="80" y1="1" x2="80" y2="9" stroke="#5eead4" stroke-width="2"/>
      <line x1="120" y1="1" x2="120" y2="9" stroke="#5eead4" stroke-width="2"/>
    </svg>`
  },

  door: {
    type: 'door',
    category: 'infrastructure',
    name: 'Drzwi Pojedyncze (90 cm)',
    width: 44,
    height: 44,
    color: '#10b981',
    isITAsset: false,
    resizable: true,
    defaultProps: {},
    svg: `<svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M4 40A36 36 0 0 1 40 4" stroke="#10b981" stroke-width="1.6" stroke-dasharray="3 3"/>
      <line x1="4" y1="40" x2="4" y2="4" stroke="#e2e8f0" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="4" cy="40" r="3" fill="#10b981"/>
    </svg>`
  },

  door_double: {
    type: 'door_double',
    category: 'infrastructure',
    name: 'Drzwi Dwuskrzydłowe (160 cm)',
    width: 72,
    height: 40,
    color: '#10b981',
    isITAsset: false,
    resizable: true,
    defaultProps: {},
    svg: `<svg viewBox="0 0 72 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M4 36A32 32 0 0 1 36 4" stroke="#10b981" stroke-width="1.5" stroke-dasharray="3 3"/>
      <path d="M68 36A32 32 0 0 0 36 4" stroke="#10b981" stroke-width="1.5" stroke-dasharray="3 3"/>
      <line x1="4" y1="36" x2="4" y2="4" stroke="#e2e8f0" stroke-width="3" stroke-linecap="round"/>
      <line x1="68" y1="36" x2="68" y2="4" stroke="#e2e8f0" stroke-width="3" stroke-linecap="round"/>
    </svg>`
  },

  window_elem: {
    type: 'window_elem',
    category: 'infrastructure',
    name: 'Okno Elewacyjne',
    width: 120,
    height: 14,
    color: '#14b8a6',
    isITAsset: false,
    resizable: true,
    defaultProps: {},
    svg: `<svg viewBox="0 0 120 14" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="1" width="118" height="12" fill="#0f3d3a" stroke="#14b8a6" stroke-width="1.6"/>
      <line x1="2" y1="5.5" x2="118" y2="5.5" stroke="#99f6e4" stroke-width="1.2"/>
      <line x1="2" y1="8.5" x2="118" y2="8.5" stroke="#99f6e4" stroke-width="1.2"/>
    </svg>`
  },

  pillar_column: {
    type: 'pillar_column',
    category: 'infrastructure',
    name: 'Słup Konstrukcyjny (Żelbet)',
    width: 28,
    height: 28,
    color: '#94a3b8',
    isITAsset: false,
    resizable: true,
    defaultProps: {},
    svg: `<svg viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="24" height="24" rx="2" fill="#334155" stroke="#cbd5e1" stroke-width="2"/>
      <path d="M4 24L24 4M4 4l20 20" stroke="#94a3b8" stroke-width="1.2"/>
    </svg>`
  },

  stairs: {
    type: 'stairs',
    category: 'infrastructure',
    name: 'Klatka Schodowa',
    width: 110,
    height: 64,
    color: '#64748b',
    isITAsset: false,
    resizable: true,
    defaultProps: { label: 'Schody' },
    svg: `<svg viewBox="0 0 110 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="106" height="60" rx="3" fill="#141820" stroke="#64748b" stroke-width="2"/>
      <path d="M18 2v60M34 2v60M50 2v60M66 2v60M82 2v60M96 2v60" stroke="#475569" stroke-width="1.5"/>
      <path d="M12 32h78M78 23l12 9-12 9" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`
  },

  elevator: {
    type: 'elevator',
    category: 'infrastructure',
    name: 'Szyb Windowy / Winda',
    width: 72,
    height: 72,
    color: '#64748b',
    isITAsset: false,
    resizable: true,
    defaultProps: { label: 'Winda' },
    svg: `<svg viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="3" width="66" height="66" rx="4" fill="#12151b" stroke="#94a3b8" stroke-width="2.5"/>
      <rect x="10" y="10" width="52" height="52" rx="2" fill="#181c24" stroke="#475569" stroke-width="1.5"/>
      <path d="M10 10l52 52M62 10L10 62" stroke="#334155" stroke-width="1.2"/>
      <line x1="22" y1="69" x2="50" y2="69" stroke="#10b981" stroke-width="3.5"/>
    </svg>`
  },

  fire_extinguisher: {
    type: 'fire_extinguisher',
    category: 'infrastructure',
    name: 'Punkt PPOŻ / Hydrant / Gaśnica',
    width: 26,
    height: 26,
    color: '#f43f5e',
    isITAsset: false,
    defaultProps: { label: 'PPOŻ' },
    svg: `<svg viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="22" height="22" rx="4" fill="#4c0519" stroke="#f43f5e" stroke-width="1.8"/>
      <rect x="9.5" y="8" width="7" height="12" rx="2.5" fill="#f43f5e"/>
      <path d="M11 8V5h5M13 6.5h4" stroke="#fda4af" stroke-width="1.5" stroke-linecap="round"/>
    </svg>`
  },

  // ==========================================
  // 6. STREFY & NOTATKI (2 obiekty)
  // ==========================================
  zone: {
    type: 'zone',
    category: 'zones',
    name: 'Strefa / Dział Biura (z m²)',
    width: 240,
    height: 180,
    color: '#10b981',
    isITAsset: false,
    resizable: true,
    defaultProps: {
      label: 'Strefa / Dział',
      fillColor: 'rgba(16, 185, 129, 0.07)',
      borderColor: '#10b981'
    },
    svg: `<svg viewBox="0 0 240 180" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="232" height="172" rx="10" fill="rgba(16, 185, 129, 0.08)" stroke="#10b981" stroke-width="3" stroke-dasharray="9 6"/>
      <rect x="16" y="16" width="118" height="26" rx="6" fill="#059669"/>
      <text x="75" y="33" font-size="13" font-weight="bold" fill="#ffffff" text-anchor="middle" font-family="sans-serif">STREFA · m²</text>
    </svg>`
  },

  text_note: {
    type: 'text_note',
    category: 'zones',
    name: 'Notatka / Etykieta na Mapie',
    width: 160,
    height: 44,
    color: '#f59e0b',
    isITAsset: false,
    resizable: true,
    defaultProps: {
      label: 'Notatka techniczna',
      borderColor: '#f59e0b'
    },
    svg: `<svg viewBox="0 0 160 44" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="4" width="154" height="36" rx="7" fill="#181c24" stroke="#f59e0b" stroke-width="2.2"/>
      <line x1="14" y1="17" x2="110" y2="17" stroke="#fbbf24" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="14" y1="27" x2="76" y2="27" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
    </svg>`
  }
};

// Domyślny szablon startowy (Przykładowe nowoczesne biuro IT)
export const DEMO_OFFICE_TEMPLATE: {
  name?: string;
  gridSize?: number;
  width?: number;
  height?: number;
  elements: MapElement[];
  cables: Cable[];
} = {
  name: 'Główne Biuro IT (Piętro 1)',
  gridSize: 20,
  width: 1200,
  height: 800,
  elements: [
    // --- STREFY ---
    {
      id: 'zone_dev',
      type: 'zone',
      x: 60,
      y: 60,
      width: 560,
      height: 480,
      rotation: 0,
      props: { label: 'Open Space — Engineering', fillColor: 'rgba(20, 184, 166, 0.06)', borderColor: '#14b8a6' }
    },
    {
      id: 'zone_server',
      type: 'zone',
      x: 660,
      y: 60,
      width: 320,
      height: 280,
      rotation: 0,
      props: { label: 'Serwerownia (Strefa Chroniona)', fillColor: 'rgba(16, 185, 129, 0.08)', borderColor: '#10b981' }
    },
    {
      id: 'zone_conf',
      type: 'zone',
      x: 660,
      y: 380,
      width: 440,
      height: 320,
      rotation: 0,
      props: { label: 'Sala Konferencyjna „Apollo”', fillColor: 'rgba(245, 158, 11, 0.06)', borderColor: '#f59e0b' }
    },

    // --- ŚCIANY & ARCHITEKTURA ---
    { id: 'w1', type: 'wall', x: 50, y: 50, width: 950, height: 14, rotation: 0, props: {} },
    { id: 'w2', type: 'wall', x: 50, y: 50, width: 14, height: 680, rotation: 0, props: {} },
    { id: 'w3', type: 'wall', x: 50, y: 716, width: 1060, height: 14, rotation: 0, props: {} },
    { id: 'w4', type: 'wall', x: 990, y: 50, width: 14, height: 340, rotation: 0, props: {} },
    { id: 'w5', type: 'wall', x: 1100, y: 380, width: 14, height: 350, rotation: 0, props: {} },
    { id: 'w_srv_v', type: 'wall', x: 650, y: 50, width: 14, height: 290, rotation: 0, props: {} },
    { id: 'w_srv_h', type: 'wall', x: 650, y: 330, width: 350, height: 14, rotation: 0, props: {} },
    { id: 'gw_conf', type: 'glass_wall', x: 652, y: 380, width: 10, height: 336, rotation: 0, props: {} },

    { id: 'win1', type: 'window_elem', x: 160, y: 48, width: 140, height: 14, rotation: 0, props: {} },
    { id: 'win2', type: 'window_elem', x: 380, y: 48, width: 140, height: 14, rotation: 0, props: {} },
    { id: 'door_srv', type: 'door', x: 680, y: 330, width: 44, height: 44, rotation: 0, props: {} },
    { id: 'door_conf', type: 'door', x: 650, y: 420, width: 44, height: 44, rotation: 90, props: {} },

    // --- SERWEROWNIA ---
    {
      id: 'rack_main',
      type: 'server_rack',
      x: 700,
      y: 90,
      width: 54,
      height: 54,
      rotation: 0,
      props: {
        employee: 'Admin Team',
        department: 'Infrastruktura IT',
        model: 'Szafa RACK 42U — HP ProLiant DL380',
        cpuRam: '2× Xeon Gold / 512GB RAM / 24TB NVMe',
        serialNumber: 'SRV-MAIN-01',
        ipAddress: '192.168.1.10',
        macAddress: '00:50:56:A3:B1:01',
        switchPort: 'Port 1-2 (LACP 20G)',
        status: 'active'
      }
    },
    {
      id: 'fw_edge',
      type: 'router_firewall',
      x: 800,
      y: 155,
      width: 46,
      height: 32,
      rotation: 0,
      props: {
        employee: 'NetSec',
        department: 'Infrastruktura IT',
        model: 'FortiGate 100F UTM',
        cpuRam: 'Dual WAN Fiber 10G + VPN',
        serialNumber: 'FW-EDGE-01',
        ipAddress: '192.168.1.254',
        macAddress: '00:09:0F:AA:11:01',
        switchPort: 'SW-CORE-P47',
        status: 'active'
      }
    },
    {
      id: 'sw_core',
      type: 'network_switch',
      x: 800,
      y: 90,
      width: 50,
      height: 28,
      rotation: 0,
      props: {
        employee: 'Admin Team',
        department: 'Infrastruktura IT',
        model: 'Cisco Catalyst 9300 48P PoE+',
        cpuRam: '48× 1Gbps PoE + 4× 10G SFP+',
        serialNumber: 'SW-CORE-01',
        ipAddress: '192.168.1.1',
        macAddress: '00:1E:F7:88:99:00',
        switchPort: 'Uplink Fiber 10Gbps',
        status: 'active'
      }
    },
    {
      id: 'ups_rack',
      type: 'ups_battery',
      x: 700,
      y: 190,
      width: 28,
      height: 36,
      rotation: 0,
      props: {
        employee: 'Infrastruktura',
        department: 'Serwerownia',
        model: 'APC Smart-UPS RT 3000VA',
        cpuRam: '2700W / Podtrzymanie 45 min',
        serialNumber: 'UPS-SRV-01',
        ipAddress: '192.168.1.250',
        macAddress: '00:C0:B7:12:34:56',
        switchPort: 'SW-CORE-P46',
        status: 'active'
      }
    },
    {
      id: 'ac_srv',
      type: 'ac_unit',
      x: 880,
      y: 80,
      width: 56,
      height: 22,
      rotation: 0,
      props: {
        employee: 'Chłodzenie Serwerowni',
        department: 'HVAC',
        model: 'Mitsubishi Precyzyjny 5.0 kW',
        cpuRam: '19.0°C Auto-Redundancja',
        serialNumber: 'AC-SRV-01',
        ipAddress: '192.168.1.245',
        macAddress: '',
        switchPort: 'Modbus IP',
        status: 'active'
      }
    },

    // --- STANOWISKA PROGRAMISTÓW ---
    { id: 'desk_b1', type: 'desk_bench_double', x: 100, y: 120, width: 110, height: 120, rotation: 0, props: { label: 'Wyspa DEV 1' } },
    { id: 'chair1_a', type: 'office_chair', x: 139, y: 82, width: 32, height: 32, rotation: 0, props: {} },
    { id: 'chair1_b', type: 'office_chair', x: 139, y: 246, width: 32, height: 32, rotation: 180, props: {} },
    {
      id: 'pc_dev_01',
      type: 'dual_monitor',
      x: 123,
      y: 130,
      width: 64,
      height: 38,
      rotation: 0,
      props: {
        employee: 'Jan Kowalski',
        department: 'Senior Frontend Dev',
        model: 'Dell Precision 3660 + 2× U2723QE 4K',
        cpuRam: 'i9-13900K / 64GB DDR5 / 2TB NVMe',
        serialNumber: 'PC-DEV-01',
        ipAddress: '192.168.1.101',
        macAddress: 'E8:6A:64:11:22:33',
        switchPort: 'SW-CORE-P01',
        status: 'active'
      }
    },
    {
      id: 'pc_dev_02',
      type: 'laptop',
      x: 133,
      y: 190,
      width: 44,
      height: 36,
      rotation: 0,
      props: {
        employee: 'Anna Nowak',
        department: 'UX/UI Designer',
        model: 'MacBook Pro 16" M3 Max + Studio Display',
        cpuRam: 'M3 Max / 48GB / 1TB SSD',
        serialNumber: 'MAC-UX-02',
        ipAddress: '192.168.1.102',
        macAddress: 'F0:18:98:AA:BB:CC',
        switchPort: 'SW-CORE-P02',
        status: 'active'
      }
    },

    { id: 'desk_b2', type: 'desk_bench_double', x: 300, y: 120, width: 110, height: 120, rotation: 0, props: { label: 'Wyspa DEV 2' } },
    { id: 'chair2_a', type: 'office_chair', x: 339, y: 82, width: 32, height: 32, rotation: 0, props: {} },
    { id: 'chair2_b', type: 'office_chair', x: 339, y: 246, width: 32, height: 32, rotation: 180, props: {} },
    {
      id: 'pc_dev_03',
      type: 'pc_workstation',
      x: 330,
      y: 130,
      width: 48,
      height: 44,
      rotation: 0,
      props: {
        employee: 'Piotr Wiśniewski',
        department: 'Backend Tech Lead',
        model: 'ThinkStation P3 Tower + 34" Curved',
        cpuRam: 'i7-13700 / 32GB / 2TB NVMe',
        serialNumber: 'PC-DEV-03',
        ipAddress: '192.168.1.103',
        macAddress: 'D4:5D:64:99:88:77',
        switchPort: 'SW-CORE-P03',
        status: 'active'
      }
    },
    {
      id: 'pc_dev_04',
      type: 'pc_workstation',
      x: 330,
      y: 185,
      width: 48,
      height: 44,
      rotation: 0,
      props: {
        employee: 'Magdalena Kaczmarek',
        department: 'QA & DevOps Engineer',
        model: 'HP Z2 Mini G9 Workstation',
        cpuRam: 'i7-12700K / 64GB / 1TB SSD',
        serialNumber: 'PC-QA-04',
        ipAddress: '192.168.1.104',
        macAddress: 'A4:BB:6D:77:88:99',
        switchPort: 'SW-CORE-P05',
        status: 'active'
      }
    },

    // --- PERYFERIA & KOMUNIKACJA ---
    {
      id: 'prn_central',
      type: 'printer',
      x: 500,
      y: 140,
      width: 46,
      height: 44,
      rotation: 0,
      props: {
        employee: 'Współdzielona (Piętro 1)',
        department: 'Administracja & Dev',
        model: 'Canon imageRUNNER C3830i',
        cpuRam: 'Kolor A3/A4, Duplex, LAN',
        serialNumber: 'PRN-CANON-01',
        ipAddress: '192.168.1.200',
        macAddress: '00:1B:A9:74:32:11',
        switchPort: 'SW-CORE-P24',
        status: 'active'
      }
    },
    {
      id: 'ap_openspace',
      type: 'wifi_ap',
      x: 280,
      y: 320,
      width: 34,
      height: 34,
      rotation: 0,
      props: {
        employee: 'Dostęp Ogólny & Goście',
        department: 'Sieć Bezprzewodowa',
        model: 'Ubiquiti UniFi U6 Enterprise',
        cpuRam: 'Wi-Fi 6E PoE+',
        serialNumber: 'AP-WIFI6-01',
        ipAddress: '192.168.1.20',
        macAddress: '74:83:C2:FF:EE:DD',
        switchPort: 'SW-CORE-P48 (PoE+)',
        status: 'active'
      }
    },

    // --- SALA KONFERENCYJNA ---
    { id: 'conf_tbl_apollo', type: 'conf_table', x: 740, y: 470, width: 180, height: 90, rotation: 0, props: { label: 'Stół Apollo' } },
    { id: 'chair_c1', type: 'office_chair', x: 770, y: 425, width: 32, height: 32, rotation: 0, props: {} },
    { id: 'chair_c2', type: 'office_chair', x: 820, y: 425, width: 32, height: 32, rotation: 0, props: {} },
    { id: 'chair_c3', type: 'office_chair', x: 870, y: 425, width: 32, height: 32, rotation: 0, props: {} },
    { id: 'chair_c4', type: 'office_chair', x: 770, y: 570, width: 32, height: 32, rotation: 180, props: {} },
    { id: 'chair_c5', type: 'office_chair', x: 820, y: 570, width: 32, height: 32, rotation: 180, props: {} },
    { id: 'chair_c6', type: 'office_chair', x: 870, y: 570, width: 32, height: 32, rotation: 180, props: {} },
    {
      id: 'conf_tv',
      type: 'tv_display',
      x: 1020,
      y: 482,
      width: 66,
      height: 20,
      rotation: 90,
      props: {
        employee: 'Wideokonferencje Apollo',
        department: 'Sala Apollo',
        model: 'Sony BRAVIA 75" + Logitech Rally Bar',
        cpuRam: 'Kamera 4K AI + 6× mikrofon',
        serialNumber: 'VC-APOLLO-01',
        ipAddress: '192.168.1.150',
        macAddress: '00:04:F2:99:11:22',
        switchPort: 'SW-CORE-P15',
        status: 'active'
      }
    }
  ],
  cables: [
    { id: 'c0', fromId: 'fw_edge', toId: 'sw_core', type: 'fiber', color: '#a855f7', label: 'WAN Uplink 10G' },
    { id: 'c1', fromId: 'sw_core', toId: 'rack_main', type: 'fiber', color: '#a855f7', label: 'Fiber 20G Trunk' },
    { id: 'c2', fromId: 'sw_core', toId: 'ups_rack', type: 'lan', color: '#14b8a6', label: 'Zarządzanie UPS' },
    { id: 'c3', fromId: 'sw_core', toId: 'ap_openspace', type: 'lan', color: '#14b8a6', label: 'PoE+ AP Wi-Fi' },
    { id: 'c4', fromId: 'sw_core', toId: 'prn_central', type: 'lan', color: '#14b8a6', label: 'LAN Drukarka' },
    { id: 'c5', fromId: 'sw_core', toId: 'pc_dev_01', type: 'lan', color: '#14b8a6', label: 'Gniazdo DEV 1' },
    { id: 'c6', fromId: 'sw_core', toId: 'pc_dev_03', type: 'lan', color: '#14b8a6', label: 'Gniazdo DEV 3' },
    { id: 'c7', fromId: 'sw_core', toId: 'conf_tv', type: 'lan', color: '#14b8a6', label: 'LAN Konferencja' }
  ]
};
