import React from 'react';

const ROLES = [
  { id: 'pilot', name: 'Piloto', description: 'Controla la nave y sus movimientos.' },
  { id: 'engineer', name: 'Ingeniero', description: 'Repara la nave y gestiona los sistemas.' },
  { id: 'medic', name: 'Médico', description: 'Encargado de la salud de la tripulación y recursos vitales.' }
];

const RoleSelector = ({ selectedRole, onSelectRole, players, playerId }) => {
  const getPlayerForRole = (roleId) => {
    return players.find(p => p.role === roleId);
  };

  const isRoleTaken = (roleId) => {
    return getPlayerForRole(roleId) !== undefined;
  };

  const isMyRole = (roleId) => {
    return selectedRole === roleId;
  };

  return (
    <div className="role-selector">
      <h3>Selecciona tu rol:</h3>
      <div className="roles-grid">
        {ROLES.map(role => (
          <button
            key={role.id}
            className={`role-button ${isMyRole(role.id) ? 'selected' : ''} ${isRoleTaken(role.id) && !isMyRole(role.id) ? 'taken' : ''}`}
            onClick={() => onSelectRole(role.id)}
            disabled={isRoleTaken(role.id) && !isMyRole(role.id)}
          >
            <h4>{role.name}</h4>
            <p>{role.description}</p>
            {isRoleTaken(role.id) && !isMyRole(role.id) && (
              <span className="role-taken-by">Tomado por: {getPlayerForRole(role.id)?.name}</span>
            )}
            {isMyRole(role.id) && <span className="role-selected-tag">¡Tu rol!</span>}
          </button>
        ))}
        <button
          className={`role-button spectator ${isMyRole('spectator') ? 'selected' : ''}`}
          onClick={() => onSelectRole('spectator')}
        >
          <h4>Espectador</h4>
          <p>Solo observa la acción sin participar activamente.</p>
          {isMyRole('spectator') && <span className="role-selected-tag">¡Tu rol!</span>}
        </button>
      </div>
    </div>
  );
};

export default RoleSelector;