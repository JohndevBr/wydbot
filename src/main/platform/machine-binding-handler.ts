import { ipcMain } from 'electron';
import { IPC } from '@shared/ipc/ipc-channels';
import { secureEmptyInvoke } from '@main/ipc/secure-handler';
import { getMachineBindingKey } from './hardware-identity';

/** Renderer reconnect-bag key — do not log the value. */
export const registerMachineBindingHandler = (): void => {
  ipcMain.handle(
    IPC.MACHINE_BINDING_KEY,
    secureEmptyInvoke(async () => getMachineBindingKey()),
  );
};
