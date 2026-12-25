import type { FC, SVGProps } from 'react';

import { BaseIcon } from './BaseIcon';

export const CheckIcon: FC<SVGProps<SVGSVGElement>> = (props) => (
  <BaseIcon {...props}>
    <polyline points="20 6 9 17 4 12" />
  </BaseIcon>
);
