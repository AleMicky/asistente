import type {ChatMessage} from "./chart-message.ts";

export type ChatUIProps = {
    title?: string;
    subtitle?: string;
    initialMessages?: ChatMessage[];
    /**
     * Maneja el envío de mensajes. Si no se provee, se usa un bot eco demo.
     * Debe retornar, opcionalmente, un mensaje de respuesta (assistant).
     */
    onSend?: (message: ChatMessage) => Promise<ChatMessage | void> | ChatMessage | void;
    /**
     * Placeholder del input
     */
    inputPlaceholder?: string;
    /**
     * Deshabilita el panel superior (título, subtítulo)
     */
    hideHeader?: boolean;
};
