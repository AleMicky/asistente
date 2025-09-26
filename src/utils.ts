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
        id: uuidv4(),
        role: "assistant" as const,
        content: contentToText(m.content),
        time: hhmm(),
    }));
};

export function uuidv4(): string {
    // Si existe crypto.randomUUID lo usamos
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID(); // ✔️ aquí debe ser crypto.randomUUID()
    }

    // Fallback (RFC4122 v4)
    const bytes = new Uint8Array(16);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
        crypto.getRandomValues(bytes);
    } else {
        // Fallback aún más básico si no existe crypto
        for (let i = 0; i < 16; i++) {
            bytes[i] = Math.floor(Math.random() * 256);
        }
    }

    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    return [...bytes]
        .map((b, i) => {
            const s = b.toString(16).padStart(2, "0");
            if (i === 4 || i === 6 || i === 8 || i === 10) return "-" + s;
            return s;
        })
        .join("");
}


export const storageKey = (id?: string) =>
    id ? `chatMessages_${id}` : "chatMessages__pending";

export const loadMessages = (id?: string) => {
    const raw = localStorage.getItem(storageKey(id));
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : null;
    } catch {
        return null;
    }
};

export const saveMessages = (id: string | undefined, messages: unknown) => {
    localStorage.setItem(storageKey(id), JSON.stringify(messages));
};