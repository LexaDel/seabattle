import type { Coordinate } from '@/entities/cell';

export interface FieldPreview {
  cells: ReadonlyArray<Coordinate>;
  valid: boolean;
}
