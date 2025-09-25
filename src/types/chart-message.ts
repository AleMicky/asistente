export type Role = "user" | "assistant" | "system";

export type ChatMessage = {
    id: string;
    role: Role;
    content: string;
    time?: string; // hh:mm
    avatarUrl?: string;
};

export type ApiContent = { value: string; annotations: unknown[] };
export type ApiMessage = { role: "user" | "assistant"; content: ApiContent[] };