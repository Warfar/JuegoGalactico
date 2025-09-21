import React from 'react';

const Dashboard = ({ shipHealth, shipOxygen, players, currentPlayerId, currentTurnPlayerId }) => {
  return (
    <div className="dashboard">
      <h3>Estado de la Nave</h3>
      <div className="stat-bar">
        <label>Salud de la Nave:</label>
        <div className="progress-container">
          <div className="progress-bar health" style={{ width: `${shipHealth}%` }}></div>
        </div>
        <span>{shipHealth}%</span>
      </div>
      <div className="stat-bar">
        <label>Oxígeno:</label>
        <div className="progress-container">
          <div className="progress-bar oxygen" style={{ width: `${shipOxygen}%` }}></div>
        </div>
        <span>{shipOxygen}%</span>
      </div>

      <h3>Jugadores</h3>
      <ul className="players-dashboard-list">
        {players.map(player => (
          <li key={player.id} className={player.id === currentPlayerId ? 'current-player' : ''}>
            <span className="player-name">{player.name}</span>
            <span className="player-role">({player.role || 'Espectador'})</span>
            <span className="player-position"> - Casilla: {player.current_position}</span>
            {player.id === currentTurnPlayerId && <span className="turn-indicator"> (Tu Turno!)</span>}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default Dashboard;