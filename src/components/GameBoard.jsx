import React from 'react';

const GameBoard = ({ players, totalCells }) => {
  const cells = Array.from({ length: totalCells }, (_, i) => i + 1);

  // Función para obtener los jugadores en una celda específica
  const getPlayersInCell = (cellNumber) => {
    return players.filter(p => p.current_position === cellNumber);
  };

  return (
    <div className="game-board">
      {cells.map(cell => (
        <div
          key={cell}
          className={`board-cell ${cell === totalCells ? 'final-cell' : ''}`}
        >
          <span className="cell-number">{cell}</span>
          <div className="players-on-cell">
            {getPlayersInCell(cell).map(player => (
              <div key={player.id} className="player-token" title={player.name}>
                {player.name[0]}{player.name.split(' ').length > 1 ? player.name.split(' ')[1][0] : ''}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

export default GameBoard;