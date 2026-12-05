export interface RoomState {
  room: number;
  doorOpen: boolean;
  roomDone: number;
}

export const RS: RoomState = { room: 0, doorOpen: false, roomDone: 0 };
