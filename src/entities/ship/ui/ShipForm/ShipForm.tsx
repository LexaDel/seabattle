import * as React from 'react';

import './ShipForm.scss';

interface ShipFormProp {
  size: number;
}

export function ShipForm({ size }: ShipFormProp) {
  const cls = `ship${size}`;
  return <div className={cls}>{'*'.repeat(size)}</div>;
}
