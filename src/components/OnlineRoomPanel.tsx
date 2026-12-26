import React, { useState } from 'react';
import {
  buildInviteUrl,
  isFirebaseMultiplayerConfigured,
  normalizeRoomCode,
  OnlineGameType,
  PlayerSlot,
  RoomConnectionState,
  RoomParticipant,
} from '../utils/multiplayer';
import { getStoredNickname, setStoredNickname } from '../utils/storage';
import { sfx } from '../utils/sfx';

export type PlayLocationTab = 'local' | 'create_online' | 'join_online';

interface OnlineRoomPanelProps {
  game: OnlineGameType;
  activeTab: PlayLocationTab;
  onChangeTab: (tab: PlayLocationTab) => void;
  roomCode: string;
  connState: RoomConnectionState;
  statusMessage?: string;
  p1: RoomParticipant | null;
  p2: RoomParticipant | null;
  mySlot: PlayerSlot;
  initialJoinCode?: string;
  onCreateRoom: (nickname: string) => void;
  onJoinRoom: (code: string, nickname: string) => void;
  onLeaveRoom: () => void;
}

export const OnlineRoomPanel: React.FC<OnlineRoomPanelProps> = ({
  game,
  activeTab,
  onChangeTab,
  roomCode,
  connState,
  statusMessage,
  p1,
  p2,
  mySlot,
  initialJoinCode = '',
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
}) => {
  const [nickname, setNickname] = useState<string>(() => getStoredNickname());
  const [joinInput, setJoinInput] = useState<string>(initialJoinCode);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const configured = isFirebaseMultiplayerConfigured();
  const inActiveRoom =
    connState === 'connecting' ||
    connState === 'waiting_opponent' ||
    connState === 'ready' ||
    connState === 'opponent_left';

  const handleNickChange = (val: string) => {
    setNickname(val);
    setStoredNickname(val);
  };

  const copyText = (text: string, kind: 'code' | 'link') => {
    sfx.click();
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedType(kind);
      window.setTimeout(() => setCopiedType(null), 2200);
    });
  };

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      {/* Primary 3-way Mode Selector */}
      <div
        style={{
          display: 'flex',
          gap: '0.45rem',
          marginBottom: '0.85rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
        role="tablist"
        aria-label="Modo local ou sala online"
      >
        <button
          type="button"
          className={`filter-chip ${activeTab === 'local' ? 'active' : ''}`}
          onClick={() => {
            sfx.click();
            if (inActiveRoom) onLeaveRoom();
            onChangeTab('local');
          }}
        >
          🕹 JOGAR LOCALMENTE
        </button>
        <button
          type="button"
          className={`filter-chip ${activeTab === 'create_online' ? 'active' : ''}`}
          onClick={() => {
            sfx.click();
            if (inActiveRoom) onLeaveRoom();
            onChangeTab('create_online');
          }}
        >
          🌐 CRIAR SALA ONLINE
        </button>
        <button
          type="button"
          className={`filter-chip ${activeTab === 'join_online' ? 'active' : ''}`}
          onClick={() => {
            sfx.click();
            if (inActiveRoom) onLeaveRoom();
            onChangeTab('join_online');
          }}
        >
          🔑 ENTRAR EM UMA SALA
        </button>
      </div>

      {activeTab !== 'local' && !configured && (
        <div className="online-lobby-box" role="status">
          <strong style={{ color: 'var(--yellow)', display: 'block', marginBottom: '0.4rem' }}>
            MULTIPLAYER ONLINE PRECISA DE CONFIGURAÇÃO (FIREBASE REALTIME DATABASE)
          </strong>
          <p style={{ fontSize: '0.88rem', color: 'var(--bone)', marginBottom: '0.65rem' }}>
            A arquitetura de salas privadas por convite (código de 8 caracteres, autenticação anônima
            silenciosa, presença via <code>onDisconnect</code> para até 2 jogadores e sincronização
            em tempo real) já está integrada, mas as variáveis públicas{' '}
            <code>VITE_FIREBASE_API_KEY</code>, <code>VITE_FIREBASE_AUTH_DOMAIN</code>,{' '}
            <code>VITE_FIREBASE_DATABASE_URL</code>, <code>VITE_FIREBASE_PROJECT_ID</code> e{' '}
            <code>VITE_FIREBASE_APP_ID</code> ainda não foram definidas neste ambiente.
          </p>
          <p style={{ fontSize: '0.82rem', color: 'var(--ash)', marginBottom: '0.85rem' }}>
            Consulte o guia <code>FIREBASE_SETUP.md</code> na raiz do projeto para conectar o
            projeto Firebase gratuito (plano Spark) e ativar na Vercel. Enquanto isso, todos os
            modos locais funcionam normalmente!
          </p>
          <button
            type="button"
            className="btn-brutal yellow small"
            onClick={() => onChangeTab('local')}
          >
            ← VOLTAR AO JOGO LOCAL
          </button>
        </div>
      )}

      {activeTab !== 'local' && configured && !inActiveRoom && (
        <div className="online-lobby-box">
          <div style={{ marginBottom: '0.75rem' }}>
            <label
              htmlFor={`nick-${game}`}
              style={{
                display: 'block',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.72rem',
                color: 'var(--yellow)',
                marginBottom: '0.3rem',
              }}
            >
              APELIDO OPCIONAL (SEM CADASTRO)
            </label>
            <input
              id={`nick-${game}`}
              type="text"
              maxLength={18}
              placeholder="Ex.: Rzero"
              value={nickname}
              onChange={(e) => handleNickChange(e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem 0.75rem',
                background: 'var(--bg-void)',
                border: '1px solid var(--line-strong)',
              }}
            />
          </div>

          {activeTab === 'create_online' ? (
            <div>
              <p style={{ fontSize: '0.85rem', color: 'var(--ash)', marginBottom: '0.75rem' }}>
                Crie uma sala privada temporária (máx. 2 pessoas, sem listagem pública) e envie o
                código de 8 caracteres ou o link de convite para quem for jogar com você.
              </p>
              <button
                type="button"
                className="btn-brutal primary small"
                onClick={() => onCreateRoom(nickname)}
              >
                ▶ GERAR SALA DE 8 CARACTERES
              </button>
            </div>
          ) : (
            <div>
              <label
                htmlFor={`code-${game}`}
                style={{
                  display: 'block',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.72rem',
                  color: 'var(--yellow)',
                  marginBottom: '0.3rem',
                }}
              >
                CÓDIGO DA SALA (8 CARACTERES)
              </label>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <input
                  id={`code-${game}`}
                  type="text"
                  maxLength={8}
                  placeholder="EX: K7M9P2X4"
                  value={joinInput}
                  onChange={(e) => setJoinInput(normalizeRoomCode(e.target.value))}
                  style={{
                    flex: 1,
                    minWidth: '160px',
                    padding: '0.5rem 0.75rem',
                    background: 'var(--bg-void)',
                    border: '1px solid var(--line-strong)',
                    fontFamily: 'var(--font-mono)',
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                  }}
                />
                <button
                  type="button"
                  className="btn-brutal yellow small"
                  disabled={normalizeRoomCode(joinInput).length !== 8}
                  onClick={() => onJoinRoom(normalizeRoomCode(joinInput), nickname)}
                >
                  ENTRAR NA SALA →
                </button>
              </div>
            </div>
          )}

          {(connState === 'room_not_found' || connState === 'room_full' || connState === 'error') &&
            statusMessage && (
              <div
                style={{
                  marginTop: '0.8rem',
                  padding: '0.65rem 0.85rem',
                  background: 'rgba(230, 36, 41, 0.16)',
                  borderLeft: '3px solid var(--red)',
                  fontSize: '0.84rem',
                  color: 'var(--bone)',
                }}
                role="alert"
              >
                {statusMessage}
              </div>
            )}
        </div>
      )}

      {activeTab !== 'local' && configured && inActiveRoom && (
        <div className="online-lobby-box">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
              marginBottom: '0.5rem',
            }}
          >
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.73rem',
                color: connState === 'ready' ? '#4ade80' : 'var(--yellow)',
              }}
            >
              {connState === 'connecting'
                ? '● CONECTANDO À SALA...'
                : connState === 'waiting_opponent'
                ? '◉ AGUARDANDO JOGADOR 2 CONECTAR...'
                : connState === 'ready'
                ? '● SALA CONECTADA (2/2 PARTICIPANTES)'
                : '⚠ ADVERSÁRIO DESCONECTOU'}
            </span>
            <button type="button" className="btn-brutal small" onClick={onLeaveRoom}>
              ✕ SAIR DA SALA
            </button>
          </div>

          <div style={{ textAlign: 'center', margin: '0.4rem 0 0.7rem' }}>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: 'var(--ash)' }}>
              CÓDIGO PRIVADO DA SALA
            </div>
            <div className="room-code-badge">{roomCode}</div>
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-brutal small"
                onClick={() => copyText(roomCode, 'code')}
              >
                {copiedType === 'code' ? '✓ CÓDIGO COPIADO!' : '📋 COPIAR CÓDIGO'}
              </button>
              <button
                type="button"
                className="btn-brutal yellow small"
                onClick={() => copyText(buildInviteUrl(game, roomCode), 'link')}
              >
                {copiedType === 'link' ? '✓ LINK COPIADO!' : '🔗 COPIAR LINK DE CONVITE'}
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '0.5rem',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.75rem',
            }}
          >
            <div
              style={{
                padding: '0.5rem',
                background: 'var(--bg-void)',
                border: `1px solid ${mySlot === 'p1' ? 'var(--red)' : 'var(--line-strong)'}`,
              }}
            >
              <strong style={{ color: 'var(--red-bright)', display: 'block' }}>
                JOGADOR 1 {mySlot === 'p1' ? '(VOCÊ)' : ''}
              </strong>
              <span>{p1 ? p1.nickname : 'Aguardando...'}</span>
            </div>
            <div
              style={{
                padding: '0.5rem',
                background: 'var(--bg-void)',
                border: `1px solid ${mySlot === 'p2' ? 'var(--yellow)' : 'var(--line-strong)'}`,
              }}
            >
              <strong style={{ color: 'var(--yellow)', display: 'block' }}>
                JOGADOR 2 {mySlot === 'p2' ? '(VOCÊ)' : ''}
              </strong>
              <span>{p2 ? p2.nickname : 'Aguardando convite...'}</span>
            </div>
          </div>

          {connState === 'opponent_left' && (
            <div
              style={{
                marginTop: '0.75rem',
                padding: '0.6rem 0.8rem',
                background: 'rgba(255, 208, 0, 0.12)',
                borderLeft: '3px solid var(--yellow)',
                fontSize: '0.84rem',
              }}
            >
              {statusMessage || 'O adversário saiu da sala. Você pode sair e criar uma nova sala.'}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
