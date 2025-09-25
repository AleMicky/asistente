import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Send, Trash2, RefreshCw } from "lucide-react";

// Ajusta estas rutas a tu estructura
import { avatarFallback, bubbleStyles, classNames, hhmm, mapApiToChatMessages } from "../utils";
import type { ApiMessage, ChatMessage } from "../types/chart-message";
import type { ChatUIProps } from "../types/chat-ui-props";
import { createThreadUseCase, postQuestionUseCase } from "../actions";

export const ChatUI = ({
                           title = "Chat",
                           subtitle = "Asistente GSA",
                           initialMessages = [
                               {
                                   id: "m1",
                                   role: "assistant",
                                   content: "¡Hola! ¿En qué puedo ayudarte hoy?",
                                   time: hhmm(),
                               },
                           ],
                           inputPlaceholder = "Escribe un mensaje...",
                           hideHeader = false,
                       }: ChatUIProps) => {
    const [threadId, setThreadId] = useState<string>();
    const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
    const [input, setInput] = useState("");
    const [isTyping, setIsTyping] = useState(false);

    const endRef = useRef<HTMLDivElement | null>(null);

    // Cargar/crear threadId al montar
    useEffect(() => {
        let mounted = true;
        const saved = localStorage.getItem("threadId");
        if (saved) {
            setThreadId(saved);
            return;
        }
        (async () => {
            try {
                const id = await createThreadUseCase();
                if (!mounted) return;
                setThreadId(id);
                localStorage.setItem("threadId", id);
            } catch (e) {
                console.error("No se pudo crear el hilo:", e);
            }
        })();
        return () => {
            mounted = false;
        };
    }, []);

    // Autoscroll al final
    useEffect(() => {
        endRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isTyping]);


    // Limpiar y REINICIAR HILO (nuevo threadId)
    const clearAndNewThread = async () => {
        setInput("");
        setMessages([
            {
                id: crypto.randomUUID(),
                role: "system",
                content: "Creando un nuevo hilo…",
                time: hhmm(),
            },
        ]);

        try {
            localStorage.removeItem("threadId");
            const newId = await createThreadUseCase();
            setThreadId(newId);
            localStorage.setItem("threadId", newId);

            setMessages([
                {
                    id: crypto.randomUUID(),
                    role: "assistant",
                    content: "Nuevo hilo creado. ¿En qué puedo ayudarte?",
                    time: hhmm(),
                },
            ]);
        } catch (e) {
            console.error(e);
            setMessages([
                {
                    id: crypto.randomUUID(),
                    role: "system",
                    content: "No se pudo crear un nuevo hilo. Intenta nuevamente.",
                    time: hhmm(),
                },
            ]);
        }
    };

    // Envío de mensaje
    const sendMessage = async () => {
        const text = input.trim();
        if (!text) return;

        // Garantiza que exista un threadId
        let currentThread = threadId;
        if (!currentThread) {
            try {
                currentThread = await createThreadUseCase();
                setThreadId(currentThread);
                localStorage.setItem("threadId", currentThread);
            } catch (e) {
                console.error(e);
                setMessages((prev) => [
                    ...prev,
                    {
                        id: crypto.randomUUID(),
                        role: "system",
                        content: "No se pudo crear el hilo. Intenta nuevamente.",
                        time: hhmm(),
                    },
                ]);
                return;
            }
        }

        // 1) Agregamos el mensaje del usuario localmente
        const userMsg: ChatMessage = {
            id: crypto.randomUUID(),
            role: "user",
            content: text,
            time: hhmm(),
        };
        setMessages((prev) => [...prev, userMsg]);
        setInput("");
        setIsTyping(true);

        try {
            // 2) Llamamos a la API
            const apiReplies: ApiMessage[] = await postQuestionUseCase(currentThread, text);

            // 3) Convertimos SOLO respuestas del assistant
            const assistantMsgs = mapApiToChatMessages(apiReplies).filter(
                (m) => m.content && m.content.trim().length > 0
            );

            // 4) Las agregamos a la conversación
            if (assistantMsgs.length > 0) {
                setMessages((prev) => [...prev, ...assistantMsgs]);
            } else {
                setMessages((prev) => [
                    ...prev,
                    {
                        id: crypto.randomUUID(),
                        role: "assistant",
                        content: "No recibí respuesta del asistente.",
                        time: hhmm(),
                    },
                ]);
            }
        } catch (err: any) {
            console.error(err);
            setMessages((prev) => [
                ...prev,
                {
                    id: crypto.randomUUID(),
                    role: "system",
                    content: `Error al consultar la API: ${err?.message ?? "Desconocido"}`,
                    time: hhmm(),
                },
            ]);
        } finally {
            setIsTyping(false);
        }
    };

    const handleKeyDown: React.KeyboardEventHandler<HTMLTextAreaElement> = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            void sendMessage();
        }
    };

    const header = (
        <div className="border-b border-gray-200 p-4 flex items-center justify-between bg-white">
            <div className="min-w-0">
                <h2 className="text-lg font-semibold text-gray-900 truncate">{title}</h2>
                {subtitle && <p className="text-xs text-gray-500 truncate">{subtitle}</p>}
            </div>

            <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500 hidden sm:inline">{new Date().toLocaleDateString()}</span>

                {/* Limpiar chat (conservar hilo) */}


                {/* Limpiar y reiniciar hilo */}
                <button
                    type="button"
                    onClick={clearAndNewThread}
                    className="inline-flex items-center gap-2 h-9 px-3 rounded-xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                    title="Limpiar y reiniciar hilo"
                >
                    <RefreshCw className="h-4 w-4" />
                    <span className="hidden sm:inline text-sm">Nuevo hilo</span>
                </button>
            </div>
        </div>
    );

    return (
        <div className="mx-auto max-w-3xl h-[90vh] sm:h-[80vh] w-full rounded-3xl border border-gray-200 bg-gray-50 backdrop-blur shadow-lg flex flex-col overflow-hidden">
            {!hideHeader && header}

            {/* Zona de mensajes */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                <AnimatePresence initial={false}>
                    {messages.map((m) => (
                        <motion.div
                            key={m.id}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.16 }}
                            className={classNames("flex w-full gap-3", m.role === "user" ? "justify-end" : "justify-start")}
                        >
                            {/* Avatar lado izquierdo si assistant, derecho si user */}
                            {m.role !== "user" && (
                                <img
                                    src={m.avatarUrl || avatarFallback(m.role)}
                                    alt={m.role}
                                    className="h-8 w-8 rounded-full border border-gray-200 object-cover"
                                />
                            )}

                            <div className="max-w-[75%] sm:max-w-[70%]">
                                <div className={classNames("px-4 py-2 text-sm leading-relaxed", bubbleStyles[m.role])}>
                                    <pre className="whitespace-pre-wrap break-words font-sans text-[0.92rem]">{m.content}</pre>
                                </div>
                                <div className={classNames("mt-1 text-[10px] select-none", m.role === "user" ? "text-right text-gray-400" : "text-gray-400")}>
                                    {m.time || hhmm()}
                                </div>
                            </div>

                            {m.role === "user" && (
                                <img
                                    src={m.avatarUrl || avatarFallback(m.role)}
                                    alt={m.role}
                                    className="h-8 w-8 rounded-full border border-gray-200 object-cover"
                                />
                            )}
                        </motion.div>
                    ))}
                </AnimatePresence>

                {/* Typing indicator */}
                <AnimatePresence>
                    {isTyping && (
                        <motion.div
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.16 }}
                            className="flex items-center gap-2 text-sm text-gray-500"
                        >
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>El asistente está escribiendo…</span>
                        </motion.div>
                    )}
                </AnimatePresence>

                <div ref={endRef} />
            </div>

            {/* Zona de entrada */}
            <div className="border-t border-gray-200 p-3 sm:p-4 bg-white">
                <div className="flex gap-2 items-stretch">
                    {/* Área de texto */}
                    <div className="flex-1">
            <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={1}
                placeholder={inputPlaceholder}
                className="w-full h-10 resize-none rounded-2xl border border-gray-300 bg-white text-black px-4 pr-12 text-sm outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400"
            />
                        <p className="mt-1 text-[10px] text-gray-400">Enter para enviar • Shift+Enter para nueva línea</p>
                    </div>

                    {/* Botón Enviar */}
                    <button
                        onClick={() => void sendMessage()}
                        className="inline-flex items-center gap-2 px-4 rounded-xl bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800 disabled:opacity-60 disabled:cursor-not-allowed"
                        disabled={!input.trim() || isTyping}
                    >
                        <Send className="h-4 w-4" />
                        <span className="hidden sm:inline">Enviar</span>
                    </button>
                </div>
            </div>
        </div>
    );
};