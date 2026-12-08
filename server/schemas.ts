import { z } from 'zod';

export const AuthSetupSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Nazwa użytkownika musi mieć co najmniej 3 znaki')
    .max(32, 'Nazwa użytkownika może mieć maksymalnie 32 znaki')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Dozwolone tylko litery, cyfry oraz znaki _ . -'),
  password: z
    .string()
    .min(8, 'Hasło musi mieć co najmniej 8 znaków')
    .max(128, 'Hasło jest zbyt długie')
});

export const AuthLoginSchema = z.object({
  username: z.string().trim().min(1).max(32),
  password: z.string().min(1).max(128)
});

export const UserRoleSchema = z.enum(['admin', 'editor', 'viewer']);

export const UserCreateSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Login musi mieć min. 3 znaki')
    .max(32, 'Login może mieć maks. 32 znaki')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Dozwolone tylko litery, cyfry oraz znaki _ . -'),
  password: z.string().min(8, 'Hasło musi mieć co najmniej 8 znaków').max(128),
  role: UserRoleSchema.default('editor')
});

export const UserUpdateSchema = z.object({
  role: UserRoleSchema.optional(),
  password: z.string().min(8, 'Hasło musi mieć co najmniej 8 znaków').max(128).optional()
});

export const ChangeOwnPasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8, 'Nowe hasło musi mieć co najmniej 8 znaków').max(128)
});

export const IdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Nieprawidłowy identyfikator');

export const RoomIdSchema = IdSchema;

export const BuildingCreateSchema = z.object({
  name: z.string().trim().min(1, 'Podaj nazwę budynku').max(100),
  address: z.string().trim().max(180).optional().default(''),
  description: z.string().trim().max(300).optional().default('')
});

export const BuildingUpdateSchema = BuildingCreateSchema.partial();

export const FloorCreateSchema = z.object({
  buildingId: IdSchema,
  name: z.string().trim().min(1, 'Podaj nazwę piętra / pomieszczenia').max(100),
  floorNumber: z.number().int().min(-10).max(200).optional().default(0),
  description: z.string().trim().max(240).optional().default(''),
  template: z.enum(['empty', 'demo', 'clone']).optional().default('empty'),
  cloneFromRoomId: IdSchema.optional()
});

export const FloorUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  floorNumber: z.number().int().min(-10).max(200).optional(),
  description: z.string().trim().max(240).optional(),
  buildingId: IdSchema.optional()
});

export const RoomSchema = z.object({
  id: RoomIdSchema,
  name: z.string().trim().min(1).max(100)
});

export const RoomsListSchema = z.array(RoomSchema).min(1).max(100);

const ElementPropsSchema = z
  .record(z.string().max(64), z.union([z.string().max(500), z.number(), z.boolean(), z.null()]))
  .default({});

export const MapElementSchema = z.object({
  id: z.string().min(1).max(80),
  type: z.string().min(1).max(64),
  x: z.number().finite().min(-50000).max(50000),
  y: z.number().finite().min(-50000).max(50000),
  width: z.number().finite().min(4).max(20000),
  height: z.number().finite().min(4).max(20000),
  rotation: z.number().finite().min(-360).max(360).default(0),
  locked: z.boolean().optional().default(false),
  props: ElementPropsSchema
});

export const CableSchema = z.object({
  id: z.string().min(1).max(80),
  fromId: z.string().min(1).max(80),
  toId: z.string().min(1).max(80),
  type: z.enum(['lan', 'fiber', 'power', 'hdmi']).default('lan'),
  color: z.string().max(32).optional(),
  label: z.string().max(120).optional().default('')
});

export const RoomStateSchema = z.object({
  elements: z.array(MapElementSchema).max(2500),
  cables: z.array(CableSchema).max(5000).default([]),
  panX: z.number().finite().optional(),
  panY: z.number().finite().optional(),
  scale: z.number().finite().min(0.1).max(10).optional()
});
