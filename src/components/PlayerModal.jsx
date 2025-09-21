import React from 'react';

const PlayerModal = ({ playerName, setPlayerName, onNameSubmit }) => {
  const handleSubmit = (e) => {
    e.preventDefault();
    onNameSubmit();
  };

  return (
    <div className="modal">
      <div className="modal-content">
        <h2>Ingresa tu nombre</h2>
        <form onSubmit={handleSubmit}>
          <input
            type="text"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="Tu nombre de jugador"
            required
          />
          <button type="submit">Unirse al Juego</button>
        </form>
      </div>
    </div>
  );
};

export default PlayerModal;