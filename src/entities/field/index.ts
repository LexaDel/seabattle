export { default as Field } from './ui/Field';
export type { CellProps, FieldProps } from './ui/Field';
export { default as Row } from './ui/Row';
export type { RowProps } from './ui/Row';

export { SIZE_FIELD } from './model/constants';
export { ORIENTATION } from './model/types';
export type { Row as RowModel } from './model/types';

export { checkCoordinate, createField, fillRandom } from './lib/field';
