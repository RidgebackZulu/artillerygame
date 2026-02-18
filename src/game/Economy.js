// Economy System - Gold, costs, purchases
import { ShellInventory } from '../artillery/Projectile.js';

export class Economy {
    constructor(options = {}) {
        this.gold = options.startingGold || 5000;

        // Inventory
        this.shellInventory = new ShellInventory();
        this.droneCount = 1;

        // Upgrades purchased
        this.upgrades = {
            accuracy: 0,
            reloadSpeed: 0,
            armor: 0,
            range: 0
        };

        // Prices
        this.prices = this.getPrices();
    }

    getPrices() {
        return {
            // Shells
            shells: {
                HE: 50,
                AP: 75,
                SMOKE: 30,
                INCENDIARY: 60,
                CLUSTER: 100,
                GUIDED: 200
            },

            // Drones
            drone: 150,

            // Upgrades (base price, increases each level)
            upgrades: {
                accuracy: 300,
                reloadSpeed: 250,
                armor: 400,
                range: 350
            },

            // Weapon systems
            weapons: {
                mortar: 800,
                howitzer: 1500,
                railgun: 3000
            }
        };
    }

    getGold() {
        return this.gold;
    }

    addGold(amount) {
        this.gold += amount;
    }

    spend(amount) {
        if (this.gold >= amount) {
            this.gold -= amount;
            return true;
        }
        return false;
    }

    canAfford(amount) {
        return this.gold >= amount;
    }

    // Shell purchasing
    buyShells(type, quantity = 1) {
        const price = this.prices.shells[type] * quantity;
        if (!price) return { success: false, reason: 'Invalid shell type' };

        if (this.spend(price)) {
            this.shellInventory.addShells(type, quantity);
            return { success: true, cost: price, quantity };
        }
        return { success: false, reason: 'Not enough gold', cost: price };
    }

    getShellPrice(type) {
        return this.prices.shells[type] || 0;
    }

    // Drone purchasing
    buyDrone() {
        const price = this.prices.drone;
        if (this.spend(price)) {
            this.droneCount++;
            return { success: true, cost: price };
        }
        return { success: false, reason: 'Not enough gold', cost: price };
    }

    useDrone() {
        if (this.droneCount > 0) {
            this.droneCount--;
            return true;
        }
        return false;
    }

    getDroneCount() {
        return this.droneCount;
    }

    // Upgrades
    buyUpgrade(type) {
        const currentLevel = this.upgrades[type] || 0;
        const basePrice = this.prices.upgrades[type];

        if (!basePrice) return { success: false, reason: 'Invalid upgrade type' };

        const price = basePrice * (currentLevel + 1);

        if (this.spend(price)) {
            this.upgrades[type] = currentLevel + 1;
            return { success: true, cost: price, newLevel: this.upgrades[type] };
        }
        return { success: false, reason: 'Not enough gold', cost: price };
    }

    getUpgradeLevel(type) {
        return this.upgrades[type] || 0;
    }

    getUpgradePrice(type) {
        const currentLevel = this.upgrades[type] || 0;
        const basePrice = this.prices.upgrades[type];
        return basePrice ? basePrice * (currentLevel + 1) : 0;
    }

    // Weapon systems
    getWeaponPrice(type) {
        return this.prices.weapons[type] || 0;
    }

    buyWeapon(type) {
        const price = this.prices.weapons[type];
        if (!price) return { success: false, reason: 'Invalid weapon type' };

        if (this.spend(price)) {
            return { success: true, cost: price, weaponType: type };
        }
        return { success: false, reason: 'Not enough gold', cost: price };
    }

    // Sell items
    sellShells(type, quantity = 1) {
        const currentCount = this.shellInventory.getCount(type);
        const actualQuantity = Math.min(quantity, currentCount);

        if (actualQuantity > 0) {
            const value = Math.floor(this.prices.shells[type] * actualQuantity * 0.5);
            for (let i = 0; i < actualQuantity; i++) {
                this.shellInventory.useShell(type);
            }
            this.addGold(value);
            return { success: true, value, quantity: actualQuantity };
        }

        return { success: false, reason: 'No shells to sell' };
    }

    // Get complete inventory for UI
    getInventory() {
        return {
            gold: this.gold,
            shells: this.shellInventory.getAll(),
            drones: this.droneCount,
            upgrades: { ...this.upgrades }
        };
    }

    // Shop catalog for UI
    getShopCatalog() {
        return {
            shells: Object.entries(this.prices.shells).map(([type, price]) => ({
                type,
                price,
                owned: this.shellInventory.getCount(type),
                canAfford: this.canAfford(price)
            })),
            drones: [{
                type: 'drone',
                name: 'Recon Drone',
                price: this.prices.drone,
                owned: this.droneCount,
                canAfford: this.canAfford(this.prices.drone)
            }],
            upgrades: Object.entries(this.prices.upgrades).map(([type, basePrice]) => ({
                type,
                level: this.upgrades[type],
                price: this.getUpgradePrice(type),
                canAfford: this.canAfford(this.getUpgradePrice(type))
            })),
            weapons: Object.entries(this.prices.weapons).map(([type, price]) => ({
                type,
                price,
                canAfford: this.canAfford(price)
            }))
        };
    }
}
