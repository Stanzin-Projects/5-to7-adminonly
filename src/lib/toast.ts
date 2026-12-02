export type ToastTone = "success" | "error" | "info";

export interface ToastPayload {
  id: number;
  message: string;
  tone: ToastTone;
}

let counter = 0;

export function toast(message: string, tone: ToastTone = "success") {
  counter += 1;
  const detail: ToastPayload = { id: counter, message, tone };
  window.dispatchEvent(new CustomEvent<ToastPayload>("5to7:toast", { detail }));
}
