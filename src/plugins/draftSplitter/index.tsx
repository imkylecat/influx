import definePlugin from "@api/Plugins";
import { ForkAuthor } from "@utils/constants";
import { Components, findIcon, Modals, React, showToast, Stores } from "@webpack/common";

const MAX_MESSAGE_LENGTH = 2000;

export function splitDraft(draft: string): string[] {
  const messages: string[] = [];
  while (draft.length > MAX_MESSAGE_LENGTH) {
    let boundary = MAX_MESSAGE_LENGTH;
    if (/[\uD800-\uDBFF]/.test(draft[boundary - 1]!) && /[\uDC00-\uDFFF]/.test(draft[boundary]!)) {
      boundary--;
    }
    const lastSpace = [...draft.slice(0, boundary).matchAll(/\s+/g)].at(-1);
    if (lastSpace && lastSpace.index >= boundary / 2) {
      boundary = lastSpace.index + lastSpace[0].length;
    }
    messages.push(draft.slice(0, boundary));
    draft = draft.slice(boundary);
  }
  if (draft) messages.push(draft);
  return messages;
}

function DraftSplitter({ initialDraft }: { initialDraft: string }) {
  const [draft, setDraft] = React.useState(initialDraft);
  const messages = splitDraft(draft);
  const close = () => Modals()?.pop();

  return (
    <Components.ModalRoot size="medium" onClose={close}>
      <Components.ModalHeader title="Split a draft" onClose={close} />
      <Components.ModalContent>
        <Components.ModalContentLayout>
          <Components.Textarea
            label="Draft"
            value={draft}
            onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) =>
              setDraft(event.currentTarget.value)
            }
            minRows={4}
            maxRows={10}
            autoFocus
          />
          {messages.map((message, index) => (
            <React.Fragment key={index}>
              <Components.Textarea
                label={`Message ${index + 1} of ${messages.length}`}
                value={message}
                readOnly
                minRows={2}
                maxRows={5}
              />
              <Components.Button
                variant="secondary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(message);
                    showToast("success", "Message copied.");
                  } catch {
                    showToast("error", "Could not copy the message.");
                  }
                }}
              >
                Copy message {index + 1} of {messages.length}
              </Components.Button>
            </React.Fragment>
          ))}
        </Components.ModalContentLayout>
      </Components.ModalContent>
    </Components.ModalRoot>
  );
}

function openDraftSplitter(initialDraft = ""): void {
  const modals = Modals();
  modals?.push(modals.modal(() => <DraftSplitter initialDraft={initialDraft} />));
}

function ComposerButton({ channelId }: { channelId: string }) {
  const icon = findIcon("ScissorsIcon") ?? findIcon("CopyIcon") ?? findIcon("KeyboardIcon");
  if (!icon) return null;
  return (
    <Components.TextareaButton
      icon={icon}
      label="Split this draft"
      onClick={() => openDraftSplitter(Stores.Drafts()?.getDraft(channelId) ?? "")}
    />
  );
}

export default definePlugin({
  name: "DraftSplitter",
  description: "Splits long drafts into messages you can copy and send in order.",
  authors: [ForkAuthor],
  sourceCredits: [
    {
      label: "Composer integration inspired by SplitLargeMessages by Reycko and justjxke",
      url: "https://github.com/Equicord/Equicord/tree/main/src/equicordplugins/splitLargeMessages",
    },
  ],
  action: {
    label: "Split a draft",
    run: () => openDraftSplitter(),
  },
  patches: [
    {
      find: '"channel.textarea.textarea-buttons.button-container-dense"',
      replacement: {
        match:
          /(\(0,(\i)\.jsxs\)\("div",\{[^{}]*?"data-flx":"channel\.textarea\.textarea-buttons\.button-container-dense",children:\[)(!\i&&\i&&)/,
        replace: (
          match,
          head: string,
          jsx: string,
          guard: string,
          offset: number,
          code: string,
        ) => {
          const props = code.lastIndexOf("channelId:", offset);
          const channelId = /^channelId:([\w$]+)/.exec(code.slice(props, props + 40))?.[1];
          if (!channelId) return match;
          return `${head}${guard}(0,${jsx}.jsx)($self.ComposerButton,{channelId:${channelId}}),${guard}`;
        },
      },
    },
  ],
  ComposerButton,
});
