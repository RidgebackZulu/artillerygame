// Terrain System - Generates the battlefield
import * as THREE from 'three';

export class Terrain {
    constructor(width = 5000, depth = 5000) {
        this.width = width;
        this.depth = depth;
        this.segments = 256;
        this.heightData = [];

        this.mesh = this.createTerrain();
    }

    createTerrain() {
        // Create heightmap data
        this.generateHeightData();

        // Create geometry
        const geometry = new THREE.PlaneGeometry(
            this.width,
            this.depth,
            this.segments,
            this.segments
        );

        // Apply height data
        const positions = geometry.attributes.position.array;
        for (let i = 0; i < positions.length / 3; i++) {
            const x = i % (this.segments + 1);
            const z = Math.floor(i / (this.segments + 1));
            positions[i * 3 + 2] = this.heightData[x][z];
        }

        geometry.computeVertexNormals();

        // Create material with realistic terrain colors
        const material = new THREE.MeshStandardMaterial({
            color: 0x3d5c3d,
            emissive: 0x1a2a1a,
            emissiveIntensity: 0.3,
            roughness: 0.9,
            metalness: 0.0,
            flatShading: false
        });

        // Add vertex colors for variety
        this.addVertexColors(geometry);
        material.vertexColors = true;

        const mesh = new THREE.Mesh(geometry, material);
        mesh.rotation.x = -Math.PI / 2;
        mesh.receiveShadow = true;
        mesh.name = 'terrain';

        return mesh;
    }

    generateHeightData() {
        // Initialize height array
        for (let x = 0; x <= this.segments; x++) {
            this.heightData[x] = [];
            for (let z = 0; z <= this.segments; z++) {
                // Multi-octave noise for realistic terrain
                let height = 0;

                // Large hills
                height += this.noise(x * 0.02, z * 0.02) * 40;

                // Medium features
                height += this.noise(x * 0.05, z * 0.05) * 15;

                // Small details
                height += this.noise(x * 0.1, z * 0.1) * 5;

                // Flatten areas near bases (player at z=0, enemy at z=segments)
                const distToPlayerBase = Math.abs(z - 0.1 * this.segments);
                const distToEnemyBase = Math.abs(z - 0.9 * this.segments);

                if (distToPlayerBase < this.segments * 0.1) {
                    const factor = distToPlayerBase / (this.segments * 0.1);
                    height *= factor * 0.5 + 0.5;
                }

                if (distToEnemyBase < this.segments * 0.1) {
                    const factor = distToEnemyBase / (this.segments * 0.1);
                    height *= factor * 0.5 + 0.5;
                }

                this.heightData[x][z] = height;
            }
        }
    }

    // Simple noise function (Perlin-like)
    noise(x, y) {
        const X = Math.floor(x) & 255;
        const Y = Math.floor(y) & 255;

        x -= Math.floor(x);
        y -= Math.floor(y);

        const u = this.fade(x);
        const v = this.fade(y);

        const a = this.hash(X) + Y;
        const b = this.hash(X + 1) + Y;

        return this.lerp(v,
            this.lerp(u, this.grad(this.hash(a), x, y), this.grad(this.hash(b), x - 1, y)),
            this.lerp(u, this.grad(this.hash(a + 1), x, y - 1), this.grad(this.hash(b + 1), x - 1, y - 1))
        );
    }

    fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }

    lerp(t, a, b) { return a + t * (b - a); }

    grad(hash, x, y) {
        const h = hash & 3;
        const u = h < 2 ? x : y;
        const v = h < 2 ? y : x;
        return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
    }

    hash(n) {
        // Simple hash
        return ((n * 1103515245 + 12345) / 65536) % 256;
    }

    addVertexColors(geometry) {
        const colors = [];
        const positions = geometry.attributes.position.array;

        for (let i = 0; i < positions.length / 3; i++) {
            const height = positions[i * 3 + 2];

            // Base color (green grass)
            let r = 0.24, g = 0.36, b = 0.24;

            // Vary based on height
            if (height > 30) {
                // Rock/dirt at higher elevations
                r = 0.4; g = 0.35; b = 0.3;
            } else if (height < 5) {
                // Darker green in valleys
                r = 0.2; g = 0.3; b = 0.15;
            }

            // Add subtle variation
            const variation = (Math.random() - 0.5) * 0.1;
            r += variation;
            g += variation;
            b += variation;

            colors.push(r, g, b);
        }

        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    }

    getHeightAt(x, z) {
        // Convert world coordinates to terrain coordinates
        const terrainX = ((x + this.width / 2) / this.width) * this.segments;
        const terrainZ = ((z + this.depth / 2) / this.depth) * this.segments;

        // Clamp to valid range
        const xi = Math.max(0, Math.min(this.segments, Math.floor(terrainX)));
        const zi = Math.max(0, Math.min(this.segments, Math.floor(terrainZ)));

        // Interpolate
        const xf = terrainX - xi;
        const zf = terrainZ - zi;

        const h00 = this.heightData[xi]?.[zi] || 0;
        const h10 = this.heightData[xi + 1]?.[zi] || 0;
        const h01 = this.heightData[xi]?.[zi + 1] || 0;
        const h11 = this.heightData[xi + 1]?.[zi + 1] || 0;

        const h0 = h00 * (1 - xf) + h10 * xf;
        const h1 = h01 * (1 - xf) + h11 * xf;

        return h0 * (1 - zf) + h1 * zf;
    }
}
