// Drone - Reconnaissance UAV with camera
import * as THREE from 'three';

export class Drone {
    constructor(options = {}) {
        this.position = options.position?.clone() || new THREE.Vector3(0, 100, 0);
        this.team = options.team || 'player';
        this.waypoints = options.waypoints || [];
        this.currentWaypointIndex = 0;

        // Flight state
        this.altitude = 500; // meters
        this.speed = 50; // m/s
        this.fuel = 100; // percent
        this.fuelConsumption = 0.1; // per second at 1x speed
        this.isFlying = false;
        this.isDestroyed = false;

        // Camera state
        this.cameraMode = 'EO'; // EO or IR
        this.cameraZoom = 1;
        this.cameraPitch = -45; // Looking down
        this.cameraYaw = 0;

        // Visual
        this.group = new THREE.Group();
        this.propellers = [];

        this.createMesh();

        // Camera for drone feed
        this.droneCamera = new THREE.PerspectiveCamera(60, 16 / 10, 1, 5000);
        this.group.add(this.droneCamera);
        this.updateCamera();
    }

    createMesh() {
        // Drone body
        const bodyGeometry = new THREE.BoxGeometry(2, 0.5, 3);
        const bodyMaterial = new THREE.MeshStandardMaterial({
            color: this.team === 'player' ? 0x444466 : 0x664444,
            roughness: 0.5,
            metalness: 0.5
        });
        const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
        body.castShadow = true;
        this.group.add(body);

        // Arms and propellers
        const armPositions = [
            [-1.5, 0, -1], [1.5, 0, -1], [-1.5, 0, 1], [1.5, 0, 1]
        ];

        armPositions.forEach(pos => {
            // Arm
            const armGeometry = new THREE.CylinderGeometry(0.1, 0.1, 1.5);
            const armMaterial = new THREE.MeshStandardMaterial({ color: 0x333333 });
            const arm = new THREE.Mesh(armGeometry, armMaterial);
            arm.rotation.z = Math.PI / 2;
            arm.position.set(pos[0] * 0.5, pos[1], pos[2]);
            this.group.add(arm);

            // Motor housing
            const motorGeometry = new THREE.CylinderGeometry(0.3, 0.3, 0.2);
            const motor = new THREE.Mesh(motorGeometry, armMaterial);
            motor.position.set(pos[0], 0.2, pos[2]);
            this.group.add(motor);

            // Propeller
            const propGeometry = new THREE.BoxGeometry(1.5, 0.05, 0.15);
            const propMaterial = new THREE.MeshStandardMaterial({ color: 0x222222 });
            const prop = new THREE.Mesh(propGeometry, propMaterial);
            prop.position.set(pos[0], 0.35, pos[2]);
            this.group.add(prop);
            this.propellers.push(prop);
        });

        // Camera gimbal
        const gimbalGeometry = new THREE.SphereGeometry(0.3);
        const gimbalMaterial = new THREE.MeshStandardMaterial({
            color: 0x222222,
            metalness: 0.8
        });
        const gimbal = new THREE.Mesh(gimbalGeometry, gimbalMaterial);
        gimbal.position.set(0, -0.4, 0.5);
        this.group.add(gimbal);

        // Camera lens
        const lensGeometry = new THREE.CylinderGeometry(0.15, 0.15, 0.2);
        const lensMaterial = new THREE.MeshStandardMaterial({
            color: 0x444488,
            emissive: 0x222244,
            emissiveIntensity: 0.5
        });
        const lens = new THREE.Mesh(lensGeometry, lensMaterial);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(0, -0.4, 0.7);
        this.group.add(lens);

        // Team indicator light
        const lightGeometry = new THREE.SphereGeometry(0.1);
        const lightMaterial = new THREE.MeshBasicMaterial({
            color: this.team === 'player' ? 0x00ff00 : 0xff0000
        });
        const light = new THREE.Mesh(lightGeometry, lightMaterial);
        light.position.set(0, 0.3, -1.5);
        this.group.add(light);

        this.group.position.copy(this.position);
    }

    launch() {
        if (this.fuel > 0 && !this.isDestroyed) {
            this.isFlying = true;
            this.position.y = this.altitude;
            this.group.position.copy(this.position);
            return true;
        }
        return false;
    }

    recall() {
        this.isFlying = false;
        // Return to base (simplified)
    }

    setWaypoints(waypoints) {
        this.waypoints = waypoints.map(wp => wp.clone());
        this.currentWaypointIndex = 0;
    }

    addWaypoint(point) {
        this.waypoints.push(point.clone());
    }

    clearWaypoints() {
        this.waypoints = [];
        this.currentWaypointIndex = 0;
    }

    update(delta, wind = new THREE.Vector3()) {
        if (!this.isFlying || this.isDestroyed) return;

        // Consume fuel
        this.fuel -= this.fuelConsumption * delta;
        if (this.fuel <= 0) {
            this.fuel = 0;
            this.crash();
            return;
        }

        // Spin propellers
        this.propellers.forEach((prop, i) => {
            prop.rotation.y += delta * 50 * (i % 2 === 0 ? 1 : -1);
        });

        // Follow waypoints
        if (this.waypoints.length > 0) {
            const target = this.waypoints[this.currentWaypointIndex];
            const targetPos = new THREE.Vector3(target.x, this.altitude, target.z);

            const direction = targetPos.clone().sub(this.position).normalize();
            const distance = this.position.distanceTo(targetPos);

            if (distance < 10) {
                // Reached waypoint, go to next
                this.currentWaypointIndex = (this.currentWaypointIndex + 1) % this.waypoints.length;
            } else {
                // Move towards waypoint
                const movement = direction.multiplyScalar(this.speed * delta);

                // Apply wind effect
                const windEffect = wind.clone().multiplyScalar(delta * 0.5);
                movement.add(windEffect);

                this.position.add(movement);

                // Face direction of travel
                const angle = Math.atan2(direction.x, direction.z);
                this.group.rotation.y = angle;
            }
        }

        // Maintain altitude
        this.position.y = this.altitude;
        this.group.position.copy(this.position);

        // Update camera
        this.updateCamera();
    }

    updateCamera() {
        // Position camera at drone location
        this.droneCamera.position.set(0, -0.5, 0.5);

        // Apply gimbal rotation
        const pitchRad = this.cameraPitch * (Math.PI / 180);
        const yawRad = this.cameraYaw * (Math.PI / 180);

        this.droneCamera.rotation.set(pitchRad, yawRad, 0);

        // Apply zoom
        this.droneCamera.fov = 60 / this.cameraZoom;
        this.droneCamera.updateProjectionMatrix();
    }

    setCameraMode(mode) {
        this.cameraMode = mode; // 'EO' or 'IR'
    }

    setZoom(zoom) {
        this.cameraZoom = Math.max(1, Math.min(20, zoom));
        this.updateCamera();
    }

    zoomIn() {
        this.setZoom(this.cameraZoom + 1);
    }

    zoomOut() {
        this.setZoom(this.cameraZoom - 1);
    }

    aimCamera(pitchDelta, yawDelta) {
        this.cameraPitch = Math.max(-90, Math.min(30, this.cameraPitch + pitchDelta));
        this.cameraYaw += yawDelta;
        this.updateCamera();
    }

    crash() {
        this.isFlying = false;
        this.isDestroyed = true;

        // Fall animation would go here
        this.group.position.y = 0;
    }

    shootDown() {
        this.crash();
    }

    getTargetInfo(targetPosition) {
        // Calculate distance and bearing to target
        const distance = this.position.distanceTo(targetPosition);
        const direction = targetPosition.clone().sub(this.position);
        const bearing = Math.atan2(direction.x, direction.z) * (180 / Math.PI);

        return {
            distance: Math.round(distance),
            bearing: Math.round((bearing + 360) % 360),
            elevation: Math.round(Math.atan2(direction.y, Math.sqrt(direction.x * direction.x + direction.z * direction.z)) * (180 / Math.PI))
        };
    }

    captureImage() {
        // Would return a screenshot from drone camera
        return {
            timestamp: Date.now(),
            position: this.position.clone(),
            mode: this.cameraMode,
            zoom: this.cameraZoom
        };
    }

    getFuelPercent() {
        return Math.round(this.fuel);
    }

    // For rendering drone feed to a canvas
    renderFeed(renderer, scene, canvas) {
        if (!this.isFlying || this.isDestroyed) return;

        // Store original renderer state
        const originalRenderTarget = renderer.getRenderTarget();

        // Create render target for drone feed
        const renderTarget = new THREE.WebGLRenderTarget(canvas.width, canvas.height);

        renderer.setRenderTarget(renderTarget);
        renderer.render(scene, this.droneCamera);

        // Read pixels to canvas
        const ctx = canvas.getContext('2d');
        const pixels = new Uint8Array(canvas.width * canvas.height * 4);
        renderer.readRenderTargetPixels(renderTarget, 0, 0, canvas.width, canvas.height, pixels);

        const imageData = ctx.createImageData(canvas.width, canvas.height);

        // Apply IR effect if needed
        if (this.cameraMode === 'IR') {
            for (let i = 0; i < pixels.length; i += 4) {
                const avg = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
                // Green-tinted IR look
                imageData.data[i] = avg * 0.3;
                imageData.data[i + 1] = avg;
                imageData.data[i + 2] = avg * 0.3;
                imageData.data[i + 3] = 255;
            }
        } else {
            imageData.data.set(pixels);
        }

        ctx.putImageData(imageData, 0, 0);

        // Restore renderer
        renderer.setRenderTarget(originalRenderTarget);
        renderTarget.dispose();
    }
}
