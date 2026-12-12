import React, { createContext, useCallback, useContext, useMemo } from 'react';
import type {
  ClientMessage,
  TileActionKind,
  TileActionMessage,
  TileActionPayloadMap,
} from '../game/network.ts';

export interface GameActionsContextValue {
  sendMessage: (msg: ClientMessage) => void;
  dispatchTileAction: <K extends TileActionKind>(
    kind: K,
    tx: number,
    ty: number,
    payload: TileActionPayloadMap[K]
  ) => void;
  makeTxId: () => string;
}

const GameActionsContext = createContext<GameActionsContextValue | null>(null);

export function createTransactionId(): string {
  return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export interface GameActionsProviderProps {
  sendMessage: (msg: ClientMessage) => void;
  children: React.ReactNode;
}

export const GameActionsProvider: React.FC<GameActionsProviderProps> = ({
  sendMessage,
  children,
}) => {
  const dispatchTileAction = useCallback(
    <K extends TileActionKind>(
      kind: K,
      tx: number,
      ty: number,
      payload: TileActionPayloadMap[K]
    ) => {
      const msg = {
        type: 'tile_action',
        kind,
        tx,
        ty,
        payload,
      } as TileActionMessage<K>;
      sendMessage(msg as ClientMessage);
    },
    [sendMessage]
  );

  const value = useMemo<GameActionsContextValue>(
    () => ({
      sendMessage,
      dispatchTileAction,
      makeTxId: createTransactionId,
    }),
    [sendMessage, dispatchTileAction]
  );

  return (
    <GameActionsContext.Provider value={value}>
      {children}
    </GameActionsContext.Provider>
  );
};

export function useGameActions(): GameActionsContextValue {
  const ctx = useContext(GameActionsContext);
  if (!ctx) {
    throw new Error('useGameActions must be used inside a GameActionsProvider');
  }
  return ctx;
}
