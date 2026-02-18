// Weather System - Rain, snow, wind effects
import * as THREE from 'three';

export class Weather {
    constructor(scene) {
        this.scene = scene;

        // Current weather state
        this.currentWeather = 'clear'; // clear, cloudy, rain, snow, fog
        this.intensity = 0;
        this.transitionProgress = 1;
        this.targetWeather = 'clear';

        // Wind
        this.wind = new THREE.Vector3(0, 0, 0);
        this.targetWind = new THREE.Vector3(0, 0, 0);

        // Particle systems
        this.rainSystem = null;
        this.snowSystem = null;
        this.cloudLayer = null;

        // Weather change timer
        this.weatherChangeTimer = 300; // 5 minutes at 1x speed
        this.timeUntilChange = this.weatherChangeTimer;

        this.init();
    }

    init() {
        this.createRainSystem();
        this.createSnowSystem();
        this.createCloudLayer();
        this.randomizeWind();
    }

    createRainSystem() {
        const geometry = new THREE.BufferGeometry();
        const count = 15000;

        const positions = new Float32Array(count * 3);
        const velocities = new Float32Array(count);

        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 1000;
            positions[i * 3 + 1] = Math.random() * 500;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 1000;
            velocities[i] = 0.5 + Math.random() * 0.5;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 1));

        const material = new THREE.PointsMaterial({
            color: 0xaaaacc,
            size: 0.5,
            transparent: true,
            opacity: 0.6,
            sizeAttenuation: true
        });

        this.rainSystem = new THREE.Points(geometry, material);
        this.rainSystem.visible = false;
        this.scene.add(this.rainSystem);
    }

    createSnowSystem() {
        const geometry = new THREE.BufferGeometry();
        const count = 10000;

        const positions = new Float32Array(count * 3);
        const sizes = new Float32Array(count);

        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 1000;
            positions[i * 3 + 1] = Math.random() * 300;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 1000;
            sizes[i] = 1 + Math.random() * 2;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

        const material = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 2,
            transparent: true,
            opacity: 0.8,
            sizeAttenuation: true
        });

        this.snowSystem = new THREE.Points(geometry, material);
        this.snowSystem.visible = false;
        this.scene.add(this.snowSystem);
    }

    createCloudLayer() {
        const cloudGroup = new THREE.Group();

        // Create multiple cloud sprites
        const cloudTexture = this.generateCloudTexture();

        for (let i = 0; i < 30; i++) {
            const material = new THREE.SpriteMaterial({
                map: cloudTexture,
                transparent: true,
                opacity: 0.7,
                depthWrite: false
            });

            const cloud = new THREE.Sprite(material);
            cloud.scale.set(200 + Math.random() * 300, 100 + Math.random() * 100, 1);
            cloud.position.set(
                (Math.random() - 0.5) * 3000,
                200 + Math.random() * 100,
                (Math.random() - 0.5) * 3000
            );

            cloudGroup.add(cloud);
        }

        this.cloudLayer = cloudGroup;
        this.cloudLayer.visible = false;
        this.scene.add(this.cloudLayer);
    }

    generateCloudTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');

        // Create cloud-like gradient
        const gradient = ctx.createRadialGradient(128, 64, 0, 128, 64, 128);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
        gradient.addColorStop(0.4, 'rgba(255, 255, 255, 0.8)');
        gradient.addColorStop(0.7, 'rgba(255, 255, 255, 0.3)');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 256, 128);

        // Add some noise
        for (let i = 0; i < 50; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 128;
            const r = Math.random() * 30;

            const noiseGradient = ctx.createRadialGradient(x, y, 0, x, y, r);
            noiseGradient.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
            noiseGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

            ctx.fillStyle = noiseGradient;
            ctx.fillRect(0, 0, 256, 128);
        }

        return new THREE.CanvasTexture(canvas);
    }

    randomizeWind() {
        // Random wind direction and speed (0-15 m/s)
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 15;

        this.targetWind.set(
            Math.cos(angle) * speed,
            0,
            Math.sin(angle) * speed
        );
    }

    update(delta) {
        // Update weather change timer
        this.timeUntilChange -= delta;
        if (this.timeUntilChange <= 0) {
            this.changeWeather();
            this.timeUntilChange = this.weatherChangeTimer * (0.5 + Math.random());
        }

        // Smoothly transition wind
        this.wind.lerp(this.targetWind, 0.01);

        // Update particle systems
        this.updateRain(delta);
        this.updateSnow(delta);
        this.updateClouds(delta);

        // Randomly adjust wind slightly
        if (Math.random() < 0.01) {
            this.targetWind.x += (Math.random() - 0.5) * 2;
            this.targetWind.z += (Math.random() - 0.5) * 2;
            this.targetWind.clampLength(0, 20);
        }
    }

    updateRain(delta) {
        if (!this.rainSystem.visible) return;

        const positions = this.rainSystem.geometry.attributes.position.array;
        const velocities = this.rainSystem.geometry.attributes.velocity.array;

        for (let i = 0; i < positions.length / 3; i++) {
            // Fall down
            positions[i * 3 + 1] -= velocities[i] * delta * 100;

            // Apply wind
            positions[i * 3] += this.wind.x * delta * 0.5;
            positions[i * 3 + 2] += this.wind.z * delta * 0.5;

            // Reset if below ground
            if (positions[i * 3 + 1] < 0) {
                positions[i * 3 + 1] = 500;
                positions[i * 3] = (Math.random() - 0.5) * 1000;
                positions[i * 3 + 2] = (Math.random() - 0.5) * 1000;
            }
        }

        this.rainSystem.geometry.attributes.position.needsUpdate = true;
    }

    updateSnow(delta) {
        if (!this.snowSystem.visible) return;

        const positions = this.snowSystem.geometry.attributes.position.array;

        for (let i = 0; i < positions.length / 3; i++) {
            // Fall slowly with wobble
            positions[i * 3 + 1] -= delta * 20;
            positions[i * 3] += Math.sin(Date.now() * 0.001 + i) * delta * 5;

            // Apply wind (more effect on snow)
            positions[i * 3] += this.wind.x * delta;
            positions[i * 3 + 2] += this.wind.z * delta;

            // Reset if below ground
            if (positions[i * 3 + 1] < 0) {
                positions[i * 3 + 1] = 300;
                positions[i * 3] = (Math.random() - 0.5) * 1000;
                positions[i * 3 + 2] = (Math.random() - 0.5) * 1000;
            }
        }

        this.snowSystem.geometry.attributes.position.needsUpdate = true;
    }

    updateClouds(delta) {
        if (!this.cloudLayer.visible) return;

        // Move clouds with wind
        this.cloudLayer.children.forEach(cloud => {
            cloud.position.x += this.wind.x * delta * 0.5;
            cloud.position.z += this.wind.z * delta * 0.5;

            // Wrap around
            if (cloud.position.x > 2000) cloud.position.x = -2000;
            if (cloud.position.x < -2000) cloud.position.x = 2000;
            if (cloud.position.z > 2000) cloud.position.z = -2000;
            if (cloud.position.z < -2000) cloud.position.z = 2000;
        });
    }

    changeWeather() {
        const weathers = ['clear', 'clear', 'clear', 'cloudy', 'cloudy', 'rain', 'fog'];
        const season = this.getSeason();

        if (season === 'winter') {
            weathers.push('snow', 'snow');
        }

        const newWeather = weathers[Math.floor(Math.random() * weathers.length)];
        this.setWeather(newWeather);

        // Randomize wind with weather change
        this.randomizeWind();
    }

    getSeason() {
        // Could be based on game progression or random
        return 'summer';
    }

    setWeather(weather) {
        this.currentWeather = weather;

        // Update visibility
        this.rainSystem.visible = weather === 'rain';
        this.snowSystem.visible = weather === 'snow';
        this.cloudLayer.visible = weather !== 'clear';

        // Adjust fog
        if (weather === 'fog') {
            this.scene.fog.far = 500;
        } else if (weather === 'rain') {
            this.scene.fog.far = 2000;
        } else {
            this.scene.fog.far = 5000;
        }

        // Set intensity
        this.intensity = weather === 'clear' ? 0 : 0.5 + Math.random() * 0.5;
    }

    getVisibilityModifier() {
        switch (this.currentWeather) {
            case 'fog': return 0.3;
            case 'rain': return 0.7;
            case 'snow': return 0.6;
            case 'cloudy': return 0.9;
            default: return 1.0;
        }
    }

    getWindSpeed() {
        return this.wind.length();
    }

    getWindDirection() {
        if (this.wind.length() === 0) return 'Calm';

        const angle = Math.atan2(this.wind.x, this.wind.z) * (180 / Math.PI);
        const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
        const index = Math.round(((angle + 180) % 360) / 45) % 8;

        return directions[index];
    }
}
