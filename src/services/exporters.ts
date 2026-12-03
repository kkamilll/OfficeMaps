import { ASSET_DEFINITIONS, DEVICE_STATUSES } from '../data/assets';
import type { OfficeCanvas } from '../engine/OfficeCanvas';
import type { Cable, MapElement } from '../types/map';

export function exportMapToJSON(roomName: string, elements: MapElement[], cables: Cable[]) {
  const projectData = {
    version: '2.0',
    roomName,
    exportedAt: new Date().toISOString(),
    elements,
    cables
  };
  const blob = new Blob([JSON.stringify(projectData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `office-it-map-${roomName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importMapFromJSON(file: File): Promise<{ elements: MapElement[]; cables: Cable[] }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(String(e.target?.result || '{}'));
        if (!Array.isArray(data.elements)) {
          reject(new Error('Nieprawidłowy format pliku JSON.'));
          return;
        }
        resolve({
          elements: data.elements,
          cables: Array.isArray(data.cables) ? data.cables : []
        });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Nie udało się odczytać pliku.'));
    reader.readAsText(file);
  });
}

export function exportMapToPNG(canvas: OfficeCanvas, roomName: string, isLight: boolean) {
  if (canvas.elements.length === 0) {
    alert('Brak elementów na mapie do wyeksportowania.');
    return;
  }

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  canvas.elements.forEach((el) => {
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + el.width);
    maxY = Math.max(maxY, el.y + el.height);
  });

  const padding = 64;
  minX -= padding;
  minY -= padding;
  maxX += padding;
  maxY += padding;

  const width = Math.max(800, maxX - minX);
  const height = Math.max(600, maxY - minY);

  const offCanvas = document.createElement('canvas');
  const dpr = 2;
  offCanvas.width = width * dpr;
  offCanvas.height = (height + 70) * dpr;
  const ctx = offCanvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);

  ctx.fillStyle = isLight ? '#f4f5f2' : '#090a0d';
  ctx.fillRect(0, 0, width, height + 70);

  ctx.fillStyle = isLight ? '#14181f' : '#f3f5f8';
  ctx.font = 'bold 18px "Space Grotesk", Inter, sans-serif';
  ctx.fillText(roomName, 30, 36);

  const itCount = canvas.elements.filter((e) => ASSET_DEFINITIONS[e.type]?.isITAsset).length;
  ctx.fillStyle = isLight ? '#4b5563' : '#9ba3b4';
  ctx.font = '12px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(
    `Wygenerowano: ${new Date().toLocaleString('pl-PL')} | Sprzęt IT: ${itCount} szt.`,
    30,
    56
  );

  ctx.save();
  ctx.translate(-minX, -minY + 70);

  canvas.elements.filter((e) => e.type === 'zone').forEach((el) => canvas.renderZone(ctx, el, isLight));
  canvas.elements.filter((e) => canvas.isArchitectural(e.type)).forEach((el) => canvas.renderElement(ctx, el));
  canvas.elements
    .filter((e) => e.type !== 'zone' && !canvas.isArchitectural(e.type) && !ASSET_DEFINITIONS[e.type]?.isITAsset)
    .forEach((el) => canvas.renderElement(ctx, el));
  canvas.renderCables(ctx);
  canvas.elements.filter((e) => ASSET_DEFINITIONS[e.type]?.isITAsset).forEach((el) => canvas.renderElement(ctx, el));

  ctx.restore();

  const link = document.createElement('a');
  link.download = `plan-biura-it-${Date.now()}.png`;
  link.href = offCanvas.toDataURL('image/png');
  link.click();
}

export function exportInventoryToCSV(elements: MapElement[]) {
  const itAssets = elements.filter((e) => ASSET_DEFINITIONS[e.type]?.isITAsset);
  if (itAssets.length === 0) {
    alert('Brak sprzętu komputerowego na mapie do wyeksportowania.');
    return;
  }

  const headers = [
    'ID Elementu',
    'Typ Urządzenia',
    'Przypisany Pracownik / Stanowisko',
    'Dział / Pokój',
    'Model i Specyfikacja',
    'Numer Seryjny / Kod Inwentarzowy',
    'Adres IP',
    'Adres MAC',
    'Port Switcha / Gniazdo',
    'Status',
    'Pozycja X',
    'Pozycja Y'
  ];

  // Ochrona przed CSV Formula Injection (=, +, -, @ na początku komórki)
  const safeCsvCell = (val: unknown) => {
    let str = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(str)) {
      str = "'" + str;
    }
    return `"${str.replace(/"/g, '""')}"`;
  };

  const rows = itAssets.map((el) => {
    const def = ASSET_DEFINITIONS[el.type];
    const p = el.props || {};
    const statusInfo = p.status ? DEVICE_STATUSES[p.status] : DEVICE_STATUSES.active;
    const modelSpec = `${p.model || ''}${p.cpuRam ? ` (${p.cpuRam})` : ''}`;

    return [
      safeCsvCell(el.id),
      safeCsvCell(def?.name || el.type),
      safeCsvCell(p.employee || ''),
      safeCsvCell(p.department || ''),
      safeCsvCell(modelSpec),
      safeCsvCell(p.serialNumber || ''),
      safeCsvCell(p.ipAddress || ''),
      safeCsvCell(p.macAddress || ''),
      safeCsvCell(p.switchPort || ''),
      safeCsvCell(statusInfo?.name || 'Aktywny'),
      el.x,
      el.y
    ].join(';');
  });

  const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ewidencja-sprzetu-it-${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
