import { useCallback, useEffect, useRef, useState } from 'react';
import { AankibukiLogo } from './components/AankibukiLogo';
import { generateRandomNickname } from './components/AvatarPicker';
import { GameRoomView, type FloatingReaction } from './components/GameRoomView';
import { LobbyView } from './components/LobbyView';
import { ThemeProvider } from './context/ThemeContext';
import { localSqlite } from './db/localSqlite';
import { AdminPage } from './pages/AdminPage';
import { HomePage } from './pages/HomePage';
import {
  BACKEND_MISSING_CODE,
  SERVER_CHANGED_EVENT,
  getBackendBaseUrl,
  getConfiguredExternalBackendUrl,
  probeBackendStatus,
} from './services/serverConfig';
import { emitWithAck, getSocket } from './services/socket';
import { soundEngine } from './services/sound';
import { safeLocalGet, safeLocalSet, safeSessionGet, safeSessionRemove, safeSessionSet } from './utils/safeStorage';
import type {
  ChatMessage,
  PlayerAvatar,
  PublicRoomSnapshot,
  Region,
  RoomPlayer,
  RoomSettings,
  StrokeCommand,
  WordCategory,
  WordChoice,
} from './types';

function loadOrCreatePlayerId(): string {
  const existing = safeLocalGet('aankibuki_player_id');
  if (existing) return existing;
  const created =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `p-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  safeLocalSet('aankibuki_player_id', created);
  return created;
}

function loadSavedAvatar(): PlayerAvatar {
  try {
    const raw = safeLocalGet('aankibuki_avatar');
    if (raw) return JSON.parse(raw) as PlayerAvatar;
  } catch {
    // ignore
  }
  return {
    presetId: 'tiger',
    bgColor: '#F6544B',
    accentColor: '#14213D',
    accessory: 'none',
  };
}

function loadSavedNickname(): string {
  const existing = safeLocalGet('aankibuki_nickname');
  if (existing && existing.trim()) return existing;
  return generateRandomNickname();
}

function parseRoomCodeFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  const queryCode = params.get('room')?.trim();
  if (queryCode) return queryCode.toUpperCase();

  const pathMatch = window.location.pathname.match(/^\/room\/([A-Za-z0-9]{4,12})\/?$/i);
  if (pathMatch?.[1]) return pathMatch[1].toUpperCase();

  return '';
}

function MainApp() {
  const [route, setRoute] = useState<'home' | 'admin'>(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'home',
  );

  const [myPlayerId, setMyPlayerId] = useState<string>(() => loadOrCreatePlayerId());
  const [nickname, setNickname] = useState<string>(() => loadSavedNickname());
  const [avatar, setAvatar] = useState<PlayerAvatar>(() => loadSavedAvatar());

  const [initialRoomCode] = useState<string>(() => parseRoomCodeFromUrl());
  const [joiningViaLink, setJoiningViaLink] = useState<boolean>(() => Boolean(parseRoomCodeFromUrl()));

  const [room, setRoom] = useState<PublicRoomSnapshot | null>(null);
  const [secretWord, setSecretWord] = useState<{
    word: string;
    alternatives: string[];
    category: string;
    difficulty: string;
  } | null>(null);
  const [wordChoices, setWordChoices] = useState<WordChoice[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [drawingLikeState, setDrawingLikeState] = useState<{
    drawingId: string;
    totalLikes: number;
    totalDislikes: number;
    liked: boolean;
    disliked: boolean;
    reacted: boolean;
  } | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);
  const [podiumData, setPodiumData] = useState<{
    podium: RoomPlayer[];
    standings: RoomPlayer[];
    winner: RoomPlayer | null;
  } | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [serverEpoch, setServerEpoch] = useState(0);

  useEffect(() => {
    const onServerChanged = () => {
      setErrorBanner(null);
      setServerEpoch((n) => n + 1);
    };
    window.addEventListener(SERVER_CHANGED_EVENT, onServerChanged);
    return () => window.removeEventListener(SERVER_CHANGED_EVENT, onServerChanged);
  }, []);

  const lastRoomCodeRef = useRef<string | null>(safeSessionGet('aankibuki_last_room'));
  const inviteAutoJoinDoneRef = useRef(false);
  const leavingRoomRef = useRef(false);
  const reconnectRoomOnConnectRef = useRef(false);
  const roomRef = useRef<PublicRoomSnapshot | null>(null);
  const myPlayerIdRef = useRef<string>(myPlayerId);
  const nicknameRef = useRef<string>(nickname);
  const avatarRef = useRef<PlayerAvatar>(avatar);

  roomRef.current = room;
  myPlayerIdRef.current = myPlayerId;
  nicknameRef.current = nickname;
  avatarRef.current = avatar;

  useEffect(() => {
    localSqlite.init();
  }, []);

  useEffect(() => {
    safeLocalSet('aankibuki_nickname', nickname);
  }, [nickname]);

  useEffect(() => {
    safeLocalSet('aankibuki_avatar', JSON.stringify(avatar));
  }, [avatar]);

  const safeNickname = () => nicknameRef.current.trim() || generateRandomNickname();

  const hydrateRoomChat = useCallback((roomCode: string) => {
    void localSqlite.getRoomChat(roomCode, 150).then((history) => {
      if (roomRef.current?.roomCode !== roomCode || history.length === 0) return;
      setChatMessages((prev) => {
        const seen = new Set(history.map((m) => m.id));
        const merged = [...history, ...prev.filter((m) => !seen.has(m.id))];
        return merged.slice(-150);
      });
    });
  }, []);

  const enterRoomSuccess = useCallback((snap: PublicRoomSnapshot, pid: string) => {
    leavingRoomRef.current = false;
    roomRef.current = snap;
    setMyPlayerId(pid);
    safeLocalSet('aankibuki_player_id', pid);
    safeSessionSet('aankibuki_last_room', snap.roomCode);
    lastRoomCodeRef.current = snap.roomCode;
    window.history.replaceState({}, '', `/?room=${snap.roomCode}`);
    setRoom(snap);
    setDrawingLikeState(null);
    setChatMessages([]);
    setPodiumData(null);
    setErrorBanner(null);
    setJoiningViaLink(false);
    hydrateRoomChat(snap.roomCode);
  }, [hydrateRoomChat]);

  useEffect(() => {
    const socket = getSocket();
    let staticProbeFailures = 0;

    const checkStaticHostDuringInvite = () => {
      if (roomRef.current) return;
      staticProbeFailures += 1;
      if (!getConfiguredExternalBackendUrl() && staticProbeFailures >= 2) {
        void probeBackendStatus(getBackendBaseUrl(), 4500).then((status) => {
          if (status === 'missing' && !roomRef.current) {
            inviteAutoJoinDoneRef.current = false;
            setJoiningViaLink(false);
            setErrorBanner(BACKEND_MISSING_CODE);
          }
        });
      }
    };

    const attemptDirectJoinOrReconnect = () => {
      // Priority 1: Direct invite URL (?room=CODE or /room/CODE) enters straight into room / live game
      if (initialRoomCode && !inviteAutoJoinDoneRef.current && !roomRef.current) {
        inviteAutoJoinDoneRef.current = true;
        const assignedNick = safeNickname();
        if (!nicknameRef.current.trim()) {
          setNickname(assignedNick);
        }
        socket.emit(
          'join_room',
          {
            roomCode: initialRoomCode,
            playerId: myPlayerIdRef.current,
            nickname: assignedNick,
            avatar: avatarRef.current,
          },
          (res: { ok?: boolean; error?: string; room?: PublicRoomSnapshot; playerId?: string }) => {
            if (res?.ok && res.room && res.playerId) {
              enterRoomSuccess(res.room, res.playerId);
            } else {
              setJoiningViaLink(false);
              setErrorBanner(res?.error || `Could not join room ${initialRoomCode}`);
            }
          },
        );
        return;
      }

      // Priority 2: Socket reconnect recovery within existing session
      const prevCode = lastRoomCodeRef.current;
      if (prevCode && (!roomRef.current || reconnectRoomOnConnectRef.current)) {
        socket.emit(
          'reconnect_player',
          {
            roomCode: prevCode,
            playerId: myPlayerIdRef.current,
            nickname: safeNickname(),
            avatar: avatarRef.current,
          },
          (res: { ok?: boolean; room?: PublicRoomSnapshot; playerId?: string }) => {
            if (res?.ok && res.room) {
              reconnectRoomOnConnectRef.current = false;
              roomRef.current = res.room;
              setRoom(res.room);
              if (res.playerId) setMyPlayerId(res.playerId);
              hydrateRoomChat(res.room.roomCode);
            } else {
              reconnectRoomOnConnectRef.current = false;
              safeSessionRemove('aankibuki_last_room');
              lastRoomCodeRef.current = null;
            }
          },
        );
      }
    };

    if (socket.connected) {
      attemptDirectJoinOrReconnect();
    }

    const onRoomUpdated = (snap: PublicRoomSnapshot) => {
      if (leavingRoomRef.current) return;
      setRoom(snap);
    };

    const onPlayerJoined = (payload: { player?: RoomPlayer; room: PublicRoomSnapshot }) => {
      if (leavingRoomRef.current) return;
      setRoom(payload.room);
      if (payload.player) {
        soundEngine.playJoin();
        const sysMsg: ChatMessage = {
          id: `sys-${Date.now()}-${Math.random()}`,
          playerId: 'system',
          nickname: 'Aankibuki',
          text: `${payload.player?.nickname} joined the room!`,
          type: 'system',
          createdAt: Date.now(),
        };
        localSqlite.enqueueChat(payload.room.roomCode, sysMsg);
        setChatMessages((prev) => [...prev.slice(-149), sysMsg]);
      }
    };

    const onPlayerLeft = (payload: {
      playerId: string;
      nickname: string;
      reason: string;
      room: PublicRoomSnapshot;
    }) => {
      if (leavingRoomRef.current) return;
      setRoom(payload.room);
      const sysMsg: ChatMessage = {
        id: `sys-${Date.now()}-${Math.random()}`,
        playerId: 'system',
        nickname: 'Aankibuki',
        text: `${payload.nickname} ${payload.reason === 'kicked' ? 'was removed by host' : 'left the room'}.`,
        type: 'system',
        createdAt: Date.now(),
      };
      localSqlite.enqueueChat(payload.room.roomCode, sysMsg);
      setChatMessages((prev) => [...prev.slice(-149), sysMsg]);
    };

    const onGameStarted = (payload: { room: PublicRoomSnapshot }) => {
      if (leavingRoomRef.current) return;
      setPodiumData(null);
      setSecretWord(null);
      setWordChoices([]);
      setChatMessages([]);
      setRoom(payload.room);
    };

    const onWordChoices = (payload: { choices: WordChoice[] }) => {
      setWordChoices(payload.choices);
    };

    const onRoundStarted = (snap: PublicRoomSnapshot) => {
      if (leavingRoomRef.current) return;
      setWordChoices([]);
      setRoom(snap);
      soundEngine.playRoundStart();
      if (snap.currentDrawerId !== myPlayerIdRef.current) {
        setSecretWord(null);
      }
    };

    const onDrawerSecret = (payload: {
      word: string;
      alternatives: string[];
      category: string;
      difficulty: string;
    }) => {
      setSecretWord(payload);
    };

    const onGuessedWordReveal = (payload: {
      word: string;
      alternatives: string[];
      category: string;
      difficulty: string;
    }) => {
      setSecretWord(payload);
    };

    const onDrawingUpdate = (payload: {
      action: 'stroke' | 'undo' | 'clear';
      stroke?: StrokeCommand;
      canvasHistory?: StrokeCommand[];
      removedStrokeId?: string;
      removedGroupId?: string;
    }) => {
      setRoom((prev) => {
        if (!prev) return prev;
        if (payload.action === 'stroke' && payload.stroke) {
          return {
            ...prev,
            canvasHistory: [...prev.canvasHistory, payload.stroke],
          };
        }
        if (payload.action === 'undo' && payload.removedStrokeId) {
          return {
            ...prev,
            canvasHistory: prev.canvasHistory.filter((stroke) => payload.removedGroupId
              ? stroke.groupId !== payload.removedGroupId
              : stroke.id !== payload.removedStrokeId),
          };
        }
        return {
          ...prev,
          canvasHistory: payload.canvasHistory ?? [],
        };
      });
    };

    const onTimerUpdate = (payload: { timeLeft: number; status?: string }) => {
      setRoom((prev) => (prev ? { ...prev, timeLeft: payload.timeLeft } : prev));
      if (payload.timeLeft === 0 && payload.status === 'picking') soundEngine.playPickEnd();
      if (payload.timeLeft > 0 && payload.timeLeft <= 5) {
        if (payload.status === 'picking') soundEngine.playPickTick();
        else if (payload.status === 'drawing') soundEngine.playTick();
      }
    };

    const onHintUpdate = (payload: { hint: string; wordLengthGroups: number[] }) => {
      setRoom((prev) =>
        prev
          ? {
              ...prev,
              wordHint: payload.hint,
              wordLengthGroups: payload.wordLengthGroups,
            }
          : prev,
      );
    };

    const onCorrectGuess = (payload: { players: RoomPlayer[]; playerId: string }) => {
      setRoom((prev) => (prev ? { ...prev, players: payload.players } : prev));
      soundEngine.playCorrectGuess();
    };

    const onLeaderboardUpdate = (payload: { players: RoomPlayer[] }) => {
      setRoom((prev) => (prev ? { ...prev, players: payload.players } : prev));
    };

    const onRoundEnded = (payload: { word: string; players: RoomPlayer[]; reason?: string; correctGuessCount: number }) => {
      if (payload.reason === 'timeout') soundEngine.playTimeout();
      else soundEngine.playRoundComplete();
      setSecretWord(null);
      setWordChoices([]);
      setRoom((prev) =>
        prev
          ? {
              ...prev,
              status: 'round_end',
              lastRevealedWord: payload.word,
              correctGuessCount: payload.correctGuessCount,
              players: payload.players,
            }
          : prev,
      );
    };

    const onGameFinished = (payload: {
      room: PublicRoomSnapshot;
      podium: RoomPlayer[];
      standings: RoomPlayer[];
      winner: RoomPlayer | null;
    }) => {
      setSecretWord(null);
      setWordChoices([]);
      setRoom(payload.room);
      setPodiumData({
        podium: payload.podium,
        standings: payload.standings,
        winner: payload.winner,
      });
      const me = payload.standings.find((p) => p.playerId === myPlayerIdRef.current);
      localSqlite.saveLocalGame({
        id: `${payload.room.roomCode}-${Date.now()}`,
        roomCode: payload.room.roomCode,
        winnerNickname: payload.winner?.nickname ?? null,
        myScore: me?.score ?? 0,
        rounds: payload.room.totalRounds,
        endedAt: Date.now(),
      });
      localSqlite.flushChatBatch();
      soundEngine.playVictory();
    };

    const onChatMessage = (msg: ChatMessage) => {
      const activeCode = roomRef.current?.roomCode;
      if (activeCode) {
        localSqlite.enqueueChat(activeCode, msg);
      }
      setChatMessages((prev) => prev.some((existing) => existing.id === msg.id)
        ? prev
        : [...prev.slice(-149), msg]);
    };

    const onDrawingLikeState = (payload: {
      roomId: string;
      drawingId: string | null;
      userId: string;
      liked: boolean;
      disliked: boolean;
      reacted: boolean;
      totalLikes: number;
      totalDislikes: number;
    }) => {
      if (payload.userId !== myPlayerIdRef.current) return;
      if (roomRef.current && payload.roomId !== roomRef.current.roomId) return;
      if (payload.drawingId) {
        setDrawingLikeState({
          drawingId: payload.drawingId,
          totalLikes: payload.totalLikes,
          totalDislikes: payload.totalDislikes,
          liked: payload.liked,
          disliked: payload.disliked,
          reacted: payload.reacted,
        });
      }
    };

    const onDrawingLikeUpdated = (payload: {
      drawingId: string;
      roomId: string;
      totalLikes: number;
      totalDislikes: number;
      userId: string;
      liked: boolean;
      disliked: boolean;
      reacted: boolean;
    }) => {
      if (roomRef.current && payload.roomId !== roomRef.current.roomId) return;
      setDrawingLikeState((previous) => ({
        drawingId: payload.drawingId,
        totalLikes: payload.totalLikes,
        totalDislikes: payload.totalDislikes,
        liked: payload.userId === myPlayerIdRef.current
          ? payload.liked
          : previous?.drawingId === payload.drawingId ? previous.liked : false,
        disliked: payload.userId === myPlayerIdRef.current
          ? payload.disliked
          : previous?.drawingId === payload.drawingId ? previous.disliked : false,
        reacted: payload.userId === myPlayerIdRef.current
          ? payload.reacted
          : previous?.drawingId === payload.drawingId ? previous.reacted : false,
      }));
      setRoom((previous) => previous?.roomId === payload.roomId && previous.drawingId === payload.drawingId
        ? { ...previous, drawingLikeCount: payload.totalLikes, drawingDislikeCount: payload.totalDislikes }
        : previous);
    };

    const onReaction = (r: FloatingReaction) => {
      setFloatingReactions((prev) => [...prev.slice(-6), r]);
      setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((item) => item.id !== r.id));
      }, 2200);
    };

    const onKicked = (payload: { reason?: string }) => {
      leavingRoomRef.current = true;
      safeSessionRemove('aankibuki_last_room');
      lastRoomCodeRef.current = null;
      window.history.replaceState({}, '', '/');
      roomRef.current = null;
      setRoom(null);
      setDrawingLikeState(null);
      setSecretWord(null);
      setErrorBanner(payload.reason || 'You were removed from the room.');
    };

    const onErrorEvent = (payload: { error?: string }) => {
      if (payload.error) {
        setErrorBanner(payload.error);
        setTimeout(() => setErrorBanner(null), 4000);
      }
    };

    const onSocketDisconnect = () => {
      if (!leavingRoomRef.current && lastRoomCodeRef.current) {
        reconnectRoomOnConnectRef.current = true;
      }
    };

    socket.on('connect', attemptDirectJoinOrReconnect);
    socket.on('disconnect', onSocketDisconnect);
    socket.on('connect_error', checkStaticHostDuringInvite);
    socket.on('room_updated', onRoomUpdated);
    socket.on('player_joined', onPlayerJoined);
    socket.on('player_left', onPlayerLeft);
    socket.on('game_started', onGameStarted);
    socket.on('word_choices', onWordChoices);
    socket.on('round_started', onRoundStarted);
    socket.on('drawer_secret_word', onDrawerSecret);
    socket.on('guessed_word_reveal', onGuessedWordReveal);
    socket.on('drawing_update', onDrawingUpdate);
    socket.on('timer_update', onTimerUpdate);
    socket.on('hint_update', onHintUpdate);
    socket.on('correct_guess', onCorrectGuess);
    socket.on('leaderboard_update', onLeaderboardUpdate);
    socket.on('round_ended', onRoundEnded);
    socket.on('game_finished', onGameFinished);
    socket.on('chat_message', onChatMessage);
    socket.on('drawing_liked', onChatMessage);
    socket.on('drawing:like_state', onDrawingLikeState);
    socket.on('drawing:like_updated', onDrawingLikeUpdated);
    socket.on('emoji_reaction', onReaction);
    socket.on('kicked', onKicked);
    socket.on('error_event', onErrorEvent);

    return () => {
      socket.off('connect', attemptDirectJoinOrReconnect);
      socket.off('disconnect', onSocketDisconnect);
      socket.off('connect_error', checkStaticHostDuringInvite);
      socket.off('room_updated', onRoomUpdated);
      socket.off('player_joined', onPlayerJoined);
      socket.off('player_left', onPlayerLeft);
      socket.off('game_started', onGameStarted);
      socket.off('word_choices', onWordChoices);
      socket.off('round_started', onRoundStarted);
      socket.off('drawer_secret_word', onDrawerSecret);
      socket.off('guessed_word_reveal', onGuessedWordReveal);
      socket.off('drawing_update', onDrawingUpdate);
      socket.off('timer_update', onTimerUpdate);
      socket.off('hint_update', onHintUpdate);
      socket.off('correct_guess', onCorrectGuess);
      socket.off('leaderboard_update', onLeaderboardUpdate);
      socket.off('round_ended', onRoundEnded);
      socket.off('game_finished', onGameFinished);
      socket.off('chat_message', onChatMessage);
      socket.off('drawing_liked', onChatMessage);
      socket.off('drawing:like_state', onDrawingLikeState);
      socket.off('drawing:like_updated', onDrawingLikeUpdated);
      socket.off('emoji_reaction', onReaction);
      socket.off('kicked', onKicked);
      socket.off('error_event', onErrorEvent);
    };
  }, [enterRoomSuccess, initialRoomCode, serverEpoch]);

  const handlePlayPublic = async (region: Region) => {
    setBusy(true);
    setErrorBanner(null);
    try {
      const res = await emitWithAck<{
        ok: boolean;
        error?: string;
        room?: PublicRoomSnapshot;
        playerId?: string;
      }>('play_public', {
        playerId: myPlayerId,
        nickname: safeNickname(),
        avatar,
        region,
      });
      if (res.ok && res.room && res.playerId) {
        enterRoomSuccess(res.room, res.playerId);
      } else {
        setErrorBanner(res.error ?? 'Could not join public game');
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Connection failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePrivate = async (region: Region, categories: WordCategory[]) => {
    setBusy(true);
    setErrorBanner(null);
    try {
      const res = await emitWithAck<{
        ok: boolean;
        error?: string;
        room?: PublicRoomSnapshot;
        playerId?: string;
      }>('create_room', {
        playerId: myPlayerId,
        nickname: safeNickname(),
        avatar,
        isPublic: false,
        settings: { region, categories },
      });
      if (res.ok && res.room && res.playerId) {
        enterRoomSuccess(res.room, res.playerId);
      } else {
        setErrorBanner(res.error ?? 'Could not create private room');
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Connection failed');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (roomCode: string, asSpectator: boolean) => {
    setBusy(true);
    setErrorBanner(null);
    try {
      const res = await emitWithAck<{
        ok: boolean;
        error?: string;
        room?: PublicRoomSnapshot;
        playerId?: string;
      }>('join_room', {
        roomCode,
        playerId: myPlayerId,
        nickname: safeNickname(),
        avatar,
        asSpectator,
      });
      if (res.ok && res.room && res.playerId) {
        enterRoomSuccess(res.room, res.playerId);
      } else {
        setErrorBanner(res.error ?? 'Could not join room');
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Connection failed');
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveRoom = () => {
    leavingRoomRef.current = true;
    localSqlite.flushChatBatch();
    const socket = getSocket();
    socket.emit('leave_room');
    safeSessionRemove('aankibuki_last_room');
    lastRoomCodeRef.current = null;
    window.history.replaceState({}, '', '/');
    roomRef.current = null;
    setRoom(null);
    setDrawingLikeState(null);
    setSecretWord(null);
    setWordChoices([]);
    setPodiumData(null);
  };

  const handleEmitStroke = (stroke: StrokeCommand) => {
    const socket = getSocket();
    setRoom((prev) =>
      prev ? { ...prev, canvasHistory: [...prev.canvasHistory, stroke] } : prev,
    );
    socket.emit('draw_stroke', stroke);
  };

  if (route === 'admin') {
    return (
      <AdminPage
        onExitAdmin={() => {
          window.history.pushState({}, '', '/');
          setRoute('home');
        }}
      />
    );
  }

  if (joiningViaLink && !room) {
    return (
      <div className="alpona-bg flex min-h-[100dvh] flex-col items-center justify-center gap-6 p-6 text-center text-ink">
        <AankibukiLogo />
        <div className="panel animate-rise space-y-1 px-8 py-6">
          <p className="font-display text-2xl font-extrabold">Joining room {initialRoomCode}…</p>
          <p className="text-sm font-semibold text-muted">Taking you straight into the game.</p>
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <HomePage
        nickname={nickname}
        avatar={avatar}
        initialRoomCode={initialRoomCode}
        busy={busy}
        errorBanner={errorBanner}
        onNicknameChange={setNickname}
        onAvatarChange={setAvatar}
        onPlayPublic={(r) => void handlePlayPublic(r)}
        onCreatePrivateRoom={(r, cats) => void handleCreatePrivate(r, cats)}
        onJoinRoom={(code, spec) => void handleJoinRoom(code, spec)}
        onOpenAdmin={() => {
          window.history.pushState({}, '', '/admin');
          setRoute('admin');
        }}
      />
    );
  }

  const socket = getSocket();

  if (room.status === 'waiting') {
    return (
      <LobbyView
        room={room}
        myPlayerId={myPlayerId}
        errorBanner={errorBanner}
        onUpdateSettings={(patch: Partial<RoomSettings>) => socket.emit('update_settings', patch)}
        onSetVisibility={async (isPublic) => {
          setErrorBanner(null);
          try {
            const response = await emitWithAck<{
              ok?: boolean;
              error?: string;
              room?: PublicRoomSnapshot;
            }>('set_room_visibility', isPublic, 60_000);
            if (!response.ok || !response.room) {
              throw new Error(response.error ?? 'Could not update room visibility. Please retry.');
            }
            setRoom(response.room);
          } catch (error) {
            setErrorBanner(error instanceof Error ? error.message : 'Could not update room visibility. Please retry.');
          }
        }}
        onUpdateProfile={(nextNick, nextAv) => {
          setNickname(nextNick);
          setAvatar(nextAv);
          socket.emit('update_profile', { nickname: nextNick, avatar: nextAv });
        }}
        onStartGame={() => socket.emit('start_game')}
        onKickPlayer={(targetPlayerId) => socket.emit('kick_player', { targetPlayerId })}
        onLeaveRoom={handleLeaveRoom}
      />
    );
  }

  return (
    <GameRoomView
      room={room}
      myPlayerId={myPlayerId}
      secretWord={secretWord}
      wordChoices={wordChoices}
      chatMessages={chatMessages}
      floatingReactions={floatingReactions}
      podiumData={podiumData}
      drawingLikeState={drawingLikeState}
      onSetVisibility={async (isPublic) => {
        const response = await emitWithAck<{
          ok?: boolean;
          error?: string;
          room?: PublicRoomSnapshot;
        }>('set_room_visibility', isPublic, 60_000);
        if (!response.ok || !response.room) {
          throw new Error(response.error ?? 'Could not update room visibility. Please retry.');
        }
        setRoom(response.room);
      }}
      onSelectWord={(wordId) => socket.emit('select_word', { wordId })}
      onEmitStroke={handleEmitStroke}
      onUndoStroke={() => {
        socket.timeout(5000).emit('undo_stroke', undefined, (error: Error | null, res: { ok?: boolean; canvasHistory?: StrokeCommand[] } | undefined) => {
          if (error || !res?.ok || !res.canvasHistory) return;
          setRoom((prev) => prev ? { ...prev, canvasHistory: res.canvasHistory! } : prev);
        });
      }}
      onClearCanvas={() => {
        setRoom((prev) => prev ? { ...prev, canvasHistory: [] } : prev);
        socket.emit('clear_canvas');
      }}
      onSendGuessOrChat={(text, onResult) => {
        socket.timeout(6000).emit('submit_guess', { text }, (error: Error | null, response: { ok?: boolean } | undefined) => {
          onResult(!error && response?.ok === true);
        });
      }}
      onLikeDrawing={(liked, onResult) => {
        const drawingId = room.drawingId;
        if (!drawingId) {
          onResult(false, 'Drawing is not ready yet. Please retry.');
          return;
        }
        const previousState = drawingLikeState?.drawingId === drawingId ? drawingLikeState : null;
        const previousCount = previousState
          ? previousState.totalLikes
          : room.drawingLikeCount ?? 0;
        const previousDislikeCount = previousState
          ? previousState.totalDislikes
          : room.drawingDislikeCount ?? 0;
        setDrawingLikeState({
          drawingId,
          totalLikes: previousCount + (liked ? 1 : 0),
          totalDislikes: previousDislikeCount + (liked ? 0 : 1),
          liked,
          disliked: !liked,
          reacted: true,
        });
        const likeDetails = {
          roomId: room.roomId,
          roomCode: room.roomCode,
          playerId: myPlayerId,
          drawerPlayerId: room.currentDrawerId,
          round: room.currentRound,
          turnIndex: room.turnIndex,
          drawingId,
          liked,
        };
        socket.timeout(12000).emit('like_drawing', likeDetails,
          (error: Error | null, response: { ok?: boolean; error?: string; message?: ChatMessage; liked?: boolean; disliked?: boolean; reacted?: boolean; totalLikes?: number; totalDislikes?: number; drawingId?: string } | undefined) => {
            if (error || !response?.ok) {
              if (response?.reacted) {
                setDrawingLikeState({
                  drawingId,
                  totalLikes: response.totalLikes ?? previousCount,
                  totalDislikes: response.totalDislikes ?? previousDislikeCount,
                  liked: Boolean(response.liked),
                  disliked: Boolean(response.disliked),
                  reacted: true,
                });
              } else {
                setDrawingLikeState(previousState);
              }
              onResult(false, response?.error ?? 'Like could not be saved. Tap to retry.');
              return;
            }
            setDrawingLikeState({
              drawingId: response.drawingId ?? drawingId,
              totalLikes: response.totalLikes ?? previousCount + (liked ? 1 : 0),
              totalDislikes: response.totalDislikes ?? previousDislikeCount + (liked ? 0 : 1),
              liked: response.liked ?? liked,
              disliked: response.disliked ?? !liked,
              reacted: response.reacted ?? true,
            });
            if (response.message) {
              localSqlite.enqueueChat(room.roomCode, response.message);
              setChatMessages((prev) => prev.some((message) => message.id === response.message!.id)
                ? prev
                : [...prev.slice(-149), response.message!]);
            }
            onResult(true);
          });
      }}
      onPlayAgain={() => socket.emit('play_again')}
      onLeaveRoom={handleLeaveRoom}
    />
  );
}

export function App() {
  return (
    <ThemeProvider>
      <MainApp />
    </ThemeProvider>
  );
}

export default App;
