import * as THREE from 'three';
import { AIR } from '../colors';
import { smoothstep } from './easing';
import { updateBackground } from './mountains';
import type { World } from './world';

const COLORS = {
  fogNight: new THREE.Color(AIR.fogNight),
  fogDusk: new THREE.Color(AIR.fogDusk),
  fogDay: new THREE.Color(AIR.fogDay),
  sunLow: new THREE.Color(AIR.sunLow),
  sunHigh: new THREE.Color(AIR.sunHigh),
  skyNight: new THREE.Color(AIR.skyNight),
  skyDay: new THREE.Color(AIR.skyDay),
  cloudNight: new THREE.Color(AIR.cloudNight),
  cloudDusk: new THREE.Color(AIR.cloudDusk),
  cloudDay: new THREE.Color(AIR.cloudDay),
  cloudShadeNight: new THREE.Color(AIR.cloudShadeNight),
  cloudShadeDusk: new THREE.Color(AIR.cloudShadeDusk),
  cloudShadeDay: new THREE.Color(AIR.cloudShadeDay),
};
const SUN_DISTANCE = 150;
// A dusty evening glows orange; the washed morning air is clear and blue.
const EVENING_AIR = { dust: 9, blue: 3.6 };
// A little of the last and first light always stays on the horizon.
const NIGHT_AMOUNT = 0.88;
const MORNING_AIR = { dust: 1.5, blue: 1.1 };

/** Where the sun is in the sky, and how far into the morning the film is (0 to 1). */
export type SunPlace = { elevation: number; azimuth: number; morning: number };

function sunDirectionOf(sun: SunPlace): THREE.Vector3 {
  const fromTop = THREE.MathUtils.degToRad(90 - sun.elevation);
  return new THREE.Vector3().setFromSphericalCoords(
    1,
    fromTop,
    THREE.MathUtils.degToRad(sun.azimuth),
  );
}

function updateLights(
  world: World,
  direction: THREE.Vector3,
  sun: SunPlace,
  daylight: number,
): void {
  const { sun: sunLight, moon, sky } = world.lights;
  sunLight.position.copy(direction).multiplyScalar(SUN_DISTANCE).add(sunLight.target.position);
  sunLight.intensity = (3.4 + 1.6 * sun.morning) * daylight;
  sunLight.color.lerpColors(
    COLORS.sunLow,
    COLORS.sunHigh,
    smoothstep(2, 12, sun.elevation) * sun.morning,
  );
  moon.intensity = 1.6 * (1 - daylight);
  sky.color.lerpColors(COLORS.skyNight, COLORS.skyDay, daylight * (0.4 + 0.6 * sun.morning));
  sky.intensity = 1.5 + 0.5 * daylight;
}

function updateWater(
  world: World,
  seconds: number,
  direction: THREE.Vector3,
  daylight: number,
): void {
  const lake = world.lake;
  lake.time.value = seconds * 0.6;
  lake.sunDirection.value.copy(direction);
  lake.sunColor.value.copy(world.lights.sun.color).multiplyScalar(0.4 + 0.6 * daylight);
}

/** Moves the sun, the light, the fog, the wind, the clouds and the water for one moment of the film. */
export function updateWorld(world: World, seconds: number, sun: SunPlace): void {
  const direction = sunDirectionOf(sun);
  world.air.sunPosition.copy(direction);
  world.air.night.value = NIGHT_AMOUNT * (1 - smoothstep(-2.5, 1.5, sun.elevation));
  world.air.dust.value = THREE.MathUtils.lerp(EVENING_AIR.dust, MORNING_AIR.dust, sun.morning);
  world.air.blue.value = THREE.MathUtils.lerp(EVENING_AIR.blue, MORNING_AIR.blue, sun.morning);
  const daylight = smoothstep(-1, 7, sun.elevation);
  updateLights(world, direction, sun, daylight);
  world.fog.color
    .lerpColors(COLORS.fogNight, COLORS.fogDusk, daylight)
    .lerp(COLORS.fogDay, sun.morning);
  world.wind.value = seconds;
  updateWater(world, seconds, direction, daylight);
  const morning = sun.morning;
  const cloudLit = new THREE.Color().lerpColors(COLORS.cloudNight, COLORS.cloudDusk, daylight);
  cloudLit.lerp(COLORS.cloudDay, morning);
  const cloudShade = new THREE.Color().lerpColors(
    COLORS.cloudShadeNight,
    COLORS.cloudShadeDusk,
    daylight,
  );
  cloudShade.lerp(COLORS.cloudShadeDay, morning);
  updateBackground(world.background, seconds, {
    fogColor: world.fog.color,
    cloudLit,
    cloudShade,
    isSunOnLeft: direction.x < 0,
  });
}
