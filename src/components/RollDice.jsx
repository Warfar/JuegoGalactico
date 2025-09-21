import React, { useState } from 'react';

const RollDice = ({ onRoll, disabled }) => {
  const [rolling, setRolling] = useState(false);
  const [diceValue, setDiceValue] = useState(1);

  const handleRoll = () => {
    if (disabled || rolling) return;

    setRolling(true);
    const rolls = 20; // Número de "rolls" visuales antes de la tirada final
    let currentRoll = 0;
    const interval = setInterval(() => {
      setDiceValue(Math.floor(Math.random() * 6) + 1); // Simula el dado girando
      currentRoll++;
      if (currentRoll >= rolls) {
        clearInterval(interval);
        const finalValue = Math.floor(Math.random() * 6) + 1; // Resultado final
        setDiceValue(finalValue);
        setTimeout(() => { // Pequeño retraso para ver el resultado final
          onRoll(finalValue);
          setRolling(false);
        }, 500);
      }
    }, 100);
  };

  return (
    <div className="roll-dice-container">
      <h3>Tirar Dado</h3>
      <div className={`dice ${rolling ? 'rolling' : ''}`}>
        {diceValue}
      </div>
      <button onClick={handleRoll} disabled={disabled || rolling}>
        {rolling ? 'Rodando...' : 'Tirar Dado'}
      </button>
    </div>
  );
};

export default RollDice;