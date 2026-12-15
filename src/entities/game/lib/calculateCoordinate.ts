import type { Coordinate } from '../../cell';
import type { RowModel } from '../../field';
import type { PlayerInfo } from '../../player';

import { random } from '../../../shared/lib';
import { CELL_STATE } from '../../cell';
import { checkCoordinate, ORIENTATION, SIZE_FIELD } from '../../field';

let tentativeSteps: {
  steps: Coordinate[];
  hits: Coordinate[];
  orientation?: ORIENTATION;
} = {
  steps: [],
  hits: [],
};

function addTentativeStep(field: RowModel[], coordinate: Coordinate): void {
  if (checkCoordinate(field, coordinate)) {
    tentativeSteps.steps.push(coordinate);
  }
}

function calculateTentativeSteps(field: RowModel[], coordinate: Coordinate, orientation?: ORIENTATION): void {
  const { x, y } = coordinate;
  if (!orientation) {
    addTentativeStep(field, { x: x + 1, y });
    addTentativeStep(field, { x: x - 1, y });
    addTentativeStep(field, { x, y: y + 1 });
    addTentativeStep(field, { x, y: y - 1 });
  }
  if (orientation === ORIENTATION.HORIZONTAL) {
    const xCoordinates = tentativeSteps.hits.map((hit) => hit.x);
    const maxX = Math.max(...xCoordinates);
    const minX = Math.min(...xCoordinates);

    addTentativeStep(field, { x: maxX + 1, y });
    addTentativeStep(field, { x: minX - 1, y });
  }
  if (orientation === ORIENTATION.VERTICAL) {
    const yCoordinates = tentativeSteps.hits.map((hit) => hit.y);
    const maxY = Math.max(...yCoordinates);
    const minY = Math.min(...yCoordinates);

    addTentativeStep(field, { x, y: maxY + 1 });
    addTentativeStep(field, { x, y: minY - 1 });
  }
}

function calculateOrientation(firstCoordinate: Coordinate, secondCoordinate: Coordinate): ORIENTATION | undefined {
  if (firstCoordinate.x - secondCoordinate.x !== 0) return ORIENTATION.HORIZONTAL;
  if (firstCoordinate.y - secondCoordinate.y !== 0) return ORIENTATION.VERTICAL;

  return;
}

export function calculateCoordinate(playerInfo: PlayerInfo): Coordinate {
  const { field, ships } = playerInfo;

  if (tentativeSteps.steps && tentativeSteps.steps.length > 0) {
    const { x, y } = tentativeSteps.steps.pop()!;
    const ship = ships.get(field[x].cells[y].ship);
    if (ship && !tentativeSteps.orientation) {
      // set orientation
      tentativeSteps.orientation = calculateOrientation({ x, y }, tentativeSteps.hits[tentativeSteps.hits.length - 1]);
      tentativeSteps.steps = [];
      calculateTentativeSteps(field, { x, y }, tentativeSteps.orientation);
    }

    if (ship && ship.getHealth() > 1) {
      // increase hits
      tentativeSteps.hits.push({ x, y });
      tentativeSteps.steps = [];
      calculateTentativeSteps(field, { x, y }, tentativeSteps.orientation);
    }

    if (ship && ship.getHealth() === 1) {
      // reset steps
      tentativeSteps = {
        steps: [],
        hits: [],
      };
    }

    return { x, y };
  }

  let x = random(SIZE_FIELD);
  let y = random(SIZE_FIELD);
  while (field[x].cells[y].state !== CELL_STATE.EMPTY) {
    x = random(SIZE_FIELD);
    y = random(SIZE_FIELD);
  }

  const ship = ships.get(field[x].cells[y].ship);
  if (ship && ship.getHealth() > 1) {
    calculateTentativeSteps(field, { x, y });
    tentativeSteps.hits.push({ x, y });
  }

  return { x, y };
}
