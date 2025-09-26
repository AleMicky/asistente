import {useEffect, useRef, useState} from "react";
import {AnimatePresence, motion} from "framer-motion";
import {Loader2, Send, RefreshCw} from "lucide-react";

// Ajusta estas rutas a tu estructura
import {
    avatarFallback,
    bubbleStyles,
    classNames,
    hhmm,
    loadMessages,
    mapApiToChatMessages,
    saveMessages, storageKey,
    uuidv4
} from "../utils";
import type {ApiMessage, ChatMessage} from "../types/chart-message";
import type {ChatUIProps} from "../types/chat-ui-props";
import {createThreadUseCase, postQuestionUseCase} from "../actions";

export const ChatUI = ({
                           title = "Chat",
                           subtitle = "Asistente GSA",
                           initialMessages = [
                               {
                                   id: uuidv4(),
                                   role: "assistant",
                                   content: "¡Hola! ¿En qué puedo ayudarte hoy?",
                                   time: hhmm(),
                               },
                           ],
                           inputPlaceholder = "Escribe un mensaje...",
                           hideHeader = false,
                       }: ChatUIProps) => {
    const [threadId, setThreadId] = useState<string | undefined>(undefined);

    // Inicializador perezoso: evita setState en useEffect de montaje
    const [messages, setMessages] = useState<ChatMessage[]>(
        () => loadMessages(undefined) ?? initialMessages
    );

    const [input, setInput] = useState("");
    const [isTyping, setIsTyping] = useState(false);
    const endRef = useRef<HTMLDivElement | null>(null);

    // Crear/cargar threadId UNA sola vez
    useEffect(() => {
        let mounted = true;
        const saved = localStorage.getItem("threadId");
        if (saved) {
            setThreadId(saved);
        } else {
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
        }
        return () => {
            mounted = false;
        };
    }, []);

    // Migrar pending → chatMessages_<threadId> SOLO una vez por hilo
    const migratedRef = useRef<string | null>(null);
    useEffect(() => {
        if (!threadId) return;
        if (migratedRef.current === threadId) return;

        const existing = loadMessages(threadId);
        if (existing && existing.length) {
            setMessages(existing);
        } else {
            const pending = loadMessages(undefined) ?? messages;
            saveMessages(threadId, pending);
            setMessages(pending);
            localStorage.removeItem(storageKey(undefined));
        }
        migratedRef.current = threadId;
        // ⚠️ Importante: este efecto SOLO depende de threadId
        // No agregar `messages` como dependencia para evitar bucles
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [threadId]);

    // Persistir mensajes (no causa bucles porque no hace setState)
    useEffect(() => {
        saveMessages(threadId, messages);
    }, [messages, threadId]);

    // Autoscroll
    useEffect(() => {
        endRef.current?.scrollIntoView({behavior: "smooth"});
    }, [messages, isTyping]);


    // Limpiar y reiniciar hilo (nuevo threadId)
    const clearAndNewThread = async () => {
        setInput("");
        const creating: ChatMessage[] = [
            {id: uuidv4(), role: "system", content: "Creando un nuevo hilo…", time: hhmm()},
        ];
        setMessages(creating);
        saveMessages(threadId, creating);

        try {
            const newId = await createThreadUseCase();
            setThreadId(newId);
            localStorage.setItem("threadId", newId);

            const welcome: ChatMessage[] = [
                {id: uuidv4(), role: "assistant", content: "Nuevo hilo creado. ¿En qué puedo ayudarte?", time: hhmm()},
            ];
            setMessages(welcome);
            saveMessages(newId, welcome);
        } catch (e) {
            console.error(e);
            const errMsg: ChatMessage[] = [
                {
                    id: uuidv4(),
                    role: "system",
                    content: "No se pudo crear un nuevo hilo. Intenta nuevamente.",
                    time: hhmm()
                },
            ];
            setMessages(errMsg);
            saveMessages(threadId, errMsg);
        }
    };

    const mergeAssistantReplies = (incoming: ChatMessage[]) => {
        setMessages(prev => {
            const seen = new Set(
                prev.filter(x => x.role === "assistant").map(x => x.content.trim())
            );
            const uniques = incoming.filter(x => !seen.has(x.content.trim()));
            return uniques.length ? [...prev, ...uniques] : prev;
        });
    };
    // Enviar mensaje
    const sendMessage = async () => {
        const text = input.trim();
        if (!text) return;

        // Garantiza threadId (igual que antes)
        let currentThread = threadId;
        if (!currentThread) {
            try {
                currentThread = await createThreadUseCase();
                setThreadId(currentThread);
                localStorage.setItem("threadId", currentThread);
            } catch (e) {
                console.error(e);
                setMessages(prev => [
                    ...prev,
                    { id: uuidv4(), role: "system", content: "No se pudo crear el hilo. Intenta nuevamente.", time: hhmm() },
                ]);
                return;
            }
        }

        // Agrega el mensaje del usuario
        const userMsg: ChatMessage = { id: uuidv4(), role: "user", content: text, time: hhmm() };
        setMessages(prev => [...prev, userMsg]);
        setInput("");
        setIsTyping(true);

        try {
            const apiReplies: ApiMessage[] = await postQuestionUseCase(currentThread!, text);
            const assistantMsgs = mapApiToChatMessages(apiReplies);

            if (assistantMsgs.length > 0) {
                // 👉 aquí la magia: fusiona evitando duplicados
                mergeAssistantReplies(assistantMsgs);
            } else {
                mergeAssistantReplies([
                    { id: uuidv4(), role: "assistant", content: "No recibí respuesta del asistente.", time: hhmm() },
                ]);
            }
        } catch (err: any) {
            console.error(err);
            mergeAssistantReplies([
                { id: uuidv4(), role: "system", content: `Error al consultar la API: ${err?.message ?? "Desconocido"}`, time: hhmm() },
            ]);
        } finally {
            setIsTyping(false);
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



                <button
                    type="button"
                    onClick={clearAndNewThread}
                    className="inline-flex items-center gap-2 h-9 px-3 rounded-xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                    title="Limpiar y reiniciar hilo"
                >
                    <RefreshCw className="h-4 w-4"/>
                    <span className="hidden sm:inline text-sm">Nuevo hilo</span>
                </button>
            </div>
        </div>
    );

    return (
        <div
            className="mx-auto max-w-3xl h-[90vh] sm:h-[80vh] w-full rounded-3xl border border-gray-200 bg-gray-50 backdrop-blur shadow-lg flex flex-col overflow-hidden">
            {!hideHeader && header}

            {/* Zona de mensajes */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                <AnimatePresence initial={false}>
                    {messages.map(m => (
                        <motion.div
                            key={m.id}
                            initial={{opacity: 0, y: 8}}
                            animate={{opacity: 1, y: 0}}
                            exit={{opacity: 0, y: -8}}
                            transition={{duration: 0.16}}
                            className={classNames("flex w-full gap-3", m.role === "user" ? "justify-end" : "justify-start")}
                        >
                            {m.role !== "user" && (
                                <img
                                    src={m.avatarUrl || avatarFallback(m.role)}
                                    alt={m.role}
                                    className="h-8 w-8 rounded-full border border-gray-200 object-cover"
                                />
                            )}

                            <div className="max-w-[75%] sm:max-w-[70%]">
                                <div className={classNames("px-4 py-2 text-sm leading-relaxed", bubbleStyles[m.role])}>
                                    <pre
                                        className="whitespace-pre-wrap break-words font-sans text-[0.92rem]">{m.content}</pre>
                                </div>
                                <div
                                    className={classNames(
                                        "mt-1 text-[10px] select-none",
                                        m.role === "user" ? "text-right text-gray-400" : "text-gray-400",
                                    )}
                                >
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
                            initial={{opacity: 0, y: 8}}
                            animate={{opacity: 1, y: 0}}
                            exit={{opacity: 0, y: -8}}
                            transition={{duration: 0.16}}
                            className="flex items-center gap-2 text-sm text-gray-500"
                        >
                            <Loader2 className="h-4 w-4 animate-spin"/>
                            <span>El asistente está escribiendo…</span>
                        </motion.div>
                    )}
                </AnimatePresence>

                <div ref={endRef}/>
            </div>

            {/* Zona de entrada */}
            <div className="border-t border-gray-200 p-3 sm:p-4 bg-white">
                <div className="flex gap-2 items-stretch">
                    <div className="flex-1">
            <textarea
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => {
                    if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void sendMessage();
                    }
                }}
                rows={1}
                placeholder={inputPlaceholder}
                className="w-full h-10 resize-none rounded-2xl border border-gray-300 bg-white text-black px-4 pr-12 text-sm outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400"
            />
                        <p className="mt-1 text-[10px] text-gray-400">Enter para enviar • Shift+Enter para nueva
                            línea</p>
                    </div>

                    <button
                        onClick={() => void sendMessage()}
                        className="inline-flex items-center gap-2 px-4 rounded-xl bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800 disabled:opacity-60 disabled:cursor-not-allowed"
                        disabled={!input.trim() || isTyping}
                    >
                        <Send className="h-4 w-4"/>
                        <span className="hidden sm:inline">Enviar</span>
                    </button>
                </div>
            </div>
        </div>
    );
};