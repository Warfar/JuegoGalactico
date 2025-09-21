import React from 'react';
import Lottie from 'lottie-react'; // Necesitarás instalar lottie-react
import successAnimation from '../assets/success_animation.json'; // Crea un archivo JSON de Lottie
import failureAnimation from '../assets/failure_animation.json'; // Crea un archivo JSON de Lottie

const EndGameAnimation = ({ gameWon, onReset }) => {
  // Para las animaciones de Lottie, necesitas un archivo .json de Lottie.
  // Puedes encontrar muchos en LottieFiles (lottiefiles.com) y descargarlos.
  // Guarda uno de éxito (ej. nave despegando, celebración) y otro de fracaso (ej. explosión, nave estrellándose)
  // en la carpeta `src/assets`. Si no quieres Lottie, puedes usar imágenes GIF o CSS.

  return (
    <div className="end-game-screen">
      <div className="end-game-content">
        {gameWon ? (
          <>
            <h2>¡Felicidades, Comandantes!</h2>
            <h3>Han salvado la nave y escapado de la galaxia.</h3>
            {/* Si tienes Lottie, descomenta esto */}
            {/* <Lottie animationData={successAnimation} loop={false} style={{ height: 200 }} /> */}
            <p>¡El universo les agradece su valentía!</p>
             <div className="end-game-animation-placeholder success">
                🎉 Nave Salvada 🎉
             </div>
             
          </>
        ) : (
          <>
            <h2>¡Misión Fallida!</h2>
            <h3>La nave ha sucumbido a los peligros del espacio.</h3>
            {/* Si tienes Lottie, descomenta esto */}
            {/* <Lottie animationData={failureAnimation} loop={false} style={{ height: 200 }} /> */}
            <p>¡Pero la galaxia siempre necesita héroes valientes!</p>
            <div className="end-game-animation-placeholder failure">
                💥 Nave Destruida 💥
            </div>
          </>
        )}
        <button onClick={onReset} className="reset-button">Volver al Inicio</button>
      </div>
    </div>
  );
};

export default EndGameAnimation;