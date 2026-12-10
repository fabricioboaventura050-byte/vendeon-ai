export const MEDIA_TYPES: Set<string>;
export function isWithinServiceWindow(lastInboundAt: string | null | undefined, now?: number): boolean;
export function maySendTemplate(input: { approved: boolean; consent: boolean }): boolean;
export function isValidMetaStatusTransition(current: string, next: string): boolean;
export function isWithinBusinessHours(schedule: Record<number, Array<{open: string; close: string}>>, timeZone: string, date?: Date): boolean;
