import type { FC, SVGProps } from 'react';

import { BaseIcon } from './BaseIcon';

export const CloseIcon: FC<SVGProps<SVGSVGElement>> = (props) => (
  <BaseIcon {...props}>
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </BaseIcon>
);
