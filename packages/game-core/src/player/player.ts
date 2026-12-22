import type { Coordinate } from '../cell/cell';
import type { Row } from '../field/field.types';
import type { IShip } from '../ship/ship';

export interface History {
  steps: Coordinate[];
}

export interface PlayerInfo {
  name: string;
  kills: number;
  misses: number;
  field: Row[];
  history: History;
  ships: Map<number, IShip>;
  isPC: boolean;
}

export type PreparedPlacement = {
  field: Row[];
  ships: Map<number, IShip>;
};

export interface PlayerModel {
  [name: string]: PlayerInfo;
}

export class Player {
  private name: string;
  private userInfo: PlayerInfo;

  constructor(name: string, field: Row[], history: History, ships: Map<number, IShip>, pc?: boolean) {
    const kills = 0;
    const misses = 0;
    this.name = name;
    this.userInfo = {
      field,
      history,
      isPC: !!pc,
      kills,
      misses,
      name,
      ships,
    };
  }

  public getUser(): PlayerModel {
    return { [this.name]: this.userInfo };
  }
}
