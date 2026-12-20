import { useEffect, useRef, useState } from "react";
import { Bot, LoaderCircle, Send, ShoppingBag, X } from "lucide-react";
import { Link } from "react-router-dom";
import api from "../api/axios";
import { useCart } from "../hooks/useCart.js";

const conversationKey = "shopkart-ai-conversation";

const quickPrompts = [
  "Find laptops under ₹50,000",
  "Show me trending products",
  "Recommend a smartphone for gaming",
  "Track my latest order",
  "Show available offers",
];

export default function AiShoppingAssistant() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hi! I’m the ShopKart AI Assistant. I can help you find products, compare options, check offers, or track your orders.",
    },
  ]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState(
    () => localStorage.getItem(conversationKey) || ""
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [products, setProducts] = useState([]);
  const latestRef = useRef(null);
  const { addToCart } = useCart();

  useEffect(() => {
    if (!open) return;
    latestRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [open, messages, loading]);

  useEffect(() => {
    if (!conversationId) return;
    let active = true;
    api
      .get(`/ai/conversations/${conversationId}`)
      .then((response) => {
        if (!active) return;
        const savedMessages = response.data.messages || [];
        if (savedMessages.length) {
          setMessages(savedMessages);
        }
      })
      .catch(() => {
        if (!active) return;
        localStorage.removeItem(conversationKey);
        setConversationId("");
      });
    return () => {
      active = false;
    };
  }, [conversationId]);

  const sendMessage = async (messageText) => {
    const text = String(messageText || input).trim();
    if (!text || loading) return;

    setLoading(true);
    setError("");
    setInput("");
    setMessages((current) => [
      ...current,
      { role: "user", content: text },
    ]);

    try {
      const response = await api.post("/ai/chat", {
        message: text,
        conversationId: conversationId || undefined,
      });
      const data = response.data;
      setConversationId(data.conversationId);
      localStorage.setItem(conversationKey, data.conversationId);
      setMessages((current) => [
        ...current,
        { role: "assistant", content: data.reply },
      ]);
      setProducts(Array.isArray(data.products) ? data.products : []);
      if (Array.isArray(data.suggestions) && data.suggestions.length) {
        setMessages((current) => [
          ...current,
          {
            role: "suggestions",
            content: data.suggestions,
          },
        ]);
      }
    } catch (requestError) {
      const status = requestError.response?.status;
      const message =
        status === 503
          ? "The AI provider is not configured or is temporarily unavailable."
          : status === 429
            ? "The AI provider is busy due to usage limits. Please try again shortly."
          : requestError.response?.data?.message ||
            "Unable to reach the assistant. Please try again.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const startNewChat = () => {
    localStorage.removeItem(conversationKey);
    setConversationId("");
    setProducts([]);
    setError("");
    setMessages([
      {
        role: "assistant",
        content:
          "Hi! I’m the ShopKart AI Assistant. I can help you find products, compare options, check offers, or track your orders.",
      },
    ]);
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open ShopKart AI Assistant"
          className="fixed bottom-5 right-5 z-40 flex h-14 items-center gap-2 rounded-full bg-indigo-600 px-4 text-sm font-bold text-white shadow-xl transition hover:bg-indigo-700"
        >
          <Bot className="h-6 w-6" />
          <span className="hidden sm:inline">AI Assistant</span>
        </button>
      )}

      {open && (
        <section
          aria-label="ShopKart AI Assistant"
          className="fixed bottom-4 right-4 z-40 flex h-[min(680px,calc(100vh-32px))] w-[min(390px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          <header className="flex items-center justify-between bg-slate-950 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <div className="rounded-full bg-indigo-500 p-2">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <p className="font-bold">ShopKart AI Assistant</p>
                <p className="text-xs text-slate-300">Database-powered shopping help</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={startNewChat}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                New chat
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="rounded-lg p-2 text-slate-200 hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto px-3 py-4">
            <div className="space-y-3">
              {messages.map((message, index) =>
                message.role === "suggestions" ? (
                  <div key={`suggestions-${index}`} className="flex flex-wrap gap-2">
                    {message.content.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        disabled={loading}
                        onClick={() => sendMessage(suggestion)}
                        className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div
                    key={`${message.role}-${index}`}
                    className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                      message.role === "user"
                        ? "ml-auto rounded-br-md bg-indigo-600 text-white"
                        : "mr-auto rounded-bl-md bg-slate-100 text-slate-800"
                    }`}
                  >
                    {message.content}
                  </div>
                )
              )}

              {products.length > 0 && (
                <div className="space-y-2">
                  {products.map((product) => (
                    <article
                      key={product._id}
                      className="flex gap-3 rounded-xl border border-slate-200 p-2"
                    >
                      {product.image ? (
                        <img
                          src={product.image}
                          alt=""
                          className="h-20 w-20 rounded-lg bg-slate-100 object-contain"
                        />
                      ) : (
                        <div className="flex h-20 w-20 items-center justify-center rounded-lg bg-slate-100">
                          <ShoppingBag className="h-7 w-7 text-slate-400" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm font-bold text-slate-900">
                          {product.name}
                        </p>
                        <p className="mt-1 font-extrabold text-slate-900">
                          ₹{Number(product.price).toLocaleString("en-IN")}
                        </p>
                        <p className="text-xs text-slate-500">
                          {Number(product.stock) > 0 ? "In stock" : "Out of stock"}
                        </p>
                        <div className="mt-2 flex gap-2">
                          <Link
                            to={`/products/${product._id}`}
                            className="text-xs font-bold text-indigo-700"
                          >
                            View details
                          </Link>
                          <button
                            type="button"
                            disabled={Number(product.stock) <= 0}
                            onClick={() => addToCart(product)}
                            className="text-xs font-bold text-slate-800 disabled:text-slate-400"
                          >
                            Add to cart
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {loading && (
                <div className="mr-auto flex items-center gap-2 rounded-2xl rounded-bl-md bg-slate-100 px-3 py-2 text-sm text-slate-600">
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Thinking…
                </div>
              )}
              {error && (
                <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {error}
                </p>
              )}
            </div>
            <div ref={latestRef} />
          </div>

          {messages.length <= 1 && (
            <div className="flex gap-2 overflow-x-auto border-t border-slate-100 px-3 py-2">
              {quickPrompts.slice(0, 4).map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={loading}
                  onClick={() => sendMessage(prompt)}
                  className="shrink-0 rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-300"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(event) => {
              event.preventDefault();
              sendMessage();
            }}
            className="flex gap-2 border-t border-slate-200 p-3"
          >
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              maxLength={1000}
              disabled={loading}
              aria-label="Message the AI assistant"
              placeholder="Ask about products or orders…"
              className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="rounded-xl bg-indigo-600 p-2.5 text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-5 w-5" />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
