// Turn Manager - Controls the flow of turns
export class TurnManager {
    constructor(game) {
        this.game = game;

        this.turnNumber = 1;
        this.currentPhase = 'player'; // 'player', 'enemy', 'resolution'
        this.isPlayerTurn = true;

        this.actionsThisTurn = 0;
        this.maxActionsPerTurn = 1;

        this.turnHistory = [];

        // Events
        this.onTurnStart = null;
        this.onTurnEnd = null;
        this.onPhaseChange = null;
    }

    startGame() {
        this.turnNumber = 1;
        this.currentPhase = 'player';
        this.isPlayerTurn = true;

        this.game.uiManager.showMessage('Your turn. Choose an action.', 'info');
        this.game.uiManager.updateTurn(this.turnNumber);

        if (this.onTurnStart) this.onTurnStart(this.turnNumber);
    }

    performAction(action) {
        if (!this.isPlayerTurn) return { success: false, reason: 'Not your turn' };
        if (this.actionsThisTurn >= this.maxActionsPerTurn) {
            return { success: false, reason: 'No actions remaining' };
        }

        // Record action
        this.turnHistory.push({
            turn: this.turnNumber,
            phase: 'player',
            action
        });

        this.actionsThisTurn++;

        return { success: true };
    }

    endPlayerTurn() {
        console.log('[TurnManager] Ending player turn');
        this.isPlayerTurn = false;
        this.currentPhase = 'enemy';

        this.game.uiManager.showMessage('Enemy turn...', 'warning');

        // Process enemy turn after delay
        setTimeout(() => {
            this.processEnemyTurn();
        }, 1000);
    }

    processEnemyTurn() {
        console.log('[TurnManager] Processing enemy turn');
        try {
            // AI takes action
            const aiAction = this.game.aiCommander.takeTurn({
                turn: this.turnNumber,
                enemyGold: this.game.economy.gold * 0.8, // AI has slightly less gold
                playerBase: this.game.playerBase,
                playerArtillery: this.game.playerArtillery
            });

            console.log('[TurnManager] AI decided:', aiAction.action);

            // Execute AI action
            this.executeAIAction(aiAction);

            // Record action
            this.turnHistory.push({
                turn: this.turnNumber,
                phase: 'enemy',
                action: aiAction
            });
        } catch (error) {
            console.error('[TurnManager] Error in AI turn:', error);
            this.game.uiManager.showMessage('Enemy passed.', 'info');
        }

        // After AI action animation complete, resolve turn
        setTimeout(() => {
            this.resolveTurn();
        }, 2000);
    }

    executeAIAction(aiAction) {
        switch (aiAction.action) {
            case 'fire':
                this.game.uiManager.showMessage(`Enemy fires at ${aiAction.targetDescription}!`, 'danger');
                this.game.fireProjectile(aiAction.artillery, {
                    ...aiAction.params,
                    team: 'enemy'
                });
                break;

            case 'build':
                this.game.uiManager.showMessage('Enemy is constructing...', 'warning');
                this.game.enemyBase.build(aiAction.buildingType, aiAction.position, 99999);
                break;

            case 'drone':
                this.game.uiManager.showMessage('Enemy launches drone!', 'warning');
                this.game.launchDrone('enemy', aiAction.waypoints);
                this.game.aiCommander.setDroneStatus(true);
                break;

            case 'move':
                this.game.uiManager.showMessage('Enemy repositioning...', 'warning');
                aiAction.artillery.move(aiAction.direction, aiAction.distance);
                break;

            default:
                this.game.uiManager.showMessage('Enemy passes.', 'info');
        }
    }

    resolveTurn() {
        console.log('[TurnManager] Resolving turn', this.turnNumber);
        this.currentPhase = 'resolution';

        // Process end-of-turn effects
        this.processIncome();
        this.processRepairs();
        this.processDrones();

        // Advance turn
        this.turnNumber++;
        this.actionsThisTurn = 0;
        this.currentPhase = 'player';
        this.isPlayerTurn = true;

        console.log('[TurnManager] New turn started:', this.turnNumber, 'isPlayerTurn:', this.isPlayerTurn);

        // Update UI
        this.game.uiManager.updateTurn(this.turnNumber);
        this.game.uiManager.showMessage(`Turn ${this.turnNumber}. Your action.`, 'info');
        this.game.uiManager.updateGold(this.game.economy.gold);

        if (this.onTurnEnd) this.onTurnEnd(this.turnNumber - 1);
        if (this.onTurnStart) this.onTurnStart(this.turnNumber);
    }

    processIncome() {
        // Player income from buildings
        const playerIncome = this.game.playerBase.getIncome();
        this.game.economy.addGold(playerIncome);

        if (playerIncome > 0) {
            this.game.uiManager.showMessage(`+${playerIncome} gold from buildings`, 'success');
        }
    }

    processRepairs() {
        // Auto-repair from repair bays
        const repairBays = this.game.playerBase.buildings.filter(b => b.type === 'repair_bay');

        for (const repairBay of repairBays) {
            if (repairBay.health <= 0) continue;

            // Find nearby damaged buildings
            for (const building of this.game.playerBase.buildings) {
                if (building === repairBay) continue;
                if (building.health >= building.maxHealth) continue;

                const distance = building.position.distanceTo(repairBay.position);
                if (distance < 100) {
                    // Repair 10% of max health
                    const repairAmount = building.maxHealth * 0.1;
                    building.health = Math.min(building.maxHealth, building.health + repairAmount);
                }
            }
        }
    }

    processDrones() {
        // Update drone fuel, check if crashed
        if (this.game.playerDrone) {
            if (this.game.playerDrone.fuel <= 0 || this.game.playerDrone.isDestroyed) {
                this.game.playerDrone = null;
                this.game.uiManager.showMessage('Drone lost!', 'warning');
            }
        }

        if (this.game.enemyDrone) {
            if (this.game.enemyDrone.fuel <= 0 || this.game.enemyDrone.isDestroyed) {
                this.game.enemyDrone = null;
                this.game.aiCommander.setDroneStatus(false);
            }
        }
    }

    canPlayerAct() {
        return this.isPlayerTurn && this.actionsThisTurn < this.maxActionsPerTurn;
    }

    getTurnInfo() {
        return {
            number: this.turnNumber,
            phase: this.currentPhase,
            isPlayerTurn: this.isPlayerTurn,
            actionsRemaining: this.maxActionsPerTurn - this.actionsThisTurn
        };
    }
}
