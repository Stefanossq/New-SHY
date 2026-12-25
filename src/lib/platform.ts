/** Diferenças entre rodar no navegador e no app desktop (Tauri). */
import { invoke, isTauri } from '@tauri-apps/api/core';

export const isDesktop = (): boolean => isTauri();

export const callDesktop = <T>(cmd: string, args?: Record<string, unknown>): Promise<T> => invoke<T>(cmd, args);
