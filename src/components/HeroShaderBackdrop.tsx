import { Shader, SolidColor, Satin, Godrays, FloatingParticles, Vignette } from 'shaders/react';

/**
 * Luxury navy-and-gold animated backdrop for the hero slider.
 * Deep navy satin drapery with warm golden godrays and drifting gold particles.
 */
export default function HeroShaderBackdrop() {
  return (
    <Shader className="absolute inset-0 h-full w-full">
      <SolidColor color="#070f1f" />
      <Satin
        color="#0b1a33"
        highlightColor="#caa63e"
        foldCount={5}
        foldDirection={90}
        foldDepth={0.42}
        foldWidth={0.3}
        speed={0.35}
        breeze={0.3}
        gloss={0.55}
        sheen={0.45}
        bloom={0.4}
        lightAngle={215}
        fill={0.3}
      />
      <Godrays
        center={{ x: 0.85, y: 0.1 }}
        rayColor="#caa63e"
        density={0.2}
        intensity={0.22}
        spotty={0.6}
        speed={0.25}
      />
      <FloatingParticles
        particleColor="#d4af5e"
        count={500}
        particleSize={1.6}
        softness={0.6}
        speed={0.2}
        twinkle={0.7}
        randomness={0.4}
      />
      <Vignette color="#04091a" intensity={0.6} falloff={0.7} />
    </Shader>
  );
}
