import type { ComponentType } from "react";

export let InviteEmbed: ComponentType<{ code: string }> | undefined;
export function captureInviteEmbed<T extends ComponentType<any>>(component: T): T {
  InviteEmbed = component;
  return component;
}
