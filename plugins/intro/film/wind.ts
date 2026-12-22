import * as THREE from 'three';

/** The wind's clock, shared by every swaying material: the film sets its `value` to the time each frame. */
export type Wind = { value: number };

// Wind in world space: slow rolling waves plus gusts, stronger at the tip of each blade.
const BLADE_WIND = `
  vec4 grassWorld = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
  vec2 spot = grassWorld.xz;
  float wave = sin(dot(spot, vec2(0.16, 0.09)) - uWind * 1.7) * 0.5 + 0.5;
  float gust = sin(dot(spot, vec2(0.037, -0.028)) + uWind * 0.6) * 0.5 + 0.5;
  float bend = (0.08 + 0.3 * wave * (0.4 + 0.6 * gust)) * vTip * vTip;
  grassWorld.xz += vec2(0.8, 0.45) * bend;
  grassWorld.y -= bend * 0.35;
  vec4 mvPosition = viewMatrix * grassWorld;
  gl_Position = projectionMatrix * mvPosition;
`;

// Dark at the root, lighter and a little yellow at the tip.
const BLADE_SHADE =
  'diffuseColor.rgb *= mix(vec3(0.56, 0.64, 0.46), vec3(1.18, 1.14, 0.78), vTip);';

// Trees lean gently, more toward the top.
const TREE_SWAY = `#include <begin_vertex>
  float sway = sin(uWind * 1.1 + instanceMatrix[3][0] * 0.3 + instanceMatrix[3][2] * 0.2);
  transformed.x += sway * 0.04 * max(0.0, position.y - 1.2);`;

/** A material for grass blades that bend in the wind. A blade's uv.y is 0 at its root and 1 at its tip. */
export function bladeMaterial(wind: Wind): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;\nvarying float vTip;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTip = uv.y;')
      .replace('#include <project_vertex>', BLADE_WIND);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTip;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${BLADE_SHADE}`);
  };
  return material;
}

function swayInWind(material: THREE.MeshStandardMaterial, wind: Wind): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', TREE_SWAY);
    // The leaf pictures hold premultiplied colours: divide the see-through amount back out.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
        vec4 leaf = texture2D( map, vMapUv );
        diffuseColor *= vec4( leaf.rgb / max( leaf.a, 0.01 ), leaf.a );
      #endif`,
    );
  };
}

/** A material for bark, leaning with its tree in the wind. */
export function treeMaterial(wind: Wind): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  swayInWind(material, wind);
  return material;
}

/** A material for cards of leaves with `picture` on them, leaning with their tree in the wind. */
export function leafMaterial(wind: Wind, picture: THREE.Texture): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: picture,
    alphaTest: 0.35,
    roughness: 0.8,
  });
  swayInWind(material, wind);
  return material;
}
