import presetsData from "./presets.json";

export interface PresetMatcher {
  keywords: string[];
  weight: number;
}

export interface Preset {
  id: string;
  name: string;
  matchers: PresetMatcher[];
}

/** All build presets defined in presets.json. */
export function listPresets(): Preset[] {
  return presetsData as Preset[];
}

function matchesMatcher(haystack: string, matcher: PresetMatcher): boolean {
  return matcher.keywords.some((keyword) =>
    haystack.includes(keyword.toLowerCase()),
  );
}

/**
 * For each stat display string, whether it is a priority stat for the preset.
 * Case-insensitive keyword containment.
 */
export function matchPresetStats(
  statTexts: string[],
  preset: Preset,
): boolean[] {
  return statTexts.map((statText) => {
    const haystack = statText.toLowerCase();
    return preset.matchers.some((matcher) => matchesMatcher(haystack, matcher));
  });
}

/**
 * Summed weight of every matched keyword group, for ranking / auto-check
 * ordering. A single stat may satisfy several matchers (e.g. both
 * "maximum energy shield" and "energy shield"); each contributes its weight.
 */
export function scoreStat(statText: string, preset: Preset): number {
  const haystack = statText.toLowerCase();
  return preset.matchers.reduce((total, matcher) => {
    return matchesMatcher(haystack, matcher) ? total + matcher.weight : total;
  }, 0);
}
