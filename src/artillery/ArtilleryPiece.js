// Artillery Piece - The main weapon system
import * as THREE from 'three';

export class ArtilleryPiece {
    constructor(options = {}) {
        this.position = options.position || new THREE.Vector3(0, 0, 0);
        this.team = options.team || 'player';
        this.type = options.type || 'howitzer';

        // Aiming state
        this.azimuth = 0; // Degrees
        this.elevation = 45; // Degrees
        this.power = 5; // Charge level 1-7

        // Stats based on type
        this.stats = this.getStats();

        // Health
        this.health = this.stats.maxHealth;
        this.maxHealth = this.stats.maxHealth;

        // State
        this.isLoaded = false;
        this.currentShell = null;
        this.isBreechOpen = false;
        this.isFiring = false;
        this.recoilProgress = 0;

        // Visual
        this.group = new THREE.Group();
        this.barrel = null;
        this.turret = null;
        this.breech = null;

        // Bounding box for collision
        this.boundingBox = new THREE.Box3();

        this.createMesh();
        this.updatePosition();
    }

    getStats() {
        const stats = {
            howitzer: {
                maxHealth: 100,
                range: 5000,
                accuracy: 0.85,
                reloadTime: 3,
                moveSpeed: 20,
                value: 500
            },
            mortar: {
                maxHealth: 60,
                range: 2000,
                accuracy: 0.75,
                reloadTime: 2,
                moveSpeed: 30,
                value: 300
            },
            railgun: {
                maxHealth: 80,
                range: 8000,
                accuracy: 0.95,
                reloadTime: 5,
                moveSpeed: 10,
                value: 1000
            }
        };

        return stats[this.type] || stats.howitzer;
    }

    createMesh() {
        // Base platform
        const baseGeometry = new THREE.BoxGeometry(8, 1, 10);
        const baseMaterial = new THREE.MeshStandardMaterial({
            color: this.team === 'player' ? 0x445544 : 0x554444,
            roughness: 0.8,
            metalness: 0.3
        });
        const base = new THREE.Mesh(baseGeometry, baseMaterial);
        base.castShadow = true;
        base.receiveShadow = true;
        this.group.add(base);

        // Turret (rotates for azimuth)
        this.turret = new THREE.Group();
        this.turret.position.y = 1;

        // Turret body
        const turretGeometry = new THREE.CylinderGeometry(2.5, 3, 2, 8);
        const turretMaterial = new THREE.MeshStandardMaterial({
            color: this.team === 'player' ? 0x556655 : 0x665555,
            roughness: 0.7,
            metalness: 0.4
        });
        const turretMesh = new THREE.Mesh(turretGeometry, turretMaterial);
        turretMesh.castShadow = true;
        this.turret.add(turretMesh);

        // Barrel assembly (rotates for elevation)
        this.barrel = new THREE.Group();
        this.barrel.position.set(0, 0.5, 0);

        // Main barrel
        const barrelGeometry = new THREE.CylinderGeometry(0.4, 0.5, 12, 16);
        const barrelMaterial = new THREE.MeshStandardMaterial({
            color: 0x333333,
            roughness: 0.5,
            metalness: 0.7
        });
        const barrelMesh = new THREE.Mesh(barrelGeometry, barrelMaterial);
        barrelMesh.rotation.x = Math.PI / 2;
        barrelMesh.position.z = 6;
        barrelMesh.castShadow = true;
        this.barrel.add(barrelMesh);

        // Muzzle brake
        const muzzleGeometry = new THREE.CylinderGeometry(0.6, 0.6, 1.5, 16);
        const muzzleMesh = new THREE.Mesh(muzzleGeometry, barrelMaterial);
        muzzleMesh.rotation.x = Math.PI / 2;
        muzzleMesh.position.z = 12;
        muzzleMesh.castShadow = true;
        this.barrel.add(muzzleMesh);

        // Breech
        const breechGeometry = new THREE.BoxGeometry(1.5, 1.5, 2);
        this.breech = new THREE.Mesh(breechGeometry, turretMaterial);
        this.breech.position.z = -1;
        this.barrel.add(this.breech);

        // Recoil mechanism
        const recoilGeometry = new THREE.CylinderGeometry(0.3, 0.3, 3, 8);
        const recoilMesh = new THREE.Mesh(recoilGeometry, barrelMaterial);
        recoilMesh.rotation.x = Math.PI / 2;
        recoilMesh.position.set(0.8, 0, 2);
        this.barrel.add(recoilMesh);

        const recoilMesh2 = recoilMesh.clone();
        recoilMesh2.position.set(-0.8, 0, 2);
        this.barrel.add(recoilMesh2);

        this.turret.add(this.barrel);
        this.group.add(this.turret);

        // Wheels
        const wheelGeometry = new THREE.CylinderGeometry(1.2, 1.2, 0.5, 16);
        const wheelMaterial = new THREE.MeshStandardMaterial({
            color: 0x222222,
            roughness: 0.9
        });

        const positions = [
            [-4, 0, -4], [-4, 0, 4], [4, 0, -4], [4, 0, 4]
        ];

        positions.forEach(pos => {
            const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
            wheel.rotation.z = Math.PI / 2;
            wheel.position.set(...pos);
            wheel.castShadow = true;
            this.group.add(wheel);
        });

        // Team indicator
        const indicatorGeometry = new THREE.ConeGeometry(0.5, 1, 4);
        const indicatorMaterial = new THREE.MeshBasicMaterial({
            color: this.team === 'player' ? 0x00ff00 : 0xff0000
        });
        const indicator = new THREE.Mesh(indicatorGeometry, indicatorMaterial);
        indicator.position.y = 4;
        this.group.add(indicator);

        // Update bounding box
        this.boundingBox.setFromObject(this.group);
    }

    updatePosition() {
        this.group.position.copy(this.position);
        this.boundingBox.setFromObject(this.group);
    }

    setAzimuth(degrees) {
        this.azimuth = degrees % 360;
        this.turret.rotation.y = -degrees * (Math.PI / 180);
    }

    setElevation(degrees) {
        this.elevation = Math.max(0, Math.min(85, degrees));
        this.barrel.rotation.x = -this.elevation * (Math.PI / 180);
    }

    setPower(level) {
        this.power = Math.max(1, Math.min(7, level));
    }

    openBreech() {
        if (!this.isFiring) {
            this.isBreechOpen = true;
            return true;
        }
        return false;
    }

    closeBreech() {
        if (this.isLoaded) {
            this.isBreechOpen = false;
            return true;
        }
        return false;
    }

    loadShell(shellType) {
        if (this.isBreechOpen && !this.isLoaded) {
            this.currentShell = shellType;
            this.isLoaded = true;
            return true;
        }
        return false;
    }

    canFire() {
        return this.isLoaded && !this.isBreechOpen && !this.isFiring;
    }

    fire() {
        if (this.canFire()) {
            this.isFiring = true;
            this.recoilProgress = 0;
            this.isLoaded = false;
            const shell = this.currentShell;
            this.currentShell = null;
            return shell;
        }
        return null;
    }

    getMuzzlePosition() {
        // Get the world position of the barrel muzzle
        const muzzleLocal = new THREE.Vector3(0, 0, 12);
        const muzzleWorld = new THREE.Vector3();

        // Apply barrel rotation
        muzzleLocal.applyAxisAngle(new THREE.Vector3(1, 0, 0), -this.elevation * (Math.PI / 180));

        // Apply turret rotation
        muzzleLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.azimuth * (Math.PI / 180));

        // Add world position
        muzzleWorld.copy(this.position).add(muzzleLocal);
        muzzleWorld.y += 1.5; // Height of turret

        return muzzleWorld;
    }

    getAimDirection() {
        const dir = new THREE.Vector3(0, 0, 1);

        // Apply elevation
        dir.applyAxisAngle(new THREE.Vector3(1, 0, 0), -this.elevation * (Math.PI / 180));

        // Apply azimuth
        dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.azimuth * (Math.PI / 180));

        return dir.normalize();
    }

    update(delta) {
        // Update recoil animation
        if (this.isFiring) {
            this.recoilProgress += delta * 2;

            if (this.recoilProgress < 0.5) {
                // Recoil back
                this.barrel.position.z = -this.recoilProgress * 2;
            } else if (this.recoilProgress < 1) {
                // Return forward
                this.barrel.position.z = -(1 - this.recoilProgress) * 2;
            } else {
                this.barrel.position.z = 0;
                this.isFiring = false;
            }
        }
    }

    takeDamage(amount) {
        this.health -= amount;

        // Visual damage feedback
        if (this.health < this.maxHealth * 0.5) {
            // Add smoke particle effect, change color, etc.
            this.group.traverse(child => {
                if (child.material) {
                    child.material.color.multiplyScalar(0.95);
                }
            });
        }

        return this.health <= 0;
    }

    move(direction, distance) {
        const maxDistance = this.stats.moveSpeed;
        const actualDistance = Math.min(distance, maxDistance);

        const movement = direction.clone().normalize().multiplyScalar(actualDistance);
        this.position.add(movement);
        this.updatePosition();

        return actualDistance;
    }

    calculateRange() {
        // Simplified range calculation based on elevation and power
        const velocity = this.power * 100; // m/s base velocity
        const gravity = 9.81;
        const angleRad = this.elevation * (Math.PI / 180);

        // Range formula: R = v² * sin(2θ) / g
        const range = (velocity * velocity * Math.sin(2 * angleRad)) / gravity;

        return Math.round(range);
    }
}
