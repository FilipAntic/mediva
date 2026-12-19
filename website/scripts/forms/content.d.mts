export interface FormBlock {
  type: string;
  rows?: [label: string, width: number][][];
  columns?: [label: string, width: number][];
}
export const GRID_COLUMNS: number;
export const FORMS: { file: string; title: string; blocks: FormBlock[] }[];
