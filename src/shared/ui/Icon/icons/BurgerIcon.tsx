import type { FC, SVGProps } from 'react';

import { BaseIcon } from './BaseIcon';

export const BurgerIcon: FC<SVGProps<SVGSVGElement>> = (props) => (
  <BaseIcon {...props}>
    <line x1="4" x2="20" y1="6" y2="6" />
    <line x1="4" x2="20" y1="12" y2="12" />
    <line x1="4" x2="20" y1="18" y2="18" />
  </BaseIcon>
);
