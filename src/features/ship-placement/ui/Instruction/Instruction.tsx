import type { FC } from 'react';

import { useBreakpoint } from '@/shared/lib';
import { IconButton, Typography } from '@/shared/ui';
import { useState } from 'react';

export const Instruction: FC = () => {
  const [isHintOpen, setIsHintOpen] = useState(false);
  const { isDesktop } = useBreakpoint();

  return (
    <>
      <div className="placement-screen__tray-header">
        <Typography as="h3" variant="body" weight="semibold" className="placement-screen__tray-title">
          Корабли
        </Typography>
        <IconButton
          className="placement-screen__hint-toggle"
          aria-label={isHintOpen ? 'Скрыть инструкцию' : 'Показать инструкцию'}
          aria-expanded={isHintOpen}
          aria-controls="placement-hint"
          onClick={() => setIsHintOpen((v) => !v)}
        >
          i
        </IconButton>
      </div>
      <Typography
        as="p"
        id="placement-hint"
        variant="small"
        color="secondary"
        className={
          isHintOpen ? 'placement-screen__tray-hint' : 'placement-screen__tray-hint placement-screen__tray-hint--hidden'
        }
      >
        {isDesktop
          ? 'Выберите корабль и нажмите на поле. Повторный клик по выбранному или размещённому кораблю — поворот. Размещённый корабль можно перетащить или убрать за пределы поля. С клавиатуры: стрелки — перемещение, Enter — поставить, Delete — убрать, Esc — отменить.'
          : 'Выберите корабль и нажмите на поле. Повторный тап — поворот. Корабль можно перетащить или убрать за пределы поля.'}
      </Typography>
    </>
  );
};
