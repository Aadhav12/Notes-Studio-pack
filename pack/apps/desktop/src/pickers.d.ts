// The file pickers of Chrome and Edge, which TypeScript does not describe yet.
interface FilePickerOptions {
  suggestedName?: string;
  types?: { description: string; accept: Record<string, `.${string}`[]> }[];
}
declare function showOpenFilePicker(options?: FilePickerOptions): Promise<FileSystemFileHandle[]>;
declare function showSaveFilePicker(options?: FilePickerOptions): Promise<FileSystemFileHandle>;
