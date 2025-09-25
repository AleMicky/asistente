import type {ApiContent, ApiMessage, ChatMessage, Role} from "./types/chart-message.ts";

export function classNames(...xs: Array<string | false | null | undefined>) {
    return xs.filter(Boolean).join(" ");
}

export const bubbleStyles: Record<Role, string> = {
    user: "bg-blue-600/90 text-white rounded-2xl rounded-br-md",

    assistant:
        "bg-white text-gray-900 dark:bg-zinc-800 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700 rounded-2xl rounded-bl-md",
    system:
        "bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-200 border border-amber-200/60 dark:border-amber-800/60 rounded-xl",
};

export const avatarFallback = (role: Role) =>
    role === "user" ?
        "https://api.dicebear.com/8.x/thumbs/svg?seed=You" :
        "https://api.dicebear.com/8.x/thumbs/svg?seed=Bot";

// Utilidad simple para hora local HH:MM
export const hhmm = (d = new Date()) => d.toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"});

export const contentToText = (parts: ApiContent[]) =>
     parts?.map(p => p?.value ?? "").filter(Boolean).join("\n\n");


export const mapApiToChatMessages = (apiMsgs: ApiMessage[]): ChatMessage[] => {
    const onlyAssistant = apiMsgs.filter(m => m.role === "assistant");
    return onlyAssistant.map(m => ({
        id: crypto.randomUUID(),
        role: "assistant" as const,
        content: contentToText(m.content),
        time: hhmm(),
    }));
};