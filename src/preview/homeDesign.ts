export const clocks = [
  'Gothic',
  'Chime',
  'Lancet',
  'Ember',
  'Chapel',
  'Cardinal',
  'Ruby',
  'Thorn',
  'Roman',
  'Belfry',
  'Eclipse',
  'Wick',
] as const;
export type Clock = (typeof clocks)[number];
export interface HomeDesign {
  clock: Clock;
}

// An old link may also request a scene or a frame. Home now always uses Vigil and Rose.
export function readHomeDesign(params: URLSearchParams): HomeDesign {
  const key = params.get('clock')?.toLowerCase();
  return { clock: clocks.find((name) => name.toLowerCase() === key) ?? 'Gothic' };
}
