import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import useGameLogic from '../hooks/useGameLogic'; // Importar el nuevo hook
import GameBoard from '../components/GameBoard';
import Dashboard from '../components/Dashboard';
import EventLog from '../components/EventLog';
import RollDice from '../components/RollDice';
import EndGameAnimation from '../components/EndGameAnimation';

const Game = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { playerId, sessionId } = location.state || {}; // selectedRole ya no es necesario aquí, lo obtendrá el hook

  // Usar el custom hook para toda la lógica del juego
  const {
    players,
    gameSession,
    countdown,
    isGameStarted,
    gameOver,
    gameWon,
    showGameStartCountdown,
    selectedRole, // Ahora viene del hook
    addEvent, // Si necesitas añadir eventos desde aquí (ej. en el futuro)
    handleRollDice,
    handleStartGameNow,
    handleResetGame,
  } = useGameLogic(sessionId, playerId, navigate); // Pasar navigate al hook

  if (!playerId || !sessionId) {
    // Redirección si faltan datos, ya manejado en el hook también, pero bueno tenerlo como fallback
    navigate('/');
    return null;
  }

  const isMyTurn = gameSession && gameSession.current_turn_player_id === playerId && selectedRole !== 'spectator';
  const displayCountdown = showGameStartCountdown && !isGameStarted && gameSession && (gameSession.status === 'countdown_roles' || gameSession.status === 'playing');

  // Determinar si soy el anfitrión para mostrar el botón de inicio de juego anticipado
  const activePlayers = players.filter(p => p.role !== 'spectator');
  const isHost = activePlayers.length > 0 && activePlayers[0].id === playerId;

  return (
    <div className="game-page-container">
      {gameOver && <EndGameAnimation gameWon={gameWon} onReset={handleResetGame} />}

      {!gameOver && (
        <>
          <h1 className="game-title">Escape Galáctico</h1>

          <div className="game-header">
            {displayCountdown && countdown > 0 && (
              <div className="game-start-countdown">
                El juego en el tablero comienza en: {Math.floor(countdown / 60).toString().padStart(2, '0')}:{(countdown % 60).toString().padStart(2, '0')}
              </div>
            )}
            {displayCountdown && countdown <= 0 && <p>¡El juego ha comenzado!</p>}

            {!isGameStarted && isHost && players.length > 0 && !displayCountdown && (
                <button onClick={handleStartGameNow} className="start-game-now-button">
                  Iniciar Juego Ahora
                </button>
            )}

            <button onClick={handleResetGame} className="reset-game-button">
              Reiniciar Juego
            </button>
          </div>

          <div className="game-main-content">
            <div className="game-left-panel">
              {gameSession && (
                <Dashboard
                  shipHealth={gameSession.ship_health}
                  shipOxygen={gameSession.ship_oxygen}
                  players={players}
                  currentPlayerId={playerId}
                  currentTurnPlayerId={gameSession.current_turn_player_id}
                />
              )}
              {isGameStarted && selectedRole !== 'spectator' && (
                 <RollDice onRoll={handleRollDice} disabled={!isMyTurn || gameOver} />
              )}
              {isGameStarted && !isMyTurn && selectedRole !== 'spectator' && (
                <p className="turn-indicator">Esperando el turno de {players.find(p => p.id === gameSession.current_turn_player_id)?.name || 'otro jugador'}...</p>
              )}
               {selectedRole === 'spectator' && <p className="spectator-message">Eres un espectador. Observa la partida.</p>}
            </div>

            <div className="game-board-container">
              <GameBoard players={players} currentPlayerId={playerId} totalCells={60} />
            </div>

            <div className="game-right-panel">
              {gameSession && <EventLog events={gameSession.event_log} />}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Game;