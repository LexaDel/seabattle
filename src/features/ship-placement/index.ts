export {
  findFirstValidPlacement,
  getPlacedShipInfo,
  getPlacementPreview,
  movePlacedShip,
  removePlacedShip,
  rotatePlacedShip,
  STANDARD_PLACEMENT_FLEET,
  useDragClickSuppression,
  useDragPreview,
  useKeyboardMove,
  usePlacementBoard,
  usePlacementCounts,
  usePlacementDrag,
  usePlacementKeyboard,
} from './model';
export type {
  PlacedShipInfo,
  PlacementBoardApi,
  PlacementDragAction,
  PlacementFleetGroup,
  PlacementPreview,
  PlacementStatusMessage,
  SetPlacementStatusMessage,
} from './model';
export { Instruction, PlacementActions, PlacementBody, ShipPlacementEditor, Tray } from './ui';
