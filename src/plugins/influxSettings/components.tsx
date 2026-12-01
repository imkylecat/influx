import { findIcon, React } from "@webpack/common";
import type { ComponentType } from "react";

export const lazyIcon =
  (name: string): ComponentType<object> =>
  (props) => {
    const Icon = findIcon(name);
    return Icon ? <Icon {...props} /> : null;
  };

export let InviteEmbed: ComponentType<{ code: string }> | undefined;
export function captureInviteEmbed<T extends ComponentType<any>>(component: T): T {
  InviteEmbed = component;
  return component;
}
