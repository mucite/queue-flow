// Patients seen before the regular line. Matches the API's Appointment.priority.
export const PRIORITIES = ['ELDERLY', 'PREGNANT', 'DISABILITY', 'EMERGENCY'] as const;
export type Priority = typeof PRIORITIES[number];
