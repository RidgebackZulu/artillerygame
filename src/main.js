// Artillery Command - Main Game Entry
import * as THREE from 'three';
import { Game } from './game/Game.js';

// Initialize game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  const game = new Game();
  game.init();
  
  // Expose to window for debugging
  window.game = game;
});
