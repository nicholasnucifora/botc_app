// Keep each choice independent. The first entry is the default in a fresh preview.
export const scenes = [
  'Belfry',
  'Rookery',
  'Vigil',
  'Eclipse',
  'Vespers',
  'Hourglass',
  'Ember',
] as const;
export const clocks = [
  'Quarters',
  'Hours',
  'Compass',
  'Blocks',
  'Double',
  'Chime',
  'Garnet',
  'Gothic',
] as const;
export const frames = ['Rose', 'Facets', 'Cove', 'Steps', 'Arch', 'Folio'] as const;
export interface HomeDesign {
  art: (typeof scenes)[number];
  clock: (typeof clocks)[number];
  frame: (typeof frames)[number];
}

function choice<T extends string>(options: readonly T[], key?: string | null): T {
  return options.find((option) => option.toLowerCase() === key?.toLowerCase()) ?? options[0]!;
}

export function readHomeDesign(params: URLSearchParams): HomeDesign {
  // Old links either pinned an illustration or followed a lettered preset.
  const oldScenes: Record<string, string> = {
    B: 'Vespers',
    C: 'Belfry',
    D: 'Rookery',
    E: 'Ember',
    F: 'Hourglass',
    G: 'Vigil',
    I: 'Eclipse',
  };
  const pinned = params.get('art');
  const art =
    pinned === 'T'
      ? 'Rookery'
      : (pinned ?? oldScenes[params.get('looks')?.charAt(0).toUpperCase() ?? '']);
  return {
    art: choice(scenes, art),
    clock: choice(clocks, params.get('clock')),
    frame: choice(frames, params.get('frame')),
  };
}
