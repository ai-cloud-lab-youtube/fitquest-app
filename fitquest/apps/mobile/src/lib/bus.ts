/** Minimal typed event bus so the voice layer can drive any screen. */
export type BusEvent =
  | 'workout:done'
  | 'workout:next'
  | 'workout:prev'
  | 'workout:pause'
  | 'workout:resume'
  | 'workout:skip'
  | 'workout:addtime'
  | 'workout:repeat'
  | 'workout:howto'
  | 'workout:timeleft'
  | 'workout:stop'
  | 'cardio:start'
  | 'cardio:stop'
  | 'cardio:pause';

type Handler = (payload?: any) => void;
const map = new Map<BusEvent, Set<Handler>>();

export const bus = {
  on(e: BusEvent, h: Handler) {
    if (!map.has(e)) map.set(e, new Set());
    map.get(e)!.add(h);
    return () => map.get(e)?.delete(h);
  },
  emit(e: BusEvent, payload?: any) {
    map.get(e)?.forEach((h) => h(payload));
  },
};
