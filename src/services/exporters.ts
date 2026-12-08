import { ASSET_DEFINITIONS, CABLE_TYPES, DEVICE_STATUSES } from '../data/assets';
import type { OfficeCanvas } from '../engine/OfficeCanvas';
import type { Cable, MapElement } from '../types/map';

export function exportMapToJSON(roomName: string, elements: MapElement[], cables: Cable[]) {
  const projectData = {
    version: '2.1',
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
    `Wygenerowano: ${new Date().toLocaleString('pl-PL')} | Sprzęt IT: ${itCount} szt. | Połączenia: ${canvas.cables.length}`,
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

/**
 * Pomocnik budujący natywny wielostronicowy plik PDF 1.4 (A4 Landscape: 841.89 × 595.28 pt)
 * ze strumieni JPEG (/DCTDecode) bez zewnętrznych bibliotek i z pełną obsługą polskich znaków.
 */
function buildPdfFromJpegPages(pages: Array<{ bytes: Uint8Array; width: number; height: number }>): Blob {
  const pageW = 841.89;
  const pageH = 595.28;
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // indeks 0 dla free object
  let length = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    length += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    length += b.length;
  };
  const startObj = (id: number) => {
    offsets[id] = length;
    pushStr(`${id} 0 obj\n`);
  };
  const endObj = () => pushStr('\nendobj\n');

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // Obiekty:
  // 1 = Catalog, 2 = Pages, a dla każdej strony i (0..N-1):
  // imgId = 3 + i*3, contentId = 4 + i*3, pageId = 5 + i*3
  const pageIds = pages.map((_, i) => 5 + i * 3);

  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>');
  endObj();

  startObj(2);
  pushStr(`<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>`);
  endObj();

  pages.forEach((p, i) => {
    const imgId = 3 + i * 3;
    const contentId = 4 + i * 3;
    const pageId = 5 + i * 3;

    startObj(imgId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`
    );
    pushBytes(p.bytes);
    pushStr('\nendstream');
    endObj();

    const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ`;
    const contentBytes = encoder.encode(contentStream);
    startObj(contentId);
    pushStr(`<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('\nendstream');
    endObj();

    startObj(pageId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    endObj();
  });

  const totalObjs = 2 + pages.length * 3;
  const xrefPos = length;
  pushStr(`xref\n0 ${totalObjs + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id <= totalObjs; id++) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/**
 * Generuje wielostronicowy raport PDF A4 Poziomo:
 * - Strona 1: Arkusz architektoniczny z rzutem piętra, legendą i tabliczką rysunkową
 * - Strona 2+: Tabela ewidencji urządzeń IT na tym piętrze
 */
export function exportMapToPDF(canvas: OfficeCanvas, roomName: string) {
  if (canvas.elements.length === 0) {
    alert('Brak elementów na mapie do wygenerowania raportu PDF.');
    return;
  }

  const W = 2339; // A4 Landscape @ 200 DPI (wysoka ostrość druku)
  const H = 1654;
  const itAssets = canvas.elements.filter((e) => ASSET_DEFINITIONS[e.type]?.isITAsset);
  const rowsPerPage = 20;
  const tablePagesCount = itAssets.length > 0 ? Math.ceil(itAssets.length / rowsPerPage) : 0;
  const totalPages = 1 + tablePagesCount;
  const dateStr = new Date().toLocaleString('pl-PL');

  const renderedPages: Array<{ bytes: Uint8Array; width: number; height: number }> = [];

  // --- STRONA 1: ARKUSZ ARCHITEKTONICZNY RZUTU ---
  {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;

    // Jasne tło papieru technicznego (czytelny wydruk)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // Ramka arkusza CAD
    const margin = 44;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.strokeRect(margin, margin, W - margin * 2, H - margin * 2);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.strokeRect(margin + 8, margin + 8, W - margin * 2 - 16, H - margin * 2 - 16);

    // Obszar rysunku mapy (nad dolnym paskiem legendy/tabliczki)
    const footerH = 190;
    const mapBox = {
      x: margin + 20,
      y: margin + 20,
      w: W - margin * 2 - 40,
      h: H - margin * 2 - footerH - 30
    };

    ctx.fillStyle = '#f6f7f5';
    ctx.fillRect(mapBox.x, mapBox.y, mapBox.w, mapBox.h);
    ctx.strokeStyle = '#d1d5db';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mapBox.x, mapBox.y, mapBox.w, mapBox.h);

    // Wylicz granice obiektów i dopasuj skalę do mapBox
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    canvas.elements.forEach((el) => {
      minX = Math.min(minX, el.x);
      minY = Math.min(minY, el.y);
      maxX = Math.max(maxX, el.x + el.width);
      maxY = Math.max(maxY, el.y + el.height);
    });
    const pad = 55;
    minX -= pad; minY -= pad; maxX += pad; maxY += pad;
    const contentW = Math.max(200, maxX - minX);
    const contentH = Math.max(150, maxY - minY);
    const fitScale = Math.min(mapBox.w / contentW, mapBox.h / contentH);

    // Tymczasowo wymuś jasny styl renderowania dla czystego wydruku PDF
    const hadLight = document.body.classList.contains('light-theme');
    if (!hadLight) document.body.classList.add('light-theme');
    const prevScale = canvas.scale;
    canvas.scale = 1; // pełna szczegółowość etykiet

    ctx.save();
    ctx.beginPath();
    ctx.rect(mapBox.x, mapBox.y, mapBox.w, mapBox.h);
    ctx.clip();

    const offsetX = mapBox.x + (mapBox.w - contentW * fitScale) / 2 - minX * fitScale;
    const offsetY = mapBox.y + (mapBox.h - contentH * fitScale) / 2 - minY * fitScale;
    ctx.translate(offsetX, offsetY);
    ctx.scale(fitScale, fitScale);

    // Delikatna siatka techniczna na wydruku
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.05)';
    ctx.lineWidth = 1 / fitScale;
    for (let gx = Math.floor(minX / 100) * 100; gx <= maxX; gx += 100) {
      ctx.beginPath(); ctx.moveTo(gx, minY); ctx.lineTo(gx, maxY); ctx.stroke();
    }
    for (let gy = Math.floor(minY / 100) * 100; gy <= maxY; gy += 100) {
      ctx.beginPath(); ctx.moveTo(minX, gy); ctx.lineTo(maxX, gy); ctx.stroke();
    }

    canvas.elements.filter((e) => e.type === 'zone').forEach((el) => canvas.renderZone(ctx, el, true));
    canvas.elements.filter((e) => canvas.isArchitectural(e.type)).forEach((el) => canvas.renderElement(ctx, el));
    canvas.elements
      .filter((e) => e.type !== 'zone' && !canvas.isArchitectural(e.type) && !ASSET_DEFINITIONS[e.type]?.isITAsset)
      .forEach((el) => canvas.renderElement(ctx, el));
    canvas.renderCables(ctx);
    canvas.elements.filter((e) => ASSET_DEFINITIONS[e.type]?.isITAsset).forEach((el) => canvas.renderElement(ctx, el));

    ctx.restore();
    canvas.scale = prevScale;
    if (!hadLight) document.body.classList.remove('light-theme');

    // --- DOLNY PASEK: LEGENDA + TABLICZKA RYSUNKOWA ---
    const footY = H - margin - footerH;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(margin + 8, footY);
    ctx.lineTo(W - margin - 8, footY);
    ctx.stroke();

    // Legenda kabli i statusów (lewa część stopki)
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px "Space Grotesk", sans-serif';
    ctx.fillText('LEGENDA OZNACZEŃ', margin + 28, footY + 38);

    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    Object.values(CABLE_TYPES).forEach((ct, idx) => {
      const lx = margin + 28 + (idx % 2) * 310;
      const ly = footY + 74 + Math.floor(idx / 2) * 38;
      ctx.strokeStyle = ct.color;
      ctx.lineWidth = 5;
      if (ct.dash.length) ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 38, ly); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#334155';
      ctx.fillText(ct.name, lx + 50, ly + 6);
    });

    Object.values(DEVICE_STATUSES).forEach((st, idx) => {
      const lx = margin + 680 + (idx % 2) * 260;
      const ly = footY + 74 + Math.floor(idx / 2) * 38;
      ctx.fillStyle = st.color;
      ctx.beginPath(); ctx.arc(lx + 8, ly, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.fillText(st.name, lx + 26, ly + 6);
    });

    // Tabliczka rysunkowa (prawa część stopki)
    const tbX = W - margin - 720;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(tbX, footY); ctx.lineTo(tbX, H - margin - 8); ctx.stroke();

    ctx.fillStyle = '#0d9488';
    ctx.font = 'bold 18px "Space Grotesk", sans-serif';
    ctx.fillText('OFFICE IT MAPS — DOKUMENTACJA TECHNICZNA', tbX + 24, footY + 38);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px "Space Grotesk", sans-serif';
    ctx.fillText(roomName.slice(0, 38), tbX + 24, footY + 80);

    ctx.fillStyle = '#475569';
    ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `Urządzenia IT: ${itAssets.length} szt.   |   Połączenia kablowe: ${canvas.cables.length}   |   Skala siatki: 0.5 m`,
      tbX + 24,
      footY + 118
    );
    ctx.fillText(`Data wygenerowania: ${dateStr}   |   Arkusz 1 / ${totalPages}`, tbX + 24, footY + 150);

    renderedPages.push({
      bytes: dataUrlToBytes(c.toDataURL('image/jpeg', 0.94)),
      width: W,
      height: H
    });
  }

  // --- STRONY 2+: TABELA EWIDENCJI SPRZĘTU IT ---
  for (let pIdx = 0; pIdx < tablePagesCount; pIdx++) {
    const slice = itAssets.slice(pIdx * rowsPerPage, (pIdx + 1) * rowsPerPage);
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    const margin = 48;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(margin, margin, W - margin * 2, H - margin * 2);

    // Nagłówek strony tabeli
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px "Space Grotesk", sans-serif';
    ctx.fillText(`Ewidencja Sprzętu IT — ${roomName}`, margin + 28, margin + 52);

    ctx.fillStyle = '#64748b';
    ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `Data: ${dateStr}   |   Łącznie urządzeń na piętrze: ${itAssets.length}   |   Arkusz ${pIdx + 2} / ${totalPages}`,
      margin + 28,
      margin + 82
    );

    // Kolumny tabeli
    const cols = [
      { title: 'Lp.', x: margin + 28, w: 60 },
      { title: 'Typ urządzenia', x: margin + 95, w: 280 },
      { title: 'Pracownik / Użytkownik', x: margin + 385, w: 300 },
      { title: 'Dział', x: margin + 695, w: 230 },
      { title: 'Model i specyfikacja', x: margin + 935, w: 500 },
      { title: 'Nr Seryjny', x: margin + 1445, w: 210 },
      { title: 'Adres IP', x: margin + 1665, w: 210 },
      { title: 'Port', x: margin + 1885, w: 170 },
      { title: 'Status', x: margin + 2065, w: 180 }
    ];

    const tableTop = margin + 112;
    const rowH = 66;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(margin + 16, tableTop, W - margin * 2 - 32, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px "Plus Jakarta Sans", sans-serif';
    cols.forEach((col) => ctx.fillText(col.title, col.x, tableTop + 30));

    slice.forEach((el, idx) => {
      const ry = tableTop + 48 + idx * rowH;
      if (idx % 2 === 1) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(margin + 16, ry, W - margin * 2 - 32, rowH);
      }
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(margin + 16, ry + rowH);
      ctx.lineTo(W - margin - 16, ry + rowH);
      ctx.stroke();

      const def = ASSET_DEFINITIONS[el.type];
      const p = el.props || {};
      const st = (p.status && DEVICE_STATUSES[p.status]) || DEVICE_STATUSES.active;
      const num = pIdx * rowsPerPage + idx + 1;

      const cells = [
        String(num),
        def?.name || el.type,
        String(p.employee || '—'),
        String(p.department || '—'),
        `${p.model || '—'}${p.cpuRam ? ` (${p.cpuRam})` : ''}`,
        String(p.serialNumber || '—'),
        String(p.ipAddress || '—'),
        String(p.switchPort || '—')
      ];

      ctx.fillStyle = '#1e293b';
      ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
      cells.forEach((text, cIdx) => {
        const col = cols[cIdx];
        ctx.save();
        ctx.beginPath();
        ctx.rect(col.x, ry, col.w - 8, rowH);
        ctx.clip();
        if (cIdx === 5 || cIdx === 6 || cIdx === 7) {
          ctx.font = '500 14px "JetBrains Mono", monospace';
        } else {
          ctx.font = cIdx === 2 ? '600 15px "Plus Jakarta Sans", sans-serif' : '500 15px "Plus Jakarta Sans", sans-serif';
        }
        ctx.fillText(text, col.x, ry + 40);
        ctx.restore();
      });

      // Status pill
      const stCol = cols[8];
      ctx.fillStyle = st.color;
      ctx.beginPath();
      ctx.arc(stCol.x + 8, ry + 35, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(st.name, stCol.x + 22, ry + 40);
    });

    renderedPages.push({
      bytes: dataUrlToBytes(c.toDataURL('image/jpeg', 0.94)),
      width: W,
      height: H
    });
  }

  const pdfBlob = buildPdfFromJpegPages(renderedPages);
  const url = URL.createObjectURL(pdfBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `raport-rzut-it-${roomName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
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
