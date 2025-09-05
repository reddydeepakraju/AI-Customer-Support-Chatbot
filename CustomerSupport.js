import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bot, Send, User, Loader2, Mail, Phone, MessageSquare, Settings, RefreshCw } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

/**
 * Customer Support AI Chatbot — Single-file React widget
 * -----------------------------------------------------
 * - Tailwind CSS for styling
 * - shadcn/ui Button & Card components, lucide-react icons
 * - Framer Motion animations
 * - LocalStorage conversation persistence
 * - Quick replies & light intent engine (rule-based fallback)
 * - Pluggable knowledge base + example policies
 * - Faux "AI" responder you can replace with your backend/LLM
 * - Escalation to human with contact capture
 *
 * How to use:
 * 1) Drop <SupportChatbot /> anywhere in your app.
 * 2) Edit BRAND, KB, and ROUTES to match your business.
 * 3) Replace `fakeAiReply()` with a fetch() call to your API when ready.
 */

// ------------------------
// Config — tailor for your brand
// ------------------------
const BRAND = {
  name: "Acme Store",
  primary: "from-indigo-500 to-violet-500",
  avatarUrl: "",
  email: "support@acmestore.com",
  phone: "+1 (555) 123-4567",
  hours: "Mon–Fri, 9am–6pm",
};

// Knowledge base (short answers). Add/modify freely.
const KB: Record<string, string> = {
  shipping: `We ship within 24–48 hours. Standard delivery takes 3–5 business days. Express is 1–2 days.`,
  returns: `30-day hassle-free returns on most items. Start a return from your account > Orders > Return.`,
  refund: `Refunds are issued to the original payment method within 5–7 business days after we receive your return.`,
  warranty: `All Acme devices include a 1-year limited warranty covering manufacturing defects.`,
  hours: `Our support hours are ${BRAND.hours}.`,
  contact: `You can reach us at ${BRAND.email} or ${BRAND.phone}.`,
  order_status: `Share your order number (e.g., AC-12345) and I'll check the latest status for you.`,
  cancel: `We can cancel if the order hasn't shipped. Please provide your order number.`,
  exchange: `Exchanges are available within 30 days. Tell me the item and size you want.`,
  faq: `Top FAQs: Shipping, Returns, Warranty, Order Status, Payments, Account.`,
};

// Quick replies (chips under composer)
const QUICK_REPLIES = [
  { key: "order_status", label: "Track my order" },
  { key: "returns", label: "Return & refund" },
  { key: "shipping", label: "Shipping info" },
  { key: "contact", label: "Contact support" },
  { key: "warranty", label: "Warranty" },
];

// Lightweight intent routing (keyword -> kb key)
const ROUTES: Array<{ test: RegExp; key: keyof typeof KB }> = [
  { test: /(track|where.*order|order status|shipment|package)/i, key: "order_status" },
  { test: /(return|refund|money back|exchange)/i, key: "returns" },
  { test: /(warranty|guarantee)/i, key: "warranty" },
  { test: /(ship|delivery|express|standard)/i, key: "shipping" },
  { test: /(contact|email|phone|agent|human|representative)/i, key: "contact" },
  { test: /(hours|open|support time)/i, key: "hours" },
  { test: /(cancel)/i, key: "cancel" },
  { test: /(faq|help|support)/i, key: "faq" },
];

// ------------------------
// Types
// ------------------------
type Msg = {
  id: string;
  role: "user" | "bot";
  text: string;
  ts: number;
};

// ------------------------
// Helpers
// ------------------------
const rid = () => Math.random().toString(36).slice(2);
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Faux AI: prioritizes ROUTES/KB; else a generic helpful reply
async function fakeAiReply(userText: string): Promise<string> {
  // Try route
  const match = ROUTES.find((r) => r.test.test(userText));
  if (match) return KB[match.key];

  // Order number detection
  const order = userText.match(/\b(AC[- ]?\d{4,6})\b/i);
  if (order) {
    const id = order[1].replace(/\s+/g, "");
    return `Thanks! Looking up order **${id.toUpperCase()}**...\nCurrent status: *Processing*. Estimated ship date: **in 1–2 business days**. I can notify you by email once it ships—want that?`;
  }

  // Default helpful response
  return `I can help with **orders, returns, shipping, warranty, and account**. Try asking: *\"Track my order AC-12345\"*, *\"What is your return policy?\"*, or tap a quick reply below.`;
}

// ------------------------
// UI — Chat widget
// ------------------------
export default function SupportChatbot() {
  const [open, setOpen] = useState(true);
  const [input, setInput] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>(() => {
    try {
      const saved = localStorage.getItem("acme_chat_msgs");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [typing, setTyping] = useState(false);
  const [escalate, setEscalate] = useState(false);
  const [contact, setContact] = useState({ email: "", message: "" });
  const endRef = useRef<HTMLDivElement | null>(null);

  const welcome = useMemo(
    () => ({
      id: rid(),
      role: "bot" as const,
      ts: Date.now(),
      text: `Hi! I\'m your ${BRAND.name} assistant. Ask me about **orders, shipping, returns, refunds, or warranty**.`,
    }),
    []
  );

  useEffect(() => {
    if (msgs.length === 0) setMsgs([welcome]);
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("acme_chat_msgs", JSON.stringify(msgs));
    } catch {}
  }, [msgs]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, typing]);

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content) return;
    const userMsg: Msg = { id: rid(), role: "user", text: content, ts: Date.now() };
    setMsgs((m) => [...m, userMsg]);
    setInput("");

    setTyping(true);
    await delay(450 + Math.min(1200, Math.round(content.length * 15)));
    const botText = await fakeAiReply(content);
    const botMsg: Msg = { id: rid(), role: "bot", text: botText, ts: Date.now() };
    setMsgs((m) => [...m, botMsg]);
    setTyping(false);
  }

  function resetChat() {
    setMsgs([welcome]);
  }

  function QuickReplies() {
    return (
      <div className="flex gap-2 flex-wrap p-2">
        {QUICK_REPLIES.map((q) => (
          <button
            key={q.key}
            onClick={() => send(q.label)}
            className="text-sm rounded-full px-3 py-1 bg-muted hover:bg-muted/70 transition shadow-sm"
          >
            {q.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {/* Launcher */}
      <div className="flex justify-end mb-2">
        <Button
          onClick={() => setOpen((o) => !o)}
          className="rounded-2xl shadow-lg px-4 py-2"
        >
          <MessageSquare className="w-4 h-4 mr-2" />
          {open ? "Close chat" : "Chat with us"}
        </Button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
          >
            <Card className="w-[360px] sm:w-[380px] rounded-2xl shadow-2xl overflow-hidden">
              <div className={`bg-gradient-to-r ${BRAND.primary} p-3 text-white flex items-center justify-between`}>
                <div className="flex items-center gap-2">
                  {BRAND.avatarUrl ? (
                    <img src={BRAND.avatarUrl} alt="brand" className="w-8 h-8 rounded-full" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-white/20 grid place-items-center"><Bot className="w-5 h-5" /></div>
                  )}
                  <div>
                    <div className="font-semibold leading-tight">{BRAND.name} Support</div>
                    <div className="text-xs opacity-90">Typical reply under 2 min</div>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button variant="secondary" size="sm" className="h-7 px-2" onClick={() => setEscalate(true)}>
                    <Mail className="w-4 h-4 mr-1" /> Email us
                  </Button>
                  <Button variant="secondary" size="sm" className="h-7 px-2" onClick={resetChat}>
                    <RefreshCw className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <CardContent className="p-0">
                {/* Messages */}
                <div className="h-[440px] overflow-y-auto p-3 space-y-3 bg-background">
                  {msgs.map((m) => (
                    <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[78%] rounded-2xl px-3 py-2 text-sm shadow-sm ${m.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                        <MessageContent text={m.text} />
                        <div className="text-[10px] opacity-60 mt-1">{new Date(m.ts).toLocaleTimeString()}</div>
                      </div>
                    </div>
                  ))}

                  {/* Typing indicator */}
                  <AnimatePresence>
                    {typing && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="flex justify-start"
                      >
                        <div className="bg-muted rounded-2xl px-3 py-2 shadow-sm">
                          <div className="flex items-center gap-2 text-sm">
                            <Loader2 className="w-4 h-4 animate-spin" /> typing…
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <div ref={endRef} />
                </div>

                {/* Quick replies */}
                <QuickReplies />

                {/* Composer */}
                <div className="p-3 border-t flex items-center gap-2">
                  <input
                    className="flex-1 rounded-xl border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="Ask about orders, returns, shipping…"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && send()}
                  />
                  <Button className="rounded-xl" onClick={() => send()}>
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Escalation Modal */}
            <AnimatePresence>
              {escalate && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 bg-black/40 grid place-items-center p-4"
                  onClick={() => setEscalate(false)}
                >
                  <motion.div
                    initial={{ y: 16, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: 16, opacity: 0 }}
                    onClick={(e) => e.stopPropagation()}
                    className="bg-background w-full max-w-md rounded-2xl shadow-xl overflow-hidden"
                  >
                    <div className="p-4 border-b flex items-center gap-2">
                      <Settings className="w-4 h-4" />
                      <div className="font-medium">Email our team</div>
                    </div>
                    <div className="p-4 space-y-3">
                      <p className="text-sm">Leave your details and we\'ll get back to you during {BRAND.hours}.</p>
                      <div className="space-y-2">
                        <label className="text-xs">Email</label>
                        <input
                          type="email"
                          placeholder="you@example.com"
                          className="w-full rounded-xl border px-3 py-2 text-sm"
                          value={contact.email}
                          onChange={(e) => setContact((c) => ({ ...c, email: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs">Message</label>
                        <textarea
                          placeholder="Tell us what you need help with"
                          className="w-full rounded-xl border px-3 py-2 text-sm min-h-[100px]"
                          value={contact.message}
                          onChange={(e) => setContact((c) => ({ ...c, message: e.target.value }))}
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" onClick={() => setEscalate(false)}>Cancel</Button>
                        <Button onClick={() => {
                          // In production, submit to your helpdesk/ticket API here.
                          const ticketId = `TCK-${Math.floor(Math.random()*90000+10000)}`;
                          setMsgs((m) => [
                            ...m,
                            { id: rid(), role: "bot", ts: Date.now(), text: `Thanks! I\'ve created ticket **${ticketId}** and emailed ${contact.email}. Our team will reply soon.` },
                          ]);
                          setEscalate(false);
                          setContact({ email: "", message: "" });
                        }}>Submit</Button>
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ------------------------
// Message renderer (mini-markdown)
// ------------------------
function MessageContent({ text }: { text: string }) {
  // very small markdown: **bold**, *italic*, line breaks
  const html = text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/\n/g, "<br/>");
  return (
    <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: html }} />
  );
}
