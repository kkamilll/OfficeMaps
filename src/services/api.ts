import type {
  AuthSessionState,
  BuildingWithFloors,
  GlobalSearchResult,
  ManagedUser,
  OverviewResponse,
  Room,
  RoomStatePayload,
  UserRole
} from '../types/map';

class ApiClient {
  private csrfToken: string | null = null;

  setCsrfToken(token: string | null) {
    this.csrfToken = token;
  }

  private async request<T>(url: string, options: RequestInit = {}): Promise<T> {
    const headers = new Headers(options.headers);
    if (options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const method = (options.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD' && this.csrfToken) {
      headers.set('X-CSRF-Token', this.csrfToken);
    }

    const res = await fetch(url, {
      ...options,
      headers,
      credentials: 'include'
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Błąd serwera (${res.status})`);
    }
    return data as T;
  }

  async getAuthMe(): Promise<AuthSessionState> {
    const data = await this.request<AuthSessionState>('/api/auth/me');
    this.setCsrfToken(data.csrfToken);
    return data;
  }

  async setupAdmin(username: string, password: string): Promise<AuthSessionState> {
    const data = await this.request<AuthSessionState>('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    this.setCsrfToken(data.csrfToken);
    return data;
  }

  async login(username: string, password: string): Promise<AuthSessionState> {
    const data = await this.request<AuthSessionState>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    this.setCsrfToken(data.csrfToken);
    return data;
  }

  async logout(): Promise<void> {
    await this.request('/api/auth/logout', { method: 'POST' });
    this.setCsrfToken(null);
  }

  async changeOwnPassword(currentPassword: string, newPassword: string): Promise<void> {
    await this.request('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword })
    });
  }

  async getUsers(): Promise<ManagedUser[]> {
    const data = await this.request<{ users: ManagedUser[] }>('/api/users');
    return data.users;
  }

  async createUser(payload: { username: string; password: string; role: UserRole }): Promise<ManagedUser> {
    return this.request<ManagedUser>('/api/users', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async updateUser(id: number, payload: { role?: UserRole; password?: string }): Promise<void> {
    await this.request(`/api/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  }

  async deleteUser(id: number): Promise<void> {
    await this.request(`/api/users/${id}`, { method: 'DELETE' });
  }

  async getOverview(): Promise<OverviewResponse> {
    return this.request<OverviewResponse>('/api/overview');
  }

  async searchGlobal(query: string): Promise<GlobalSearchResult[]> {
    const data = await this.request<{ results: GlobalSearchResult[] }>(
      `/api/search?q=${encodeURIComponent(query)}`
    );
    return data.results;
  }

  async createBuilding(payload: { name: string; address?: string; description?: string }): Promise<BuildingWithFloors> {
    return this.request<BuildingWithFloors>('/api/buildings', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async updateBuilding(id: string, payload: { name?: string; address?: string; description?: string }): Promise<void> {
    await this.request(`/api/buildings/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  }

  async deleteBuilding(id: string): Promise<void> {
    await this.request(`/api/buildings/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  async createFloor(payload: {
    buildingId: string;
    name: string;
    floorNumber: number;
    description?: string;
    template?: 'empty' | 'demo' | 'clone';
    cloneFromRoomId?: string;
  }): Promise<{ id: string; name: string; buildingId: string; floorNumber: number }> {
    return this.request('/api/floors', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async updateFloor(
    roomId: string,
    payload: { name?: string; floorNumber?: number; description?: string; buildingId?: string }
  ): Promise<void> {
    await this.request(`/api/floors/${encodeURIComponent(roomId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  }

  async deleteRoom(roomId: string): Promise<void> {
    await this.request(`/api/rooms/${encodeURIComponent(roomId)}`, { method: 'DELETE' });
  }

  async getRooms(): Promise<Room[]> {
    return this.request<Room[]>('/api/rooms');
  }

  async getRoomState(roomId: string): Promise<RoomStatePayload | null> {
    const res = await fetch(`/api/room/${encodeURIComponent(roomId)}`, {
      credentials: 'include'
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Błąd pobierania stanu pokoju');
    }
    return (await res.json()) as RoomStatePayload;
  }

  async saveRoomState(roomId: string, payload: RoomStatePayload): Promise<{ success: boolean; savedAt: string }> {
    return this.request(`/api/room/${encodeURIComponent(roomId)}`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }
}

export const api = new ApiClient();
