export interface IShip {
  /** Get size ship. */
  getSize(): number;
  /** Get health ship. */
  getHealth(): number;
  /** Shot in the ship. */
  hit(): boolean;
}
