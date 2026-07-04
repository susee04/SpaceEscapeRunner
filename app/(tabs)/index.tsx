import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;

// ---- Spaceship constants ----
const SHIP_WIDTH = 60;
const SHIP_HEIGHT = 60;
const SHIP_BOTTOM_OFFSET = 120;
const MOVE_STEP = 30;

// ---- Asteroid constants ----
const ASTEROID_SIZE = 40;
const FALL_SPEED = 6;
const LOOP_INTERVAL = 30;

// ---- Storage key (constant avoids typo bugs like "highscore" vs "highScore") ----
const HIGH_SCORE_KEY = 'highScore';

export default function Index() {
  const [score, setScore] = useState<number>(0);
  const [highScore, setHighScore] = useState<number>(0);
  const [gameStarted, setGameStarted] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);

  const [positionX, setPositionX] = useState<number>(
    (SCREEN_WIDTH - SHIP_WIDTH) / 2
  );

  const [asteroidX, setAsteroidX] = useState<number>(
    Math.random() * (SCREEN_WIDTH - ASTEROID_SIZE)
  );
  const [asteroidY, setAsteroidY] = useState<number>(0);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const shipTopY = SCREEN_HEIGHT - SHIP_BOTTOM_OFFSET - SHIP_HEIGHT;

  // ---- LOAD HIGH SCORE ONCE, WHEN APP STARTS ----
  // Empty dependency array [] = run only once, similar to componentDidMount.
  useEffect(() => {
    const loadHighScore = async () => {
      try {
        const savedValue = await AsyncStorage.getItem(HIGH_SCORE_KEY);
        if (savedValue !== null) {
          setHighScore(parseInt(savedValue, 10));
        }
        // If null, no high score has ever been saved — keep default 0.
      } catch (error) {
        console.log('Failed to load high score:', error);
      }
    };
    loadHighScore();
  }, []);

  // ---- SAVE HIGH SCORE TO STORAGE ----
  const saveHighScore = async (newHighScore: number) => {
    try {
      await AsyncStorage.setItem(HIGH_SCORE_KEY, String(newHighScore));
    } catch (error) {
      console.log('Failed to save high score:', error);
    }
  };

  // ---- GAME LOOP ----
  useEffect(() => {
    if (gameStarted && !gameOver) {
      intervalRef.current = setInterval(() => {
        setAsteroidY((prevY) => {
          const nextY = prevY + FALL_SPEED;

          // ---- COLLISION CHECK (AABB) ----
          const shipLeft = positionX;
          const shipRight = positionX + SHIP_WIDTH;
          const shipTop = shipTopY;
          const shipBottom = shipTopY + SHIP_HEIGHT;

          const asteroidLeft = asteroidX;
          const asteroidRight = asteroidX + ASTEROID_SIZE;
          const asteroidTop = nextY;
          const asteroidBottom = nextY + ASTEROID_SIZE;

          const isColliding =
            shipLeft < asteroidRight &&
            shipRight > asteroidLeft &&
            shipTop < asteroidBottom &&
            shipBottom > asteroidTop;

          if (isColliding) {
            setGameOver(true);
            setGameStarted(false);

            // Check and persist high score right when the game ends.
            // Nesting functional updaters lets us safely read both
            // score and highScore's latest values at the same moment.
            setScore((currentScore) => {
              setHighScore((prevHigh) => {
                if (currentScore > prevHigh) {
                  saveHighScore(currentScore);
                  return currentScore;
                }
                return prevHigh;
              });
              return currentScore;
            });

            return nextY;
          }

          // ---- Asteroid reached bottom without collision ----
          if (nextY > SCREEN_HEIGHT) {
            setScore((prevScore) => prevScore + 1);
            setAsteroidX(Math.random() * (SCREEN_WIDTH - ASTEROID_SIZE));
            return 0;
          }

          return nextY;
        });
      }, LOOP_INTERVAL);
    }

    // Cleanup: prevents intervals from stacking on top of each other
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [gameStarted, gameOver, positionX, asteroidX, shipTopY]);

  // ---- START / RESTART (shared logic — DRY principle) ----
  const handleStart = () => {
    setScore(0);
    setGameOver(false);
    setAsteroidY(0);
    setAsteroidX(Math.random() * (SCREEN_WIDTH - ASTEROID_SIZE));
    setPositionX((SCREEN_WIDTH - SHIP_WIDTH) / 2);
    setGameStarted(true);
  };

  const moveLeft = () => {
    setPositionX((prev) => Math.max(0, prev - MOVE_STEP));
  };

  const moveRight = () => {
    setPositionX((prev) =>
      Math.min(SCREEN_WIDTH - SHIP_WIDTH, prev + MOVE_STEP)
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Space Escape Runner</Text>

      <Text style={styles.score}>Score: {score}</Text>
      <Text style={styles.highScore}>High Score: {highScore}</Text>

      {!gameStarted && !gameOver && (
        <TouchableOpacity style={styles.startButton} onPress={handleStart}>
          <Text style={styles.startButtonText}>Start Game</Text>
        </TouchableOpacity>
      )}

      {gameOver && (
        <View style={styles.gameOverBox}>
          <Text style={styles.gameOverText}>Game Over</Text>
          <Text style={styles.finalScoreText}>Final Score: {score}</Text>
          <Text style={styles.finalScoreText}>High Score: {highScore}</Text>
          <TouchableOpacity style={styles.startButton} onPress={handleStart}>
            <Text style={styles.startButtonText}>Restart Game</Text>
          </TouchableOpacity>
        </View>
      )}

      {gameStarted && !gameOver && (
        <View style={[styles.asteroid, { left: asteroidX, top: asteroidY }]} />
      )}

      <View style={[styles.spaceshipWrapper, { left: positionX }]}>
        <View style={styles.nose} />
        <View style={styles.body} />
        <View style={styles.wingLeft} />
        <View style={styles.wingRight} />
      </View>

      <View style={styles.controls}>
        <TouchableOpacity style={styles.controlButton} onPress={moveLeft}>
          <Text style={styles.controlText}>◀ Move Left</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.controlButton} onPress={moveRight}>
          <Text style={styles.controlText}>Move Right ▶</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0E23',
    alignItems: 'center',
    paddingTop: 60,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  score: {
    fontSize: 18,
    color: '#00D9FF',
    marginTop: 12,
  },
  highScore: {
    fontSize: 14,
    color: '#FFD60A',
    marginTop: 4,
  },
  startButton: {
    marginTop: 24,
    backgroundColor: '#00D9FF',
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 10,
  },
  startButtonText: {
    color: '#0B0E23',
    fontWeight: '700',
    fontSize: 16,
  },
  gameOverBox: {
    position: 'absolute',
    top: '40%',
    alignItems: 'center',
    backgroundColor: '#1E223B',
    paddingVertical: 24,
    paddingHorizontal: 32,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FF4D4D',
  },
  gameOverText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FF4D4D',
    marginBottom: 8,
  },
  finalScoreText: {
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  asteroid: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#A0522D',
    borderWidth: 2,
    borderColor: '#5C3A21',
  },
  spaceshipWrapper: {
    position: 'absolute',
    bottom: 120,
    width: SHIP_WIDTH,
    alignItems: 'center',
  },
  nose: {
    width: 0,
    height: 0,
    borderLeftWidth: 15,
    borderRightWidth: 15,
    borderBottomWidth: 25,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#00D9FF',
  },
  body: {
    width: 30,
    height: 35,
    backgroundColor: '#3A86FF',
    borderRadius: 6,
    marginTop: -2,
  },
  wingLeft: {
    position: 'absolute',
    bottom: 5,
    left: -12,
    width: 0,
    height: 0,
    borderTopWidth: 15,
    borderBottomWidth: 15,
    borderRightWidth: 15,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderRightColor: '#8338EC',
  },
  wingRight: {
    position: 'absolute',
    bottom: 5,
    right: -12,
    width: 0,
    height: 0,
    borderTopWidth: 15,
    borderBottomWidth: 15,
    borderLeftWidth: 15,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: '#8338EC',
  },
  controls: {
    position: 'absolute',
    bottom: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '80%',
  },
  controlButton: {
    backgroundColor: '#1E223B',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#00D9FF',
  },
  controlText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});