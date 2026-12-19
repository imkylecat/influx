import definePlugin from "@api/Plugins";
import { Contributor } from "@utils/constants";
import { Components, copyToClipboard, React, showToast } from "@webpack/common";

export default definePlugin({
  name: "CopyUserMention",
  description: "Adds Copy mention to the user menu.",
  authors: [Contributor.xPandaku],
  patches: [
    '"ui.action-menu.user-context-menu.render-advanced-menu-group.copy-user-id-menu-item"',
    '"ui.action-menu.guild-member-context-menu.copy-user-id-menu-item"',
    '"ui.action-menu.group-dm-context-menu.group-dm-member-context-menu.copy-user-id-menu-item"',
  ].map((find) => ({
    find,
    replacement: {
      match:
        /\(0,\i\.jsx\)\(\i(?:\.\i)?,\{user:(\i),onClose:(\i),"data-flx":"ui\.action-menu\.[\w.-]+\.copy-user-id-menu-item"\}\)/,
      replace: "$&,$self.renderMenuItem($1,$2)",
    },
  })),

  renderMenuItem(user: { id: string }, close: () => void) {
    if (!/^\d+$/.test(user.id)) return null;
    return (
      <Components.MenuItem
        onClick={async () => {
          try {
            await (copyToClipboard() ?? navigator.clipboard.writeText.bind(navigator.clipboard))(
              `<@${user.id}>`,
            );
            showToast("success", "Mention copied.");
          } catch {
            showToast("error", "Could not copy the mention.");
          } finally {
            close();
          }
        }}
      >
        Copy mention
      </Components.MenuItem>
    );
  },
});
