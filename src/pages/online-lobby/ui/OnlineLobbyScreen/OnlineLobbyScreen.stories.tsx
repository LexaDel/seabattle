import type { RoomView } from '@seabattle/game-protocol';
import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { OnlineLobbyView } from '@/features/online-lobby';
import { createRoomView, LOBBY_GUEST, LOBBY_HOST } from '@/test/onlineLobbyTestUtils';
import { expect, fn, userEvent, within } from 'storybook/test';

import { OnlineLobbyScreen } from './OnlineLobbyScreen';

function createTwoPlayersRoom(ready = false): RoomView {
  return createRoomView({
    players: [
      { ...LOBBY_HOST, ready },
      { ...LOBBY_GUEST, ready },
    ],
  });
}

const meta = {
  title: 'Pages/OnlineLobbyScreen',
  component: OnlineLobbyView,
  args: {
    connectionStatus: 'online',
    room: null,
    restoreCode: null,
    error: null,
    pendingAction: null,
    currentUserId: LOBBY_HOST.id,
    roomCode: '',
    onRoomCodeChange: fn(),
    onCreateRoom: fn(),
    onJoinRoom: fn(),
    onReadyToggle: fn(),
    onStartRoom: fn(),
    onLeaveRoom: fn(),
    onReconnectRoom: fn(),
    onDismissRestore: fn(),
    onRetryConnection: fn(),
  },
  parameters: {
    auth: {
      status: 'authenticated',
    },
  },
} satisfies Meta<typeof OnlineLobbyView>;

export default meta;

type Story = StoryObj<typeof meta>;

export const RequiresAuth: Story = {
  render: () => <OnlineLobbyScreen onBack={fn()} />,
  parameters: {
    auth: {
      status: 'anonymous',
    },
  },
};

export const NoRoomOnline: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('button', { name: 'Создать комнату' }));

    await expect(args.onCreateRoom).toHaveBeenCalled();
  },
};

export const Connecting: Story = {
  args: {
    connectionStatus: 'connecting',
  },
};

export const ConnectionError: Story = {
  args: {
    connectionStatus: 'error',
    error: 'Не удалось подключиться к серверу. Проверьте соединение.',
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('button', { name: 'Повторить подключение' }));

    await expect(args.onRetryConnection).toHaveBeenCalled();
  },
};

export const CreatePending: Story = {
  args: {
    pendingAction: 'create',
  },
};

export const JoinPending: Story = {
  args: {
    pendingAction: 'join',
  },
};

export const JoinError: Story = {
  args: {
    roomCode: 'ZZZZ9999',
    error: 'Комната не найдена. Проверьте код.',
  },
};

export const RestoreAvailable: Story = {
  args: {
    restoreCode: 'ABC23456',
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('button', { name: 'Восстановить игру' }));

    await expect(args.onReconnectRoom).toHaveBeenCalled();
  },
};

export const ReconnectPending: Story = {
  args: {
    restoreCode: 'ABC23456',
    pendingAction: 'reconnect',
  },
};

export const WaitingOpponent: Story = {
  args: {
    room: createRoomView(),
  },
};

export const TwoPlayersNotReady: Story = {
  args: {
    room: createTwoPlayersRoom(false),
  },
};

export const HostAllReady: Story = {
  args: {
    room: createTwoPlayersRoom(true),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('button', { name: 'Начать игру' }));

    await expect(args.onStartRoom).toHaveBeenCalled();
  },
};

export const GuestView: Story = {
  args: {
    room: createTwoPlayersRoom(true),
    currentUserId: LOBBY_GUEST.id,
  },
};

export const ReadyPending: Story = {
  args: {
    room: createRoomView(),
    pendingAction: 'ready',
  },
};

export const StartPending: Story = {
  args: {
    room: createTwoPlayersRoom(true),
    pendingAction: 'start',
  },
};

export const PlayerOffline: Story = {
  args: {
    room: createRoomView({
      players: [
        { ...LOBBY_HOST, ready: true },
        { ...LOBBY_GUEST, ready: true, connected: false },
      ],
    }),
  },
};

export const RoomClosed: Story = {
  args: {
    error: 'Комната закрыта.',
  },
};
