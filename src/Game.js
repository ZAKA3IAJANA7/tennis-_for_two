import { useState, useEffect, useRef, useCallback } from "react";
import "./Game.css";

// Game settings
const BALL_SIZE = 20;
const PADDLE_WIDTH = 20;
const PADDLE_HEIGHT = 100;
const WIN_SCORE = 5;

const BALL_SPEED = 5;
const ENEMY_SPEED = 7;

export default function Game() {

  // 1. Screen dimensions
  const [size, setSize] = useState({
    width: window.innerWidth,
    height: window.innerHeight
  });

  const { width, height } = size;

  // 2. Game states
  const [score, setScore] = useState({
    player: 0,
    enemy: 0
  });

  const [gameStatus, setGameStatus] = useState("ready");

  const [ball, setBall] = useState({
    x: width / 2,
    y: height / 2,
    dx: 0,
    dy: 0
  });

  const [playerY, setPlayerY] = useState(
    height / 2 - PADDLE_HEIGHT / 2
  );

  const [enemyY, setEnemyY] = useState(
    height / 2 - PADDLE_HEIGHT / 2
  );

  // 3. Refs
  const ballRef = useRef(ball);
  const playerYRef = useRef(playerY);
  const enemyYRef = useRef(enemyY);

  const gameStatusRef = useRef(gameStatus);
  const scoreRef = useRef(score);
  const pausedRef = useRef(true);
  const timeoutRef = useRef(null);

  // Keep refs synchronized
  ballRef.current = ball;
  playerYRef.current = playerY;
  enemyYRef.current = enemyY;
  gameStatusRef.current = gameStatus;
  scoreRef.current = score;

  // 4. Start / Restart game
  const startGame = () => {
    clearTimeout(timeoutRef.current);

    const initialBall = {
      x: width / 2,
      y: height / 2,
      dx: BALL_SPEED,
      dy: Math.random() > 0.5 ? 4 : -4
    };

    const initialScore = {
      player: 0,
      enemy: 0
    };

    ballRef.current = initialBall;
    scoreRef.current = initialScore;

    setBall(initialBall);
    setScore(initialScore);

    const middle = height / 2 - PADDLE_HEIGHT / 2;

    playerYRef.current = middle;
    enemyYRef.current = middle;

    setPlayerY(middle);
    setEnemyY(middle);

    pausedRef.current = false;
    gameStatusRef.current = "running";

    setGameStatus("running");
  };

  // 5. Reset ball after scoring
  const resetBall = useCallback((direction) => {
    pausedRef.current = true;

    const newBall = {
      x: width / 2,
      y: height / 2,
      dx: BALL_SPEED * direction,
      dy: Math.random() > 0.5 ? 4 : -4
    };

    timeoutRef.current = setTimeout(() => {
      if (gameStatusRef.current !== "running") return;

      ballRef.current = newBall;
      setBall(newBall);

      pausedRef.current = false;
    }, 800);

  }, [width, height]);

  // 6. Predict ball position after wall reflections
  const predictBallY = useCallback((b) => {
    const targetX = width - PADDLE_WIDTH - BALL_SIZE;

    const time = (targetX - b.x) / b.dx;

    const predictedY = b.y + b.dy * time;

    const maxY = height - BALL_SIZE;
    const period = 2 * maxY;

    const position =
      ((predictedY % period) + period) % period;

    return position <= maxY
      ? position
      : period - position;

  }, [width, height]);

  // 7. Resize screen
  useEffect(() => {
    const handleResize = () => {
      setSize({
        width: window.innerWidth,
        height: window.innerHeight
      });
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };

  }, []);

  // 8. Reposition elements on resize
  useEffect(() => {
    const middle = height / 2 - PADDLE_HEIGHT / 2;

    playerYRef.current = middle;
    enemyYRef.current = middle;

    setPlayerY(middle);
    setEnemyY(middle);

    const newBall = {
      ...ballRef.current,
      x: width / 2,
      y: height / 2
    };

    ballRef.current = newBall;
    setBall(newBall);

  }, [width, height]);

  // 9. Main game loop
  useEffect(() => {
    const interval = setInterval(() => {

      if (
        gameStatusRef.current !== "running" ||
        pausedRef.current
      ) {
        return;
      }

      const b = ballRef.current;

      let newX = b.x + b.dx;
      let newY = b.y + b.dy;

      let newDx = b.dx;
      let newDy = b.dy;

      // A. Wall collision
      if (newY <= 0) {
        newY = 0;
        newDy = Math.abs(newDy);
      }

      if (newY >= height - BALL_SIZE) {
        newY = height - BALL_SIZE;
        newDy = -Math.abs(newDy);
      }

      // B. Player collision
      if (
        newDx < 0 &&
        newX <= PADDLE_WIDTH &&
        newX + BALL_SIZE >= 0 &&
        newY + BALL_SIZE >= playerYRef.current &&
        newY <= playerYRef.current + PADDLE_HEIGHT
      ) {
        newX = PADDLE_WIDTH;
        newDx = Math.abs(newDx);
      }

      // C. Enemy collision
      if (
        newDx > 0 &&
        newX + BALL_SIZE >= width - PADDLE_WIDTH &&
        newX <= width &&
        newY + BALL_SIZE >= enemyYRef.current &&
        newY <= enemyYRef.current + PADDLE_HEIGHT
      ) {
        newX = width - PADDLE_WIDTH - BALL_SIZE;
        newDx = -Math.abs(newDx);
      }

      // D. Enemy scores
      if (newX + BALL_SIZE < 0) {
        const newScore = {
          ...scoreRef.current,
          enemy: scoreRef.current.enemy + 1
        };

        scoreRef.current = newScore;
        setScore(newScore);

        if (newScore.enemy >= WIN_SCORE) {
          pausedRef.current = true;
          gameStatusRef.current = "lost";
          setGameStatus("lost");
        } else {
          resetBall(-1);
        }

        return;
      }

      // E. Player scores
      if (newX > width) {
        const newScore = {
          ...scoreRef.current,
          player: scoreRef.current.player + 1
        };

        scoreRef.current = newScore;
        setScore(newScore);

        if (newScore.player >= WIN_SCORE) {
          pausedRef.current = true;
          gameStatusRef.current = "won";
          setGameStatus("won");
        } else {
          resetBall(1);
        }

        return;
      }

      // F. Update ball
      const newBall = {
        x: newX,
        y: newY,
        dx: newDx,
        dy: newDy
      };

      ballRef.current = newBall;
      setBall(newBall);

      // G. Enemy predictive AI
      const currentBall = newBall;

      let targetY;

      if (currentBall.dx > 0) {
        const predictedY = predictBallY(currentBall);

        targetY =
          predictedY + BALL_SIZE / 2 - PADDLE_HEIGHT / 2;
      } else {
        targetY = height / 2 - PADDLE_HEIGHT / 2;
      }

      targetY = Math.max(
        0,
        Math.min(targetY, height - PADDLE_HEIGHT)
      );

      const currentEnemyY = enemyYRef.current;

      let nextEnemyY = currentEnemyY;

      if (targetY > currentEnemyY + 3) {
        nextEnemyY = Math.min(
          currentEnemyY + ENEMY_SPEED,
          targetY
        );
      }

      if (targetY < currentEnemyY - 3) {
        nextEnemyY = Math.max(
          currentEnemyY - ENEMY_SPEED,
          targetY
        );
      }

      enemyYRef.current = nextEnemyY;
      setEnemyY(nextEnemyY);

    }, 16);

    return () => clearInterval(interval);

  }, [width, height, predictBallY, resetBall]);

  // 10. Player keyboard controls
  useEffect(() => {
    const handleKey = (e) => {
      if (gameStatusRef.current !== "running") return;

      if (e.code === "ArrowUp") {
        e.preventDefault();

        const nextY = Math.max(
          playerYRef.current - 20,
          0
        );

        playerYRef.current = nextY;
        setPlayerY(nextY);
      }

      if (e.code === "ArrowDown") {
        e.preventDefault();

        const nextY = Math.min(
          playerYRef.current + 20,
          height - PADDLE_HEIGHT
        );

        playerYRef.current = nextY;
        setPlayerY(nextY);
      }
    };

    window.addEventListener("keydown", handleKey);

    return () => {
      window.removeEventListener("keydown", handleKey);
    };

  }, [height]);

  // 11. Cleanup timeout
  useEffect(() => {
    return () => clearTimeout(timeoutRef.current);
  }, []);

  // 12. Render
  return (
    <div className="game">

      {/* Score */}
      <div className="score">
        <span>{score.player}</span>
        <span>:</span>
        <span>{score.enemy}</span>
      </div>

      {/* Ball */}
      <div
        className="ball"
        style={{
          left: ball.x,
          top: ball.y
        }}
      />

      {/* Player */}
      <div
        className="paddle playeer"
        style={{
          left: 0,
          top: playerY
        }}
      />

      {/* Enemy */}
      <div
        className="paddle enemy"
        style={{
          left: width - PADDLE_WIDTH,
          top: enemyY
        }}
      />

      {/* Start / Game Over Screen */}
      {gameStatus !== "running" && (
        <div className="overlay">

          {gameStatus === "ready" && (
            <>
              <h1>PONG</h1>
              <p>Ready to play?</p>
            </>
          )}

          {gameStatus === "won" && (
            <>
              <h1 className="win">YOU WIN!</h1>
              <p>Congratulations! You defeated the computer.</p>
            </>
          )}

          {gameStatus === "lost" && (
            <>
              <h1 className="lose">GAME OVER</h1>
              <p>You lost! Try again.</p>
            </>
          )}

          <button
            className="start-button"
            onClick={startGame}
          >
            {gameStatus === "ready" ? "START GAME" : "PLAY AGAIN"}
          </button>

        </div>
      )}

    </div>
  );
}