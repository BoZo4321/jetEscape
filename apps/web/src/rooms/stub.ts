import { V, getCamX, type RoomShader } from "../engine";
import { dense, mix, nz } from "../engine/math";
import { doorSign, doorWall } from "./doors";

export const stubGround: RoomShader = (_X, _Y, wx, wy, _t, r, o) => {
  const L = 0.15 + 0.45 * nz(wx * 0.012, wy * 0.02) + 0.1 * (r - 0.5);
  o.c = dense(L);
  o.r = mix(30, 138, L);
  o.g = mix(34, 147, L);
  o.b = mix(48, 168, L);
};

export const TEMP_DOOR = { x0: 0.9, x1: 0.97, y0: 0.3, y1: 0.6 } as const;

export const stubGroundWithDoor: RoomShader = (X, Y, wx, wy, t, r, o, k, i, j) => {
  const d = TEMP_DOOR;
  if (X > d.x0 && X < d.x1 && Y > d.y0 && Y < d.y1 && doorWall(X, Y, d.x0, d.x1, d.y0, d.y1, t, o)) return;
  stubGround(X, Y, wx, wy, t, r, o, k, i, j);
};

export function stubDoorSign(): void {
  doorSign(((TEMP_DOOR.x0 + TEMP_DOOR.x1) / 2) * V.WW - getCamX(), (TEMP_DOOR.y0 - 0.02) * V.H);
}
