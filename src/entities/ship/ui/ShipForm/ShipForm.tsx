import type { FC } from 'react';

import * as React from 'react';

import './ShipForm.scss';

interface ShipFormProp {
  size: number;
}

export const ShipForm: FC<ShipFormProp> = ({ size }) => {
  const cls = `ship${size}`;
  return <div className={cls}>{'*'.repeat(size)}</div>;
};
