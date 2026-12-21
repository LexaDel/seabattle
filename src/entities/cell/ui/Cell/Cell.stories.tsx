import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { CELL_STATE } from '@/entities/cell';

import { Cell } from './Cell';

const meta = {
  title: 'Entities/Cell/Cell',
  component: Cell,
  args: {
    cell: { x: 0, y: 0, state: CELL_STATE.EMPTY, ship: -1, highlight: false },
  },
  decorators: [
    (Story) => (
      <div className="board" style={{ width: 60, padding: 8 }}>
        <div className="seabattle-field" style={{ display: 'grid', gridTemplateColumns: '40px', gridAutoRows: '40px' }}>
          <Story />
        </div>
      </div>
    ),
  ],
} satisfies Meta<typeof Cell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

export const Ship: Story = {
  args: {
    cell: { x: 0, y: 0, state: CELL_STATE.SHIP, ship: 0, highlight: false },
  },
};

export const Hit: Story = {
  args: {
    cell: { x: 0, y: 0, state: CELL_STATE.HIT, ship: 0, highlight: false },
  },
};

export const Sunk: Story = {
  args: {
    cell: { x: 0, y: 0, state: 'sunk', ship: 0, highlight: false },
  },
};

export const Miss: Story = {
  args: {
    cell: { x: 0, y: 0, state: CELL_STATE.MISS, ship: -1, highlight: false },
  },
};

export const WholeShip: Story = {
  decorators: [
    (Story) => (
      <div className="board" style={{ width: 180, padding: 8 }}>
        <div
          className="seabattle-field"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 40px)', gridAutoRows: '40px' }}
        >
          <Story />
        </div>
      </div>
    ),
  ],
  render: () => (
    <>
      {[0, 1, 2, 3].map((x) => (
        <Cell key={x} cell={{ x, y: 0, state: CELL_STATE.SHIP, ship: 0, highlight: false }} />
      ))}
    </>
  ),
};

export const SunkShip: Story = {
  decorators: [
    (Story) => (
      <div className="board" style={{ width: 180, padding: 8 }}>
        <div
          className="seabattle-field"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 40px)', gridAutoRows: '40px' }}
        >
          <Story />
        </div>
      </div>
    ),
  ],
  render: () => (
    <>
      {[0, 1, 2, 3].map((x) => (
        <Cell key={x} cell={{ x, y: 0, state: 'sunk', ship: 0, highlight: false }} />
      ))}
    </>
  ),
};
