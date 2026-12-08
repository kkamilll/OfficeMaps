export type AssetCategoryId =
  | 'it_workstation'
  | 'it_network'
  | 'it_peripherals'
  | 'furniture'
  | 'infrastructure'
  | 'zones';

export type DeviceStatusId = 'active' | 'repair' | 'spare' | 'decommissioned';
export type CableTypeId = 'lan' | 'fiber' | 'power' | 'hdmi';
export type MapToolId = 'select' | 'pan' | 'wall' | 'room' | 'cable';
export type CableRoutingMode = 'orthogonal' | 'curved';
export type AlignDirection = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

export interface AssetCategory {
  id: AssetCategoryId;
  name: string;
  icon: string;
}

export interface DeviceStatus {
  id: DeviceStatusId;
  name: string;
  color: string;
  bg: string;
}

export interface CableTypeDef {
  id: CableTypeId;
  name: string;
  color: string;
  dash: number[];
}

export interface ElementProps {
  employee?: string;
  department?: string;
  model?: string;
  cpuRam?: string;
  serialNumber?: string;
  ipAddress?: string;
  macAddress?: string;
  switchPort?: string;
  status?: DeviceStatusId;
  label?: string;
  borderColor?: string;
  fillColor?: string;
  [key: string]: string | number | boolean | null | undefined;
}

export interface AssetDefinition {
  type: string;
  category: AssetCategoryId;
  name: string;
  width: number;
  height: number;
  color: string;
  isITAsset?: boolean;
  resizable?: boolean;
  defaultProps?: ElementProps;
  svg: string;
}

export interface MapElement {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  locked?: boolean;
  props: ElementProps;
}

export interface Cable {
  id: string;
  fromId: string;
  toId: string;
  type: CableTypeId;
  color: string;
  label?: string;
}

export interface Room {
  id: string;
  name: string;
}

export interface RoomStatePayload {
  elements: MapElement[];
  cables: Cable[];
  panX?: number;
  panY?: number;
  scale?: number;
}

export type UserRole = 'admin' | 'editor' | 'viewer';

export interface AuthUser {
  id: number;
  username: string;
  role: UserRole;
}

export interface ManagedUser {
  id: number;
  username: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthSessionState {
  authenticated: boolean;
  needsSetup: boolean;
  user: AuthUser | null;
  csrfToken: string | null;
}

export interface ViewState {
  scale: number;
  panX: number;
  panY: number;
  mouseX: number;
  mouseY: number;
}

export interface ContextMenuPayload {
  clientX: number;
  clientY: number;
  worldX: number;
  worldY: number;
  element: MapElement | null;
  cable: Cable | null;
}

export interface FloorPreviewItem {
  t: string;
  x: number;
  y: number;
  w: number;
  h: number;
  c?: string;
  s?: string;
}

export interface FloorSummary {
  id: string;
  buildingId: string;
  name: string;
  floorNumber: number;
  description: string;
  updatedAt: string;
  stats: {
    elements: number;
    itAssets: number;
    active: number;
    repair: number;
    cables: number;
  };
  preview: FloorPreviewItem[];
}

export interface BuildingWithFloors {
  id: string;
  name: string;
  address: string;
  description: string;
  updatedAt: string;
  floors: FloorSummary[];
}

export interface OverviewResponse {
  summary: {
    buildings: number;
    floors: number;
    itAssets: number;
    active: number;
    repair: number;
    cables: number;
  };
  buildings: BuildingWithFloors[];
}

export interface GlobalSearchResult {
  elementId: string;
  type: string;
  employee: string;
  model: string;
  ipAddress: string;
  serialNumber: string;
  status: DeviceStatusId;
  roomId: string;
  roomName: string;
  floorNumber: number;
  buildingName: string;
}
