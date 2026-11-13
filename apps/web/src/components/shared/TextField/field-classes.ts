export type FieldColor = 'amber' | 'danger';

const LABEL_CLASSES: Record<FieldColor, string> = {
  amber: 'block mb-1 text-xs md:text-sm text-[#ffb000] opacity-80',
  danger: 'block mb-1 text-xs md:text-sm text-red-500 opacity-80',
};

const CONTROL_CLASSES: Record<FieldColor, string> = {
  amber:
    'w-full bg-black border border-[#ffb000] px-3 py-2 text-[#ffb000] font-mono outline-hidden focus:bg-[#ffb000]/10',
  danger:
    'w-full bg-red-900/10 border border-red-500 px-3 py-2 text-red-500 font-mono outline-hidden focus:bg-red-900/30',
};

export function labelClassName(color: FieldColor): string {
  return LABEL_CLASSES[color];
}

export function controlClassName(color: FieldColor, className: string | undefined): string {
  if (className) {
    return `${CONTROL_CLASSES[color]} ${className}`;
  }

  return CONTROL_CLASSES[color];
}
