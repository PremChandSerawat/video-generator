import type { Character } from '../domain/character';
import type { Scene } from '../domain/scene';
import type { PromptPlan } from '../plugins/modelPlugin';
export type BuildPromptPlanInput = { scene: Scene; characters: Character[]; styleBible?: string; location?: string };
export function buildPromptPlan(input: BuildPromptPlanInput): PromptPlan {
  const characters = [...input.characters].sort((left, right) => left.id.localeCompare(right.id));
  const characterText = characters
    .map((character) => `${character.name}: ${character.visualTraits.join(', ')}; behavior ${character.behavioralTraits.join(', ')}`)
    .join('\n');
  const styleText = input.styleBible ? `Style bible: ${input.styleBible}.` : 'Style bible: project default.';
  const locationText = input.location ? `Location continuity: ${input.location}.` : '';
  const prompt = [`Scene: ${input.scene.summary}.`, `Duration: ${input.scene.durationSeconds}s.`, styleText, locationText, characterText]
    .filter(Boolean)
    .join('\n');
  const promptPlanId = createStablePromptPlanId({
    sceneId: input.scene.id,
    prompt,
    negativePrompt: 'inconsistent character identity, flicker, extra limbs, unreadable text, broken continuity',
    characterRefs: characters.map((character) => character.id),
    styleBible: input.styleBible,
    location: input.location
  });
  return {
    id: promptPlanId,
    version: 1,
    sceneId: input.scene.id,
    prompt,
    negativePrompt: 'inconsistent character identity, flicker, extra limbs, unreadable text, broken continuity',
    continuity: {
      characterRefs: characters.map((character) => character.id),
      styleBible: input.styleBible,
      location: input.location
    },
    seedPolicy: 'fixed'
  };
}

function createStablePromptPlanId(input: {
  sceneId: string;
  prompt: string;
  negativePrompt: string;
  characterRefs: string[];
  styleBible?: string;
  location?: string;
}): string {
  return `prompt-${hashString(JSON.stringify(input))}`;
}

function hashString(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
