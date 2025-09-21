import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../services/supabase';
import PlayerModal from '../components/PlayerModal';
import RoleSelector from '../components/RoleSelector';

const Home = () => {
  const [showModal, setShowModal] = useState(true);
  const [playerName, setPlayerName] = useState('');
  const [playerId, setPlayerId] = useState(null);
  const [sessionId, setSessionId] = useState(null);
  const [players, setPlayers] = useState([]);
  const [gameSession, setGameSession] = useState(null);
  const [countdown, setCountdown] = useState(120); // 2 minutos
  const [selectedRole, setSelectedRole] = useState(null);
  const navigate = useNavigate();
  const countdownIntervalRef = useRef(null);

  useEffect(() => {
    // 1. Unirse o crear una sesión de juego
    const setupGameSession = async () => {
      let currentSession = null;

      // Intentar encontrar una sesión activa 'waiting_for_players'
      const { data: activeSessions, error: sessionError } = await supabase
        .from('game_sessions')
        .select('*')
        .eq('status', 'waiting_for_players')
        .order('created_at', { ascending: false })
        .limit(1);

      if (sessionError) {
        console.error("Error fetching active sessions:", sessionError.message);
      }

      if (activeSessions && activeSessions.length > 0) {
        currentSession = activeSessions[0];
        console.log("Joined existing session:", currentSession.id);
      } else {
        // Si no hay sesiones activas, crear una nueva
        const { data: newSession, error: createError } = await supabase
          .from('game_sessions')
          .insert({ status: 'waiting_for_players' })
          .select();
        if (createError) {
          console.error("Error creating new session:", createError.message);
          return;
        }
        currentSession = newSession[0];
        console.log("Created new session:", currentSession.id);
      }
      setSessionId(currentSession.id);
      setGameSession(currentSession);
    };

    setupGameSession();
  }, []);

  useEffect(() => {
    if (!sessionId) return;

    // Suscribirse a cambios en la sesión de juego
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
          console.log('Game Session Change received!', payload);
          setGameSession(payload.new);
        }
      )
      .subscribe();

    // Suscribirse a cambios en los jugadores de esta sesión
    const playersChannel = supabase
      .channel(`players_in_session:${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'players',
          filter: `session_id=eq.${sessionId}`,
        },
        (payload) => {
          console.log('Player Change received!', payload);
          fetchPlayersInSession(sessionId);
        }
      )
      .subscribe();

    // Limpieza de suscripciones
    return () => {
      supabase.removeChannel(gameSessionChannel);
      supabase.removeChannel(playersChannel);
    };
  }, [sessionId]);

  const fetchPlayersInSession = async (sId) => {
    const { data, error } = await supabase
      .from('players')
      .select('*')
      .eq('session_id', sId);
    if (error) console.error("Error fetching players:", error.message);
    else setPlayers(data);
  };

  useEffect(() => {
    if (!gameSession || gameSession.status !== 'countdown_roles') {
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
      }
      return;
    }

    // Calcular el tiempo restante del temporizador de roles
    const countdownEndTime = new Date(gameSession.game_start_countdown_end).getTime();

    const updateCountdown = () => {
      const now = new Date().getTime();
      const timeLeft = Math.max(0, Math.floor((countdownEndTime - now) / 1000));
      setCountdown(timeLeft);

      if (timeLeft <= 0) {
        clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
        // El temporizador ha terminado, redirigir al juego
        navigate('/game', { state: { playerId, sessionId, selectedRole } });
      }
    };

    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
    }
    countdownIntervalRef.current = setInterval(updateCountdown, 1000);
    updateCountdown(); // Llamar una vez inmediatamente para evitar retrasos

    return () => {
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
      }
    };
  }, [gameSession, navigate, playerId, sessionId, selectedRole]);


  const handlePlayerNameSubmit = async () => {
    if (!playerName.trim() || !sessionId) return;

    // Insertar el nuevo jugador en la base de datos
    const { data, error } = await supabase
      .from('players')
      .insert({ name: playerName.trim(), session_id: sessionId })
      .select();

    if (error) {
      console.error("Error creating player:", error.message);
      return;
    }
    setPlayerId(data[0].id);
    fetchPlayersInSession(sessionId); // Actualizar la lista de jugadores
    setShowModal(false); // Cerrar el modal una vez que se ha introducido el nombre
  };

  const handleRoleSelect = async (role) => {
    if (!playerId) return;

    const existingRolePlayer = players.find(p => p.role === role && p.id !== playerId);
    if (existingRolePlayer) {
      alert(`El rol de ${role} ya ha sido tomado por ${existingRolePlayer.name}.`);
      return;
    }

    const { error } = await supabase
      .from('players')
      .update({ role: role, is_ready: true })
      .eq('id', playerId);

    if (error) {
      console.error("Error updating player role:", error.message);
      return;
    }
    setSelectedRole(role);
    fetchPlayersInSession(sessionId); // Actualizar la lista para reflejar el rol
  };

  const handleStartGameCountdown = async () => {
    if (!sessionId) return;

    const now = new Date();
    const countdownEnd = new Date(now.getTime() + 120 * 1000); // 2 minutos desde ahora

    const { error } = await supabase
      .from('game_sessions')
      .update({
        status: 'countdown_roles',
        game_start_countdown_end: countdownEnd.toISOString()
      })
      .eq('id', sessionId);

    if (error) {
      console.error("Error starting countdown:", error.message);
    }
  };

  const isHost = players.length > 0 && players[0].id === playerId;
  const allPlayersReady = players.filter(p => p.role !== 'spectator').every(p => p.is_ready);

  return (
    <div className="home-page">
      <h1>Escape Galáctico</h1>

      {showModal && (
        <PlayerModal
          playerName={playerName}
          setPlayerName={setPlayerName}
          onNameSubmit={handlePlayerNameSubmit}
        />
      )}

      {!showModal && playerId && (
        <div className="game-lobby">
          <h2>Hola, {playerName}!</h2>
          {gameSession && gameSession.status === 'countdown_roles' && countdown > 0 && (
            <div className="countdown">
              El juego comienza en: {Math.floor(countdown / 60).toString().padStart(2, '0')}:{(countdown % 60).toString().padStart(2, '0')}
            </div>
          )}

          <div className="players-list">
            <h3>Jugadores en la sala:</h3>
            <ul>
              {players.map(player => (
                <li key={player.id}>
                  {player.name} - {player.role ? player.role : 'Sin rol'} {player.id === playerId ? '(Tú)' : ''} {player.is_ready ? '✅' : ''}
                </li>
              ))}
            </ul>
          </div>

          <RoleSelector
            selectedRole={selectedRole}
            onSelectRole={handleRoleSelect}
            players={players}
            playerId={playerId}
          />

          {isHost && gameSession && gameSession.status === 'waiting_for_players' && players.length > 0 && (
            <button onClick={handleStartGameCountdown} disabled={!allPlayersReady}>
              Iniciar Temporizador de Roles ({players.filter(p => p.role !== 'spectator').length} / 3 Roles asignados)
            </button>
          )}
           {isHost && !allPlayersReady && gameSession.status === 'waiting_for_players' && players.length > 0 && (
            <p>Espera a que los jugadores elijan sus roles antes de iniciar el temporizador.</p>
           )}
          {gameSession && gameSession.status === 'countdown_roles' && countdown <= 0 && (
            <p>Redirigiendo al juego...</p>
          )}
        </div>
      )}
    </div>
  );
};

export default Home;