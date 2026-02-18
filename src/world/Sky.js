// Sky System - Dynamic day/night cycle with sun and moon
import * as THREE from 'three';

export class Sky {
    constructor() {
        this.timeOfDay = 6; // Start at 6 AM

        // Create sky dome
        this.skyMesh = this.createSkyDome();

        // Lighting
        this.sunLight = this.createSunLight();
        this.moonLight = this.createMoonLight();
        this.ambientLight = new THREE.AmbientLight(0x404060, 0.8);

        // Sun/Moon visual
        this.sun = this.createSunMesh();
        this.moon = this.createMoonMesh();
    }

    createSkyDome() {
        const geometry = new THREE.SphereGeometry(4500, 32, 32);

        // Custom shader for gradient sky
        const material = new THREE.ShaderMaterial({
            uniforms: {
                topColor: { value: new THREE.Color(0x0077ff) },
                bottomColor: { value: new THREE.Color(0xaaccff) },
                horizonColor: { value: new THREE.Color(0xffffff) },
                sunPosition: { value: new THREE.Vector3(0, 1, 0) },
                timeOfDay: { value: 0.5 }
            },
            vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
            fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform vec3 horizonColor;
        uniform float timeOfDay;
        varying vec3 vWorldPosition;
        
        void main() {
          float h = normalize(vWorldPosition).y;
          
          // Create gradient
          vec3 color;
          if (h > 0.0) {
            color = mix(horizonColor, topColor, pow(h, 0.4));
          } else {
            color = mix(horizonColor, bottomColor, pow(-h, 0.4));
          }
          
          gl_FragColor = vec4(color, 1.0);
        }
      `,
            side: THREE.BackSide
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = 'sky';
        return mesh;
    }

    createSunLight() {
        const light = new THREE.DirectionalLight(0xffffee, 1.5);
        light.position.set(100, 200, 100);
        light.castShadow = true;

        // Shadow configuration
        light.shadow.mapSize.width = 2048;
        light.shadow.mapSize.height = 2048;
        light.shadow.camera.near = 1;
        light.shadow.camera.far = 1000;
        light.shadow.camera.left = -500;
        light.shadow.camera.right = 500;
        light.shadow.camera.top = 500;
        light.shadow.camera.bottom = -500;
        light.shadow.bias = -0.0005;

        return light;
    }

    createMoonLight() {
        const light = new THREE.DirectionalLight(0x6688cc, 0.3);
        light.position.set(-100, 200, -100);
        return light;
    }

    createSunMesh() {
        const geometry = new THREE.SphereGeometry(50, 16, 16);
        const material = new THREE.MeshBasicMaterial({
            color: 0xffffaa
        });
        const mesh = new THREE.Mesh(geometry, material);
        this.skyMesh.add(mesh);
        return mesh;
    }

    createMoonMesh() {
        const geometry = new THREE.SphereGeometry(30, 16, 16);
        const material = new THREE.MeshBasicMaterial({
            color: 0xccccdd
        });
        const mesh = new THREE.Mesh(geometry, material);
        this.skyMesh.add(mesh);
        return mesh;
    }

    update(gameTime) {
        this.timeOfDay = gameTime;

        // Calculate sun/moon position based on time
        // 0 = midnight, 6 = sunrise, 12 = noon, 18 = sunset
        const sunAngle = ((gameTime - 6) / 24) * Math.PI * 2;

        const sunRadius = 3000;
        const sunX = Math.sin(sunAngle) * sunRadius;
        const sunY = Math.cos(sunAngle) * sunRadius;

        // Update sun position
        this.sun.position.set(sunX, sunY, 0);
        this.sunLight.position.set(sunX * 0.1, Math.max(sunY * 0.1, 10), 0);

        // Moon is opposite to sun
        this.moon.position.set(-sunX, -sunY, 0);
        this.moonLight.position.set(-sunX * 0.1, Math.max(-sunY * 0.1, 10), 0);

        // Update sky colors based on time
        this.updateSkyColors(gameTime);

        // Update light intensity
        this.updateLighting(gameTime);
    }

    updateSkyColors(time) {
        const material = this.skyMesh.material;

        if (time >= 5 && time < 7) {
            // Dawn
            const t = (time - 5) / 2;
            material.uniforms.topColor.value.setHex(
                this.lerpColor(0x1a1a3a, 0x4488dd, t)
            );
            material.uniforms.horizonColor.value.setHex(
                this.lerpColor(0x553322, 0xffaa66, t)
            );
            material.uniforms.bottomColor.value.setHex(
                this.lerpColor(0x221111, 0xffddaa, t)
            );
        } else if (time >= 7 && time < 17) {
            // Daytime
            material.uniforms.topColor.value.setHex(0x4488dd);
            material.uniforms.horizonColor.value.setHex(0xaaccff);
            material.uniforms.bottomColor.value.setHex(0x88bb88);
        } else if (time >= 17 && time < 20) {
            // Dusk
            const t = (time - 17) / 3;
            material.uniforms.topColor.value.setHex(
                this.lerpColor(0x4488dd, 0x1a1a3a, t)
            );
            material.uniforms.horizonColor.value.setHex(
                this.lerpColor(0xffaa66, 0x553322, t)
            );
            material.uniforms.bottomColor.value.setHex(
                this.lerpColor(0xffddaa, 0x221111, t)
            );
        } else {
            // Night
            material.uniforms.topColor.value.setHex(0x0a0a1a);
            material.uniforms.horizonColor.value.setHex(0x1a1a2a);
            material.uniforms.bottomColor.value.setHex(0x111122);
        }
    }

    updateLighting(time) {
        // Daytime sun intensity
        if (time >= 6 && time < 18) {
            const noon = 12;
            const distFromNoon = Math.abs(time - noon);
            const intensity = Math.max(0.3, 1.5 - (distFromNoon / 6) * 1.0);
            this.sunLight.intensity = intensity;
            this.moonLight.intensity = 0;
            this.ambientLight.intensity = 0.3 + (1 - distFromNoon / 6) * 0.2;
        } else {
            // Night
            this.sunLight.intensity = 0;
            this.moonLight.intensity = 0.3;
            this.ambientLight.intensity = 0.15;
        }

        // Update sun color based on time (golden hour effect)
        if ((time >= 6 && time < 8) || (time >= 17 && time < 19)) {
            this.sunLight.color.setHex(0xffaa66);
        } else {
            this.sunLight.color.setHex(0xffffee);
        }
    }

    lerpColor(c1, c2, t) {
        const r1 = (c1 >> 16) & 0xff;
        const g1 = (c1 >> 8) & 0xff;
        const b1 = c1 & 0xff;

        const r2 = (c2 >> 16) & 0xff;
        const g2 = (c2 >> 8) & 0xff;
        const b2 = c2 & 0xff;

        const r = Math.round(r1 + (r2 - r1) * t);
        const g = Math.round(g1 + (g2 - g1) * t);
        const b = Math.round(b1 + (b2 - b1) * t);

        return (r << 16) | (g << 8) | b;
    }

    isDaytime() {
        return this.timeOfDay >= 6 && this.timeOfDay < 18;
    }

    getVisibility() {
        // Returns visibility factor (1 = full, 0 = none)
        if (this.timeOfDay >= 8 && this.timeOfDay < 17) {
            return 1.0;
        } else if (this.timeOfDay >= 6 && this.timeOfDay < 8) {
            return 0.5 + (this.timeOfDay - 6) / 4;
        } else if (this.timeOfDay >= 17 && this.timeOfDay < 20) {
            return 1.0 - (this.timeOfDay - 17) / 6;
        } else {
            return 0.2; // Night vision only
        }
    }
}
