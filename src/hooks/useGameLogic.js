// src/hooks/useGameLogic.js
import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '../services/supabase';

const useGameLogic = (sessionId, playerId, navigate) => {
  const [players, setPlayers] = useState([]);
  const [gameSession, setGameSession] = useState(null);
  const [countdown, setCountdown] = useState(300); // 5 minutos para el inicio del juego
  const [isGameStarted, setIsGameStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [gameWon, setGameWon] = useState(false);
  const [showGameStartCountdown, setShowGameStartCountdown] = useState(true);
  const [selectedRole, setSelectedRole] = useState(null); // Añadido para el rol del jugador actual

  const gameCountdownIntervalRef = useRef(null);
  const isMounted = useRef(true); // Para evitar actualizaciones de estado en componentes desmontados

  // Limpia el flag de montaje cuando el componente se desmonta
  useEffect(() => {
    return () => {
      isMounted.current = false;
      if (gameCountdownIntervalRef.current) {
        clearInterval(gameCountdownIntervalRef.current);
      }
    };
  }, []);

  const fetchPlayers = useCallback(async () => {
    const { data, error } = await supabase
      .from('players')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });
    if (error) console.error("Error fetching players in game:", error.message);
    else if (isMounted.current) setPlayers(data);
  }, [sessionId]);

  const fetchSelectedRole = useCallback(async () => {
    if (playerId) {
      const { data, error } = await supabase
        .from('players')
        .select('role')
        .eq('id', playerId)
        .single();
      if (error) console.error("Error fetching player role:", error.message);
      else if (isMounted.current) setSelectedRole(data?.role);
    }
  }, [playerId]);


  const startInitialGameCountdown = useCallback((session) => {
    if (gameCountdownIntervalRef.current) {
      clearInterval(gameCountdownIntervalRef.current);
    }

    if (!session.game_actual_start_time) {
      // Si no hay tiempo de inicio, no iniciar el contador todavía
      // Esto se maneja en Home.jsx o por el host
      if (isMounted.current) setShowGameStartCountdown(false);
      return;
    }

    const targetTime = new Date(session.game_actual_start_time).getTime();

    gameCountdownIntervalRef.current = setInterval(() => {
      const now = new Date().getTime();
      const timeLeft = Math.max(0, Math.floor((targetTime - now) / 1000));
      if (isMounted.current) setCountdown(timeLeft);

      if (timeLeft <= 0) {
        clearInterval(gameCountdownIntervalRef.current);
        gameCountdownIntervalRef.current = null;
        if (isMounted.current) {
          setIsGameStarted(true);
          setCountdown(0);
          setShowGameStartCountdown(false);
        }
        console.log("Game started!");

        // Asegurarse de que el estado de la sesión se actualiza a 'playing'
        if (session.status !== 'playing') {
          updateGameSessionStatus('playing');
        }
      }
    }, 1000);
  }, []); // Dependencias vacías para que se cree una sola vez


  useEffect(() => {
    if (!playerId || !sessionId) {
      alert("No se pudo iniciar el juego. Volviendo al inicio.");
      navigate('/');
      return;
    }

    const fetchGameData = async () => {
      const { data: currentSession, error: sessionError } = await supabase
        .from('game_sessions')
        .select('*')
        .eq('id', sessionId)
        .single();

      if (sessionError) {
        console.error("Error fetching game session:", sessionError.message);
        navigate('/');
        return;
      }
      if (isMounted.current) {
        setGameSession(currentSession);
        fetchPlayers();
        fetchSelectedRole();
      }

      // Iniciar el temporizador del juego si aún no ha comenzado
      if (currentSession.status === 'countdown_roles' || currentSession.status === 'playing') {
        startInitialGameCountdown(currentSession);
      }

      // Establecer el estado inicial del juego si ya está en curso
      if (currentSession.status === 'playing') {
        if (isMounted.current) {
          setIsGameStarted(true);
          setShowGameStartCountdown(false);
        }
        if (gameCountdownIntervalRef.current) {
          clearInterval(gameCountdownIntervalRef.current);
          gameCountdownIntervalRef.current = null;
        }
      } else if (currentSession.status === 'finished') {
        if (isMounted.current) {
          setGameOver(true);
          setGameWon(currentSession.ship_health > 0 && currentSession.ship_oxygen > 0);
        }
      }
    };

    fetchGameData();

    // Suscribirse a la sesión de juego
    const gameSessionChannel = supabase
      .channel(`game_session:${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'game_sessions',
          filter: `id=eq.${sessionId}`,
        },
        (payload) => {
          console.log('Game Session Update in useGameLogic:', payload.new);
          if (!isMounted.current) return;

          setGameSession(payload.new);

          // Lógica para detectar el fin del juego
          if (payload.new.status === 'finished' && !gameOver) {
            setGameOver(true);
            setGameWon(payload.new.ship_health > 0 && payload.new.ship_oxygen > 0);
          }

          // Iniciar el juego si el estado cambia a 'playing'
          if (payload.new.status === 'playing' && !isGameStarted) {
            setIsGameStarted(true);
            setShowGameStartCountdown(false); // Ocultar el contador de inicio
            // Si el juego ha comenzado, limpiar el temporizador inicial
            if (gameCountdownIntervalRef.current) {
              clearInterval(gameCountdownIntervalRef.current);
              gameCountdownIntervalRef.current = null;
            }
          }
          // Si el tiempo de inicio del juego cambia (ej. el host lo inicia manualmente)
          if (payload.new.game_actual_start_time && payload.new.game_actual_start_time !== gameSession?.game_actual_start_time) {
            startInitialGameCountdown(payload.new);
          }
        }
      )
      .subscribe();

    // Suscribirse a cambios en los jugadores
    const playersChannel = supabase
      .channel(`players_in_game:${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'players',
          filter: `session_id=eq.${sessionId}`,
        },
        (payload) => {
          console.log('Player Update in useGameLogic:', payload.new);
          if (!isMounted.current) return;
          fetchPlayers();
          // Si mi propio rol cambia, actualizarlo
          if (payload.new.id === playerId) {
            setSelectedRole(payload.new.role);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(gameSessionChannel);
      supabase.removeChannel(playersChannel);
      if (gameCountdownIntervalRef.current) {
        clearInterval(gameCountdownIntervalRef.current);
      }
    };
  }, [playerId, sessionId, navigate, isGameStarted, gameOver, fetchPlayers, fetchSelectedRole, startInitialGameCountdown, gameSession?.game_actual_start_time]);


  const updateGameSessionStatus = async (newStatus) => {
    const { error } = await supabase
      .from('game_sessions')
      .update({ status: newStatus })
      .eq('id', sessionId);
    if (error) console.error("Error updating game session status:", error.message);
  };

  const addEvent = async (message) => {
    if (!gameSession) return;
    // Solo si el componente está montado
    if (!isMounted.current) return;

    const updatedLog = [...(gameSession.event_log || []), { timestamp: new Date().toISOString(), message }];
    const { error } = await supabase
      .from('game_sessions')
      .update({ event_log: updatedLog })
      .eq('id', sessionId);
    if (error) console.error("Error adding event:", error.message);
  };

  const applyCellEffect = useCallback((position, currentHealth, currentOxygen, playerRole) => {
    let newHealth = currentHealth;
    let newOxygen = currentOxygen;
    let eventMessage = null;

    if (position % 5 === 0) {
      const eventType = Math.floor(Math.random() * 3);

      switch (eventType) {
        case 0: // Daño a la nave
          let damage = Math.floor(Math.random() * 10) + 5;
          if (playerRole === 'engineer') {
            damage = Math.max(1, damage - 3);
            eventMessage = `¡Evento! Impacto de asteroide en la casilla ${position}. El Ingeniero mitiga el daño. La nave sufre ${damage} de daño.`;
          } else {
            eventMessage = `¡Evento! Impacto de asteroide en la casilla ${position}. La nave sufre ${damage} de daño.`;
          }
          newHealth = Math.max(0, currentHealth - damage);
          break;
        case 1: // Fuga de oxígeno
          let oxygenLoss = Math.floor(Math.random() * 8) + 3;
          if (playerRole === 'pilot') {
            oxygenLoss = Math.max(1, oxygenLoss - 2);
            eventMessage = `¡Evento! Fuga de oxígeno en la casilla ${position}. El Piloto reacciona. Pierdes ${oxygenLoss} de oxígeno.`;
          } else {
            eventMessage = `¡Evento! Fuga de oxígeno en la casilla ${position}. Pierdes ${oxygenLoss} de oxígeno.`;
          }
          newOxygen = Math.max(0, currentOxygen - oxygenLoss);
          break;
        case 2: // Acertijo o Desafío
          eventMessage = `¡Evento! Acertijo en la casilla ${position}: "¿Qué tiene ciudades, pero no casas; bosques, pero no árboles; y agua, pero no peces?" (Respuesta: Un mapa).`;
          if (playerRole === 'medic') {
            eventMessage += " El Médico ayuda a resolverlo. ¡Ganas 10 de oxígeno!";
            newOxygen = Math.min(100, currentOxygen + 10);
          } else {
            eventMessage += " ¡Si lo resuelves, ganas 5 de oxígeno!";
            newOxygen = Math.min(100, currentOxygen + 5);
          }
          break;
        default:
          break;
      }
    }
    if (position === 10) { eventMessage = (eventMessage ? eventMessage + "\n" : "") + "Zona de turbulencias. ¡Prepárense!"; newHealth = Math.max(0, newHealth - 2); }
    if (position === 25) { eventMessage = (eventMessage ? eventMessage + "\n" : "") + "Señal de auxilio cercana. ¿Investigar?"; }
    if (position === 40) { eventMessage = (eventMessage ? eventMessage + "\n" : "") + "Campo de meteoritos. ¡Maniobras evasivas!"; newHealth = Math.max(0, newHealth - 5); newOxygen = Math.max(0, newOxygen - 5); }
    if (position === 50) { eventMessage = (eventMessage ? eventMessage + "\n" : "") + "¡Estación de recarga de emergencia! Ganas 10 de salud y 10 de oxígeno."; newHealth = Math.min(100, newHealth + 10); newOxygen = Math.min(100, newOxygen + 10); }

    return { newHealth, newOxygen, eventMessage };
  }, []); // Dependencias vacías para useCallback

  const handleRollDice = async (steps) => {
    if (!gameSession || gameSession.status !== 'playing' || gameOver || selectedRole === 'spectator') return;

    const activePlayers = players.filter(p => p.role !== 'spectator');
    const currentPlayerIndex = activePlayers.findIndex(p => p.id === playerId);

    if (gameSession.current_turn_player_id !== playerId) {
      await addEvent(`Espera tu turno, ${players.find(p => p.id === playerId)?.name || 'Jugador'}!`);
      return;
    }

    const currentPlayer = players.find(p => p.id === playerId);
    let newPosition = currentPlayer.current_position + steps;

    if (newPosition > 60) {
      newPosition = 60;
    }

    await addEvent(`${currentPlayer.name} sacó un ${steps} y avanzó a la casilla ${newPosition}.`);

    const { error: updatePlayerError } = await supabase
      .from('players')
      .update({ current_position: newPosition })
      .eq('id', playerId);

    if (updatePlayerError) {
      console.error("Error updating player position:", updatePlayerError.message);
      return;
    }

    // Lógica de efectos de casilla
    if (newPosition === 60) {
      await addEvent(`¡${currentPlayer.name} ha llegado a la casilla final! ¡La nave ha sido reparada y el oxígeno restaurado!`);
      const { error: updateGameError } = await supabase
        .from('game_sessions')
        .update({ ship_health: 100, ship_oxygen: 100, status: 'finished' })
        .eq('id', sessionId);
      if (updateGameError) console.error("Error updating game session for win:", updateGameError.message);
      if (isMounted.current) {
        setGameWon(true);
        setGameOver(true);
      }
    } else {
      const { newHealth, newOxygen, eventMessage } = applyCellEffect(newPosition, gameSession.ship_health, gameSession.ship_oxygen, selectedRole);
      if (eventMessage) await addEvent(eventMessage);

      const { error: updateGameError } = await supabase
        .from('game_sessions')
        .update({ ship_health: newHealth, ship_oxygen: newOxygen })
        .eq('id', sessionId);
      if (updateGameError) console.error("Error updating game session for cell effect:", updateGameError.message);

      if (newHealth <= 0 || newOxygen <= 0) {
        await addEvent("¡La nave ha sido destruida o el oxígeno se ha agotado! Fin del juego.");
        const { error: updateGameErrorStatus } = await supabase
          .from('game_sessions')
          .update({ status: 'finished' })
          .eq('id', sessionId);
        if (updateGameErrorStatus) console.error("Error updating game session for lose:", updateGameErrorStatus.message);
        if (isMounted.current) {
          setGameOver(true);
          setGameWon(false);
        }
      }
    }

    const nextPlayerIndex = (currentPlayerIndex + 1) % activePlayers.length;
    const nextPlayerId = activePlayers[nextPlayerIndex].id;
    const { error: turnError } = await supabase
      .from('game_sessions')
      .update({ current_turn_player_id: nextPlayerId })
      .eq('id', sessionId);
    if (turnError) console.error("Error passing turn:", turnError.message);
  };

  const handleStartGameNow = async () => {
    if (!sessionId || !gameSession) return;

    const activePlayers = players.filter(p => p.role !== 'spectator');
    const isHost = activePlayers.length > 0 && activePlayers[0].id === playerId;

    if (!isHost) {
      alert("Solo el jugador anfitrión puede iniciar el juego manualmente.");
      return;
    }

    const now = new Date();
    const { error } = await supabase
      .from('game_sessions')
      .update({
        game_actual_start_time: now.toISOString(),
        status: 'playing',
        current_turn_player_id: activePlayers[0].id
      })
      .eq('id', sessionId);

    if (error) {
      console.error("Error initiating game start:", error.message);
    } else {
      if (isMounted.current) {
        setIsGameStarted(true);
        setShowGameStartCountdown(false);
        setCountdown(0);
      }
      await addEvent("¡El anfitrión ha iniciado el juego! Que comience la aventura.");
    }
  };

  const handleResetGame = async () => {
    if (!sessionId) return;

    const { error: playerResetError } = await supabase
      .from('players')
      .update({ current_position: 1, is_ready: false, role: null })
      .eq('session_id', sessionId);

    if (playerResetError) {
      console.error("Error resetting players:", playerResetError.message);
      return;
    }

    const { error: sessionResetError } = await supabase
      .from('game_sessions')
      .update({
        status: 'waiting_for_players',
        start_time: null,
        game_start_countdown_end: null,
        game_actual_start_time: null,
        current_turn_player_id: null,
        ship_health: 100,
        ship_oxygen: 100,
        event_log: []
      })
      .eq('id', sessionId);

    if (sessionResetError) {
      console.error("Error resetting game session:", sessionResetError.message);
      return;
    }

    if (isMounted.current) {
      setGameOver(false);
      setGameWon(false);
      setIsGameStarted(false);
      setCountdown(300);
      setShowGameStartCountdown(true); // Mostrar el contador de nuevo al reiniciar
    }
    // Redirigir a la página de inicio para seleccionar roles nuevamente
    navigate('/', { state: { sessionId } });
  };


  return {
    players,
    gameSession,
    countdown,
    isGameStarted,
    gameOver,
    gameWon,
    showGameStartCountdown,
    selectedRole,
    addEvent,
    handleRollDice,
    handleStartGameNow,
    handleResetGame,
    fetchPlayers, // Expuesto por si un componente externo necesita refrescar la lista
  };
};

export default useGameLogic;