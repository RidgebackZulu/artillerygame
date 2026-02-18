// Projectile - Shells and their physics
import * as THREE from 'three';

export class Projectile {
    constructor(options = {}) {
        this.startPosition = options.startPosition || new THREE.Vector3(0, 10, 0);
        this.azimuth = options.azimuth || 0;
        this.elevation = options.elevation || 45;
        this.power = options.power || 5;
        this.shellType = options.shellType || 'HE';
        this.team = options.team || 'player';

        // Physics
        this.position = this.startPosition.clone();
        this.velocity = this.calculateInitialVelocity();
        this.gravity = new THREE.Vector3(0, -9.81, 0);
        this.dragCoefficient = 0.001;

        // Trail
        this.trail = [];
        this.maxTrailLength = 100;

        // Visual
        this.mesh = this.createMesh();
        this.trailMesh = this.createTrail();

        // Shell properties
        this.properties = this.getShellProperties();
    }

    calculateInitialVelocity() {
        // Base velocity from power level (1-7)
        const baseVelocity = 150 + (this.power - 1) * 50; // 150-450 m/s

        const elevationRad = this.elevation * (Math.PI / 180);
        const azimuthRad = this.azimuth * (Math.PI / 180);

        const velocity = new THREE.Vector3(
            Math.sin(azimuthRad) * Math.cos(elevationRad) * baseVelocity,
            Math.sin(elevationRad) * baseVelocity,
            Math.cos(azimuthRad) * Math.cos(elevationRad) * baseVelocity
        );

        return velocity;
    }

    getShellProperties() {
        const shells = {
            HE: {
                name: 'High Explosive',
                damage: 100,
                radius: 15,
                antiBuilding: 1.0,
                antiArmor: 0.5,
                cost: 50
            },
            AP: {
                name: 'Armor Piercing',
                damage: 150,
                radius: 5,
                antiBuilding: 0.5,
                antiArmor: 1.5,
                cost: 75
            },
            SMOKE: {
                name: 'Smoke',
                damage: 0,
                radius: 30,
                antiBuilding: 0,
                antiArmor: 0,
                cost: 30,
                effect: 'smoke'
            },
            INCENDIARY: {
                name: 'Incendiary',
                damage: 80,
                radius: 20,
                antiBuilding: 1.2,
                antiArmor: 0.3,
                cost: 60,
                effect: 'fire'
            },
            CLUSTER: {
                name: 'Cluster',
                damage: 40,
                radius: 40,
                antiBuilding: 0.8,
                antiArmor: 0.8,
                cost: 100,
                effect: 'cluster'
            },
            GUIDED: {
                name: 'Precision Guided',
                damage: 120,
                radius: 8,
                antiBuilding: 1.0,
                antiArmor: 1.0,
                cost: 200,
                accuracy: 0.98
            }
        };

        return shells[this.shellType] || shells.HE;
    }

    createMesh() {
        // Shell body - made larger for visibility
        const geometry = new THREE.CapsuleGeometry(1.2, 6, 8, 8);

        const color = this.getShellColor();
        const material = new THREE.MeshStandardMaterial({
            color,
            emissive: color,
            emissiveIntensity: 0.3,
            metalness: 0.8,
            roughness: 0.3
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.position.copy(this.position);

        // Rotate to face direction of travel
        this.alignToVelocity(mesh);

        return mesh;
    }

    getShellColor() {
        const colors = {
            HE: 0xffaa00,
            AP: 0x888888,
            SMOKE: 0xffffff,
            INCENDIARY: 0xff4400,
            CLUSTER: 0xaaaa00,
            GUIDED: 0x00ff00
        };

        return colors[this.shellType] || 0xffaa00;
    }

    createTrail() {
        const geometry = new THREE.BufferGeometry();
        const material = new THREE.LineBasicMaterial({
            color: 0xff6600,
            transparent: true,
            opacity: 0.5
        });

        const line = new THREE.Line(geometry, material);
        this.mesh.add(line);

        return line;
    }

    update(delta, wind = new THREE.Vector3()) {
        // Apply gravity
        this.velocity.add(this.gravity.clone().multiplyScalar(delta));

        // Apply wind resistance
        const windEffect = wind.clone().multiplyScalar(delta * 0.1);
        this.velocity.add(windEffect);

        // Apply drag
        const speed = this.velocity.length();
        const drag = this.velocity.clone().normalize().multiplyScalar(-this.dragCoefficient * speed * speed * delta);
        this.velocity.add(drag);

        // Update position
        const movement = this.velocity.clone().multiplyScalar(delta);
        this.position.add(movement);
        this.mesh.position.copy(this.position);

        // Align shell to velocity
        this.alignToVelocity(this.mesh);

        // Update trail
        this.updateTrail();
    }

    alignToVelocity(mesh) {
        if (this.velocity.length() > 0.1) {
            const direction = this.velocity.clone().normalize();
            const axis = new THREE.Vector3(0, 1, 0);
            const quaternion = new THREE.Quaternion().setFromUnitVectors(axis, direction);
            mesh.quaternion.copy(quaternion);
        }
    }

    updateTrail() {
        // Add current position to trail
        this.trail.push(this.position.clone());

        // Limit trail length
        if (this.trail.length > this.maxTrailLength) {
            this.trail.shift();
        }

        // Update trail geometry
        const positions = new Float32Array(this.trail.length * 3);
        for (let i = 0; i < this.trail.length; i++) {
            positions[i * 3] = this.trail[i].x;
            positions[i * 3 + 1] = this.trail[i].y;
            positions[i * 3 + 2] = this.trail[i].z;
        }

        this.trailMesh.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    }

    calculateDamage(targetType) {
        let damage = this.properties.damage;

        // Apply target type modifier
        if (targetType === 'building') {
            damage *= this.properties.antiBuilding;
        } else if (targetType === 'artillery' || targetType === 'vehicle') {
            damage *= this.properties.antiArmor;
        }

        // Random variation ±20%
        damage *= 0.8 + Math.random() * 0.4;

        return Math.round(damage);
    }

    getImpactRadius() {
        return this.properties.radius;
    }

    getSpecialEffect() {
        return this.properties.effect || null;
    }
}

// Shell inventory management
export class ShellInventory {
    constructor() {
        this.shells = {
            HE: 20,
            AP: 10,
            SMOKE: 5,
            INCENDIARY: 5,
            CLUSTER: 3,
            GUIDED: 2
        };
    }

    getCount(type) {
        return this.shells[type] || 0;
    }

    hasShell(type) {
        return this.getCount(type) > 0;
    }

    useShell(type) {
        if (this.hasShell(type)) {
            this.shells[type]--;
            return true;
        }
        return false;
    }

    addShells(type, count) {
        if (this.shells[type] !== undefined) {
            this.shells[type] += count;
        }
    }

    getAll() {
        return { ...this.shells };
    }
}
