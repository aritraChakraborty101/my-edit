/**
 * Port protocol between the LinkedIn content script and the background service
 * worker. The content script owns request ids; the background worker streams
 * deltas back over the same port.
 */

export const SUGGEST_PORT = 'myedit-suggest';

export interface RequestMessage {
  type: 'request';
  id: number;
  prefixText: string;
  documentContext: string;
}

export interface CancelMessage {
  type: 'cancel';
  id: number;
}

export type ContentToBackground = RequestMessage | CancelMessage;

export interface DeltaMessage {
  type: 'delta';
  id: number;
  text: string;
}

export interface DoneMessage {
  type: 'done';
  id: number;
}

export interface ErrorMessage {
  type: 'error';
  id: number;
  message: string;
  retryAfterSeconds?: number;
}

export type BackgroundToContent = DeltaMessage | DoneMessage | ErrorMessage;
