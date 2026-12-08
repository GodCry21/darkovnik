import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Icon } from "./Icon";
import {
  call,
  initBridge,
  GAS_URL,
  GOOGLE_CLIENT_ID,
  session,
  setSession,
  readCached,
  writeCached,
  clearCached,
  money,
  shortDate,
  uploadWebP,
} from "./api";
const I = Icon as any;
type Screen =
  | "overview"
  | "wishes"
  | "groups"
  | "calendar"
  | "messages"
  | "profile"
  | "feedback";
type ModalName =
  | "gift"
  | "reserve"
  | "reservation"
  | "received"
  | "createGroup"
  | "groupSettings"
  | "invite"
  | "shares"
  | "event"
  | "alerts"
  | "revealConfirm"
  | "feedback"
  | "nickname"
  | "leaveGroup"
  | "removeGroupMember"
  | "dissolveGroup"
  | null;
// Datumy podle místního času, ne UTC (bez posunu dne kolem půlnoci).
const localISODate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const birthdayMinDate = () => {
  const date = new Date();
  const year = date.getFullYear() - 100;
  // Přestupný den 29. 2. nepřevádíme mimo rozsah kalendáře.
  return `${year}-01-01`;
};

const emptyGift = () => ({
  name: "",
  price: "",
  url: "",
  image: "",
  quantity: 1,
  notes: "",
    priority: "none",
    exactProduct: false,
  groupIds: [] as string[],
});
const NAV: [Screen, string, string][] = [
  ["overview", "Přehled", "home"],
  ["wishes", "Moje přání", "heart"],
  ["groups", "Skupiny", "users"],
  ["calendar", "Kalendář", "calendar"],
  ["messages", "Zprávy", "message"],
  ["profile", "Profil", "user"],
  ["feedback", "Nápady", "lightbulb"],
];
const stateTag = (p: any) =>
  p === "high"
    ? "Vysoká priorita"
    : p === "medium"
      ? "Střední priorita"
      : p === "low"
        ? "Nižší priorita"
        : "";
const bool = (v: any) => String(v).toLowerCase() === "true";
const eventType = (e: any) =>
  e.kind === "birthday"
    ? "birthday"
    : e.kind === "nameday"
      ? "nameday"
      : e.kind === "holiday"
        ? bool(e.isGifted)
          ? "giftHoliday"
          : "holiday"
        : "custom";
const eventText = (e: any) =>
  ({
    birthday: "Narozeniny",
    nameday: "Jmeniny",
    holiday: "Svátek",
    giftHoliday: "Svátek",
    custom: "Vlastní",
  })[eventType(e)];
// Bezpečně známé vokativy; u neznámých jmen nezobrazujeme chybný pád.
const vocative = (full: string) => {
  const first = (full || "").trim().split(/\s+/)[0];
  const names: Record<string, string> = {
    Jakub: "Jakube",
    Petr: "Petře",
    Martin: "Martine",
    Tomáš: "Tomáši",
    Jan: "Jane",
    Pavel: "Pavle",
    David: "Davide",
    Michal: "Michale",
    Ondřej: "Ondřeji",
    Jiří: "Jiří",
    Josef: "Josefe",
    Lukáš: "Lukáši",
    Adam: "Adame",
    Filip: "Filipe",
    Daniel: "Danieli",
    Jana: "Jano",
    Tereza: "Terezo",
    Lucie: "Lucie",
    Eva: "Evo",
    Anna: "Anno",
    Marie: "Marie",
    Kateřina: "Kateřino",
    Veronika: "Veroniko",
    Petra: "Petro",
    Lenka: "Lenko",
    Martina: "Martino",
    Barbora: "Barboro",
    Eliška: "Eliško",
    Karolína: "Karolíno",
    Klára: "Kláro",
    Monika: "Moniko",
  };
  return names[first] || "";
};
const dateForYear = (e: any, y: number) => {
  const s = String(e.date || "");
  return bool(e.repeatYearly) ? `${y}-${s.slice(5, 10)}` : s.slice(0, 10);
};
function Avatar({
  name = "",
  avatar = "",
  size = "md",
}: {
  name?: string;
  avatar?: string;
  size?: string;
}) {
  return (
    <span className={"avatar sage avatar-" + size}>
      {avatar ? (
        <img src={avatar} alt="" />
      ) : (
        name.trim().slice(0, 1).toUpperCase() || "?"
      )}
    </span>
  );
}
function Btn({
  children,
  onClick,
  variant = "primary",
  icon,
  disabled,
  type = "button",
}: {
  children?: React.ReactNode;
  onClick?: () => void;
  variant?: string;
  icon?: string;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      className={"button button-" + variant}
      onClick={onClick}
      disabled={disabled}
    >
      {icon && <I name={icon} size={17} />} {children}
    </button>
  );
}
function Header({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      <div className="header-actions">{children}</div>
    </header>
  );
}
function SectionTitle({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="section-header">
      <h2>{title}</h2>
      {action && (
        <button onClick={onAction}>
          {action} <I name="chevron" size={15} />
        </button>
      )}
    </div>
  );
}
function Empty({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="live-empty panel">
      <I name="gift" size={25} />
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
function Dialog({
  title,
  eyebrow = "DÁRKOVNÍK",
  children,
  onClose,
  wide = false,
}: {
  title: string;
  eyebrow?: string;
  children: React.ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = old;
      window.removeEventListener("keydown", key);
    };
  }, []);
  return (
    <div
      className="flow-layer"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button className="flow-backdrop" onClick={onClose} aria-label="Zavřít" />
      <section
        ref={ref}
        tabIndex={-1}
        className={"flow-panel" + (wide ? " wide" : "")}
      >
        <header className="flow-header">
          <button
            className="flow-mobile-back"
            onClick={onClose}
            aria-label="Zpět"
          >
            <I name="arrow" />
          </button>
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
          </div>
          <button className="flow-close" onClick={onClose} aria-label="Zavřít">
            <I name="close" />
          </button>
        </header>
        <div className="flow-content">{children}</div>
      </section>
    </div>
  );
}
function Field({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field">
      <label>{title}</label>
      {children}
    </div>
  );
}
function Qty({
  value,
  onChange,
  min = 1,
  max = 999,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <div className="quantity-control">
      <button
        type="button"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        −
      </button>
      <input
        aria-label="Počet kusů"
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) =>
          onChange(Math.min(max, Math.max(min, Number(e.target.value) || min)))
        }
      />
      <button
        type="button"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        +
      </button>
    </div>
  );
}
type GiftFilter = "all" | "available" | "full" | "mine" | "priority";
type GiftSort =
  | "newest"
  | "oldest"
  | "priceAsc"
  | "priceDesc"
  | "name"
  | "priority";

function GiftToolbar({
  search,
  onSearch,
  filter,
  onFilter,
  sort,
  onSort,
}: {
  search: string;
  onSearch: (value: string) => void;
  filter: GiftFilter;
  onFilter: (value: GiftFilter) => void;
  sort: GiftSort;
  onSort: (value: GiftSort) => void;
}) {
  return (
    <div
      className="gift-toolbar"
      role="search"
      aria-label="Hledání a filtrování přání"
    >
      <div className="gift-search">
        <I name="search" size={17} />
        <input
          type="search"
          aria-label="Hledat přání"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Hledat přání…"
        />
      </div>
      <div className="gift-select">
        <select
          aria-label="Filtrovat přání"
          value={filter}
          onChange={(e) => onFilter(e.target.value as GiftFilter)}
        >
          <option value="all">Všechna přání</option>
          <option value="available">Dostupná</option>
          <option value="full">Plně rezervovaná</option>
          <option value="mine">Moje rezervace</option>
          <option value="priority">S prioritou</option>
        </select>
      </div>
      <div className="gift-select">
        <select
          aria-label="Seřadit přání"
          value={sort}
          onChange={(e) => onSort(e.target.value as GiftSort)}
        >
          <option value="newest">Nejnovější</option>
          <option value="oldest">Nejstarší</option>
          <option value="priceAsc">Cena od nejnižší</option>
          <option value="priceDesc">Cena od nejvyšší</option>
          <option value="name">Název A–Z</option>
          <option value="priority">Podle priority</option>
        </select>
      </div>
    </div>
  );
}

function Product({
  g,
  owner,
  groups,
  onEdit,
  onReserve,
  onReceive,
  onMessage,
  onManage,
}: {
  g: any;
  owner: boolean;
  groups: any[];
  onEdit: () => void;
  onReserve: () => void;
  onReceive: () => void;
  onMessage: () => void;
  onManage: (r: any) => void;
}) {
  const groupNames = (g.groupIds || [])
    .map((id: string) => groups.find((x) => x.id === id)?.name)
    .filter(Boolean);
  const [noteExpanded, setNoteExpanded] = useState(false);
  const [noteOverflow, setNoteOverflow] = useState(false);
  const noteRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = noteRef.current;
    if (!el) return;
    const measure = () => {
      // Měříme jen sbalenou poznámku; při rozbalení zůstane tlačítko viditelné.
      if (!noteExpanded) setNoteOverflow(el.scrollHeight > el.clientHeight + 2);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [g.notes, noteExpanded]);
  return (
    <article className="product-card panel">
      <div className="product-image live-image">
        {g.image ? (
          <img src={g.image} loading="lazy" alt="" />
        ) : (
          <I name="gift" size={39} />
        )}{" "}
        {g.isNew && <span className="v7-new-gift">Nové</span>}
        {stateTag(g.priority) && (
          <span className="image-badge">{stateTag(g.priority)}</span>
        )}
        {owner && (
          <button
            className="more-button"
            onClick={onEdit}
            aria-label={"Upravit " + g.name}
          >
            <I name="more" />
          </button>
        )}
      </div>
      <div className="product-content">
        <p className="store">
          {g.url ? (
            <a href={g.url} target="_blank" rel="noreferrer">
              <I name="link" size={14} />{" "}
              {(() => {
                try {
                  return new URL(g.url).hostname.replace("www.", "");
                } catch {
                  return "Odkaz na produkt";
                }
              })()}
            </a>
          ) : (
            <span>Seznam přání</span>
          )}
        </p>
        <h2>{g.name}</h2>
        {g.url && <span className={bool(g.exactProduct) ? "product-exact" : "product-inspiration"}>
          {bool(g.exactProduct) ? "Přesně tento produkt" : "Odkaz pro inspiraci"}
        </span>}
        <strong className="price">{money(g.price)}</strong>
        {g.notes?.trim() && (
          <div className="product-description">
            <p
              ref={noteRef}
              className={"product-note" + (noteExpanded ? " expanded" : "")}
            >
              {g.notes}
            </p>
            {(noteOverflow || noteExpanded) && (
              <button
                type="button"
                className="product-note-toggle"
                aria-expanded={noteExpanded}
                onClick={() => setNoteExpanded((value) => !value)}
              >
                {noteExpanded ? "Zobrazit méně" : "Zobrazit více"}
              </button>
            )}
          </div>
        )}
        <div className="product-meta">
          <span>
            {g.displayKind === 'active' ? 'Zbývá' : g.displayKind === 'received' ? 'Obdrženo' : 'Množství'} <b>{g.displayQuantity ?? g.quantity} ks</b>
          </span>
          <span>
            {owner
              ? (g.displayKind === 'received' ? 'Z již obdržených kusů' : g.displayKind === 'active' ? 'K dispozici pro další dárky' : `Dostáno ${g.receivedQuantity || 0} ks`)
              : g.available > 0
                ? `Volné ${g.available} ks`
                : "Vše rezervováno"}
          </span>
        </div>
        {owner && (
          <p className="live-caption">
            {groupNames.length
              ? "Sdíleno: " + groupNames.join(", ")
              : "Zatím nesdíleno"}
          </p>
        )}
        {!owner && <p className="live-caption">Pro: {g.ownerName}</p>}
        <div className="live-card-actions">
          {owner ? (
            <>
              <Btn variant="secondary" onClick={onEdit}>
                Upravit
              </Btn>
              <Btn variant="ghost" onClick={onReceive}>
                Už jsem dostal/a
              </Btn>
            </>
          ) : (
            <>
              <Btn onClick={onReserve} disabled={!(Number(g.available) > 0)}>
                Rezervovat
              </Btn>
              <Btn variant="secondary" onClick={onMessage}>
                Zeptat se
              </Btn>
            </>
          )}
        </div>
        {!owner &&
          (g.mine || []).map((r: any) => (
            <button
              className="live-inline-action"
              key={r.id}
              onClick={() => onManage(r)}
            >
              {r.status === "purchased" ? "Nakoupeno" : "Rezervováno"} ·{" "}
              {r.quantity} ks <span className="live-inline-action-label">Upravit rezervaci <I name="chevron" size={14} /></span>
            </button>
          ))}
      </div>
    </article>
  );
}
function Login({
  onToken,
  problem,
}: {
  onToken: (v: string) => void;
  problem: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) {
      setError("Chybí nastavení Google Client ID.");
      return;
    }
    let active = true;
    const init = () => {
      if (!active) return;
      try {
        if (!window.google?.accounts?.id) {
          setError("Google přihlášení se nenačetlo.");
          return;
        }
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (x: any) => onToken(x.credential),
        });
        if (ref.current) {
          ref.current.innerHTML = "";
          window.google.accounts.id.renderButton(ref.current, {
            type: "standard",
            theme: "outline",
            size: "large",
            shape: "pill",
            width: 280,
            locale: "cs",
          });
        }
        setError("");
      } catch (e: any) {
        setError(e.message);
      }
    };
    if (window.google?.accounts?.id) init();
    else {
      const s = document.createElement("script");
      s.async = true;
      s.src = "https://accounts.google.com/gsi/client";
      s.onload = init;
      s.onerror = () => setError("Nelze načíst Google přihlášení.");
      document.body.appendChild(s);
    }
    return () => {
      active = false;
    };
  }, [onToken]);
  return (
    <div className="live-login">
      <div className="live-login-card panel">
        <span className="brand-mark">
          <I name="gift" />
        </span>
        <h1>Dárkovník</h1>
        <p>Přání, dárky a překvapení na jednom místě.</p>
        <div className="v77-google-button-frame">
          <div ref={ref} className="live-google" aria-label="Přihlásit se pomocí Google" />
        </div>
        {(error || problem) && (
          <p className="live-error" role="alert">
            {error || problem}
          </p>
        )}
      </div>
    </div>
  );
}
declare global {
  interface Window {
    google?: any;
  }
}
export default function LiveApp() {
  const [token, setToken] = useState(() => session());
  const [data, setData] = useState<any>(() => readCached(session()));
  const [firstLoad, setFirstLoad] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState("Ukládám změny…");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [screen, setScreen] = useState<Screen>("overview");
  const [modal, setModal] = useState<ModalName>(null);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [theme, setTheme] = useState<"light" | "dark" | "system">(() => {
    try {
      return (localStorage.getItem("darkovnik_theme") || "system") as any;
    } catch {
      return "system";
    }
  });
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  const [groupId, setGroupId] = useState("");
  const [personId, setPersonId] = useState("");
  const [draft, setDraft] = useState<any>(emptyGift());
  const [current, setCurrent] = useState<any>(null);
  const [quantity, setQuantity] = useState(1);
  const [reserveGroup, setReserveGroup] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("member");
  const [groupDraft, setGroupDraft] = useState<any>({});
  const [shareIds, setShareIds] = useState<string[]>([]);
  const [eventDraft, setEventDraft] = useState<any>({
    name: "",
    date: "",
    repeatYearly: true,
    groupId: "",
    userId: "",
  });
  const [showReceived, setShowReceived] = useState(false);
  // Souhrnné rezervace jsou citlivé: režim je dočasný a každý stav se načítá zvlášť.
  const [revealMode, setRevealMode] = useState(false);
  const [revealedStatuses, setRevealedStatuses] = useState<Record<string, {reserved:number; purchased:number}>>({});
  const [revealLoadingId, setRevealLoadingId] = useState<string | null>(null);
  const revealRequestRef = useRef(0);
  const [messageTarget, setMessageTarget] = useState<any>(null);
  const [unread, setUnread] = useState(0);
  const [messagesKey, setMessagesKey] = useState(0);
  const [month, setMonth] = useState(() => new Date().getMonth());
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [calendarView, setCalendarView] = useState<"month" | "agenda">("month");
  const [giftSearch, setGiftSearch] = useState("");
  const [giftFilter, setGiftFilter] = useState<GiftFilter>("all");
  const [giftSort, setGiftSort] = useState<GiftSort>("newest");
  const [wishFilter, setWishFilter] = useState<"all" | "active" | "done">(
    "active",
  );
  const [ownQuery,setOwnQuery] = useState("");
  const [ownPriority,setOwnPriority] = useState("all");
  const [ownSort,setOwnSort] = useState("newest");
  const [savingImage, setSavingImage] = useState(false);
  const [nicknameMember, setNicknameMember] = useState<any>(null);
  const [nicknameDraft, setNicknameDraft] = useState("");
  const [groupDangerStep, setGroupDangerStep] = useState(1);
  const [groupDangerConfirm, setGroupDangerConfirm] = useState("");
  const [groupSuccessorId, setGroupSuccessorId] = useState("");
  const [memberToRemove, setMemberToRemove] = useState<any>(null);

  const [feedbackKind,setFeedbackKind] = useState("idea");
  const [feedbackBody,setFeedbackBody] = useState("");
  const [mailDraft,setMailDraft] = useState<Record<string,boolean>|null>(null);
  const [newSeenLocally,setNewSeenLocally] = useState<string[]>([]);

  const lastSync = useRef(0),
    syncingRef = useRef(false);
  useEffect(() => {
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    const change = () =>
      document.documentElement.classList.toggle(
        "dark",
        theme === "dark" || (theme === "system" && system.matches),
      );
    change();
    system.addEventListener("change", change);
    try {
      localStorage.setItem("darkovnik_theme", theme);
    } catch {}
    return () => system.removeEventListener("change", change);
  }, [theme]);
  useEffect(() => {
    const x = () => setOffline(!navigator.onLine);
    addEventListener("online", x);
    addEventListener("offline", x);
    return () => {
      removeEventListener("online", x);
      removeEventListener("offline", x);
    };
  }, []);
  const refresh = useCallback(
    async (t = token, quiet = false) => {
      if (!t || syncingRef.current) return;
      if (!quiet) setSyncing(true);
      syncingRef.current = true;
      try {
        const result = await call("dashboard", t);
        setData(result);
        // Po úspěšné synchronizaci znovu respektujeme serverový stav nových přání.
        setNewSeenLocally([]);
        writeCached(t, result);
        lastSync.current = Date.now();
        setError("");
        return result;
      } catch (e: any) {
        if (!readCached(t)) setError(e.message || "Nepodařilo se načíst data.");
        if (/relace|neplatn|vypršel|přihlaste/i.test(e.message || "")) {
          clearCached(t);
          setSession("");
          setToken("");
          setData(null);
        }
        return null;
      } finally {
        setFirstLoad(false);
        setSyncing(false);
        syncingRef.current = false;
      }
    },
    [token],
  );
  useEffect(() => {
    initBridge();
    if (!token) {
      setFirstLoad(false);
      return;
    }
    refresh(token, true);
  }, []);
  useEffect(() => {
    if (!token) return;
    const fn = () => {
      if (
        navigator.onLine &&
        document.visibilityState === "visible" &&
        Date.now() - lastSync.current > 45000
      )
        refresh(token, true);
    };
    document.addEventListener("visibilitychange", fn);
    window.addEventListener("online", fn);
    return () => {
      document.removeEventListener("visibilitychange", fn);
      window.removeEventListener("online", fn);
    };
  }, [token, refresh]);
  const loadUnread = useCallback(() => {
    if (!token || !navigator.onLine) return;
    call("messageUnreadCount", token)
      .then((x: any) => setUnread(Number(x.count) || 0))
      .catch(() => {});
  }, [token]);
  useEffect(() => {
    loadUnread();
    const timer = setInterval(loadUnread, 90000);
    return () => clearInterval(timer);
  }, [loadUnread, messagesKey]);
  const signIn = useCallback(async (id: string) => {
    setBusy(true);
    setError("");
    try {
      const r: any = await call("signInWithGoogle", id);
      setSession(r.sessionToken);
      setToken(r.sessionToken);
      const result = await call("dashboard", r.sessionToken);
      setData(result);
      writeCached(r.sessionToken, result);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
      setFirstLoad(false);
    }
  }, []);
  const mutate = async (fn: () => Promise<any>, after?: () => void, actionLabel = "Ukládám změny…") => {
    if (offline) {
      setError("Bez připojení nelze ukládat změny.");
      return;
    }
    setPendingAction(actionLabel);
    setBusy(true);
    setError("");
    try {
      const result = await fn();
      // Po změně dat nezobrazujeme dříve načtené tajné souhrny.
      setRevealedStatuses({});
      await refresh(token, true);
      after?.();
      setNotice(result?.emailSent === false
        ? "Pozvánka byla vytvořena, ale e-mail se nepodařilo odeslat. Zkus ji poslat znovu."
        : result?.emailSent === true
          ? "Pozvánka byla vytvořena a e-mail odeslán."
          : "Změny byly uloženy.");
      setTimeout(() => setNotice(""), 4000);
    } catch (e: any) {
      setError(e.message || "Uložení selhalo.");
    } finally {
      setBusy(false);
    }
  };
  const logout = () => {
    const t = token;
    clearCached(t);
    setSession("");
    setToken("");
    setData(null);
    setScreen("overview");
    closeRevealMode();
    call("logoutSession", t).catch(() => {});
  };
  const groups: any[] = data?.groups || [],
    own: any[] = data?.myGifts || [],
    visible: any[] = data?.visibleGifts || [],
    reservations: any[] = data?.myReservations || [],
    events: any[] = data?.events || [],
    alerts: any[] = data?.alerts || [];
  const selectedGroup = groups.find((g) => g.id === groupId),
    person = selectedGroup?.members?.find((m: any) => m.id === personId);

  const openGroup = (id:string) => {
    setGroupId(id);setPersonId("");resetGiftTools();
    // Snapshot nových přání zůstává v aktuálně otevřeném pohledu viditelný.
    if (!newSeenLocally.includes(id)) {
      setNewSeenLocally(v=>[...v,id]);
      if(navigator.onLine)call("markGroupSeen",token,id).catch(()=>setNewSeenLocally(v=>v.filter(x=>x!==id)));
    }
  };
  const resetGiftTools = () => {
    setGiftSearch("");
    setGiftFilter("all");
    setGiftSort("newest");
  };

  const selectPerson = (id: string) => {
    setPersonId(id);
    resetGiftTools();
  };

  const findGifts = (items: any[]) => {
    const query = giftSearch.trim().toLocaleLowerCase("cs-CZ");
    const priorityOrder: Record<string, number> = {
      high: 3,
      medium: 2,
      low: 1,
      none: 0,
    };
    const priceValue = (gift: any) => {
      const raw = String(gift.price ?? "")
        .replace(/\s/g, "")
        .replace(",", ".");
      return raw && Number.isFinite(Number(raw)) ? Number(raw) : null;
    };
    const dateValue = (gift: any) => {
      const value = Date.parse(
        gift.createdAt || gift.created || gift.dateCreated || "",
      );
      return Number.isFinite(value) ? value : 0;
    };
    return items
      .filter(
        (gift) =>
          !query ||
          [gift.name, gift.notes, gift.ownerName].some((value) =>
            String(value || "")
              .toLocaleLowerCase("cs-CZ")
              .includes(query),
          ),
      )
      .filter((gift) => {
        if (giftFilter === "available") return Number(gift.available) > 0;
        if (giftFilter === "full") return Number(gift.available) <= 0;
        if (giftFilter === "mine")
          return Array.isArray(gift.mine) && gift.mine.length > 0;
        if (giftFilter === "priority")
          return !!gift.priority && gift.priority !== "none";
        return true;
      })
      .sort((a, b) => {
        if (giftSort === "newest" && selectedGroup) {
          const newIds = new Set(selectedGroup.newWishIds || []);
          const aNew = newIds.has(a.id) ? 1 : 0;
          const bNew = newIds.has(b.id) ? 1 : 0;
          if (aNew !== bNew) return bNew - aNew;
        }
        if (giftSort === "name")
          return String(a.name).localeCompare(String(b.name), "cs-CZ");
        if (giftSort === "priority")
          return (
            (priorityOrder[b.priority] || 0) - (priorityOrder[a.priority] || 0)
          );
        if (giftSort === "priceAsc" || giftSort === "priceDesc") {
          const av = priceValue(a),
            bv = priceValue(b);
          if (av === null) return bv === null ? 0 : 1;
          if (bv === null) return -1;
          return giftSort === "priceAsc" ? av - bv : bv - av;
        }
        const difference = dateValue(b) - dateValue(a);
        return giftSort === "newest" ? difference : -difference;
      });
  };

  useEffect(() => {
    setPersonId("");

    if (groups.length === 1) {
      setGroupId(groups[0].id);
    } else {
      setGroupId("");
    }
  }, [groups.length, groups.length === 1 ? groups[0]?.id : null]);

  const go = (s: Screen) => {
    if(s === "groups" && groups.length===1 && !personId) {
      if(!newSeenLocally.includes(groups[0].id)) {
        setNewSeenLocally(v=>[...v,groups[0].id]);
        if(navigator.onLine)call('markGroupSeen',token,groups[0].id).catch(()=>setNewSeenLocally(v=>v.filter(x=>x!==groups[0].id)));
      }
    }
    setScreen(s);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const newGift = (g?: any) => {
    setDraft(
      g
        ? { ...g, groupIds: [...(g.groupIds || [])] }
        : { ...emptyGift(), groupIds: groups.map((x) => x.id) },
    );
    setCurrent(g || null);
    setModal("gift");
  };
  const startMessage = (target: any) => {
    setMessageTarget(target);
    setMessagesKey((x) => x + 1);
    go("messages");
  };
  const openGroupSettings = (g: any) => {
    let holidaysSelected = [];
    try {
      holidaysSelected = JSON.parse(g.holidaysSelected || "[]");
    } catch {}
    setGroupDraft({
      ...g,
      birthdaysEnabled: String(g.birthdaysEnabled).toLowerCase() !== "false",
      namedaysEnabled: bool(g.namedaysEnabled),
      easterEnabled: bool(g.easterEnabled),
      holidaysSelected,
    });
    setModal("groupSettings");
  };
  const openEvent = (e?: any) => {
    setEventDraft(
      e
        ? { ...e, repeatYearly: bool(e.repeatYearly) }
        : {
            name: "",
            date: "",
            repeatYearly: true,
            groupId: groups.find((g) => g.role === "admin")?.id || "",
            userId: "",
          },
    );
    setModal("event");
  };
  const openReservation = (g: any) => {
    if(Number(g.quantity)===1 && Number(g.available)>0 && (g.groupIds||[]).length===1) {
      mutate(()=>call('reserveGift',token,g.id,g.groupIds[0],1));return;
    }
    setCurrent(g);
    setQuantity(1);
    setReserveGroup(
      (g.groupIds || []).find((id: string) =>
        groups.some((x) => x.id === id),
      ) || "",
    );
    setModal("reserve");
  };
  const closeRevealMode = () => {
    revealRequestRef.current += 1; // Ignoruje pozdě doručené odpovědi.
    setRevealMode(false);
    setRevealedStatuses({});
    setRevealLoadingId(null);
  };
  const revealGiftStatus = async (giftId: string) => {
    if (!revealMode || revealLoadingId || revealedStatuses[giftId]) return;
    if (offline) {
      setError("Pro kontrolu stavu přání je potřeba připojení k internetu.");
      return;
    }
    const requestId = ++revealRequestRef.current;
    setRevealLoadingId(giftId);
    try {
      // Backend autorizuje vlastníka a nevrací údaje o kupujících.
      const result = await call("ownGiftStatuses", token, giftId);
      if (requestId !== revealRequestRef.current) return;
      setRevealedStatuses((old) => ({
        ...old,
        [giftId]: {
          reserved: Number(result.reserved) || 0,
          purchased: Number(result.purchased) || 0,
        },
      }));
    } catch (e: any) {
      if (requestId === revealRequestRef.current) {
        setError(e.message || "Stav přání se nepodařilo načíst.");
      }
    } finally {
      if (requestId === revealRequestRef.current) setRevealLoadingId(null);
    }
  };
  useEffect(() => {
    if (screen !== "wishes") closeRevealMode();
  }, [screen]);
  const listEvents = useMemo(
    () =>
      events
        .map((e: any) => ({ ...e, shownDate: dateForYear(e, year) }))
        .filter((e: any) =>
          e.shownDate.startsWith(
            `${year}-${String(month + 1).padStart(2, "0")}`,
          ),
        )
        .sort((a: any, b: any) => a.shownDate.localeCompare(b.shownDate)),
    [events, year, month],
  );
  const showEvent = (e: any) => {
    const d = new Date(e.shownDate + "T12:00:00");
    return (
      <article className="event-row" key={e.id}>
        <div className="date-block">
          <strong>{d.getDate()}</strong>
          <span>
            {d
              .toLocaleDateString("cs-CZ", { month: "short" })
              .replace(".", "")
              .toUpperCase()}
          </span>
        </div>
        <Avatar name={e.name} />
        <div className="event-copy">
          <strong>{e.name}</strong>
          <span className="event-groups" title="Skupiny, ve kterých se událost zobrazuje">
            {Array.from(new Set(
              (Array.isArray(e.groupIds) && e.groupIds.length ? e.groupIds : [e.groupId])
                .map((id: string) => groups.find((g) => g.id === id)?.name)
                .filter(Boolean)
            )).join(" · ") || "Skupina"}
          </span>
        </div>
        <span className={"status-pill event-kind-" + eventType(e)}>
          {eventText(e)}
        </span>
        {!e.automatic &&
          groups.find((g) => g.id === e.groupId)?.role === "admin" && (
            <button
              className="live-icon"
              onClick={() => openEvent(e)}
              aria-label="Upravit událost"
            >
              <I name="more" />
            </button>
          )}
      </article>
    );
  };
  if ((firstLoad && token && !data) || (busy && !data))
    return (
      <div className="live-loading" role="status" aria-live="polite">
        <span className="brand-mark">
          <I name="gift" />
        </span>
        <span className="live-spinner v77-auth-spinner" aria-hidden="true" />
        <h2>
          {busy ? "Přihlašuji a načítám data…" : "Načítám tvůj Dárkovník…"}
        </h2>
        <p>Chvíli ověřujeme účet a připravujeme tvá přání.</p>
      </div>
    );
  if (!data)
    return (
      <Login
        onToken={signIn}
        problem={error || (!GAS_URL ? "Chybí VITE_GAS_URL." : "")}
      />
    );
  return (
    <div className="app-shell">
      {busy && data && (
        <div className="v7-save-overlay" role="status" aria-live="polite" aria-busy="true">
          <div className="v7-save-dialog panel">
            <span className="live-spinner" aria-hidden="true" />
            <strong>{pendingAction}</strong>
            <span>Prosím neobnovuj stránku, změnu právě ukládáme.</span>
          </div>
        </div>
      )}
      <a href="#main-content" className="skip-link">
        Přeskočit na obsah
      </a>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <I name="gift" size={21} />
          </span>
          <strong>Dárkovník</strong>
          <button
            className="sidebar-notifications live-icon"
            onClick={() => setModal("alerts")}
            aria-label="Oznámení"
          >
            <I name="bell" />
            {alerts.some((a) => !a.readAt) && <i>!</i>}
          </button>
        </div>
        <nav aria-label="Hlavní navigace">
          {NAV.map(([id, label, icon]) => (
            <button
              key={id}
              onClick={() => go(id)}
              className={screen === id ? "active" : ""}
            >
              <I name={icon} />
              <span>{label}</span>
              {id === "messages" && unread > 0 && <b>{unread}</b>}
              {id === "groups" && groups.reduce((n,g)=>n+(newSeenLocally.includes(g.id)?0:Number(g.unreadWishCount)||0),0)>0 && <b>{groups.reduce((n,g)=>n+(newSeenLocally.includes(g.id)?0:Number(g.unreadWishCount)||0),0)}</b>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button
            className="theme-toggle"
            onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
          >
            <I name="moon" />
            <span>{theme === "dark" ? "Světlý režim" : "Tmavý režim"}</span>
          </button>
          <button className="profile-chip" onClick={() => go("profile")}>
            <Avatar name={data.profile.name} avatar={data.profile.avatar} />
            <span>
              <strong>{data.profile.name}</strong>
              <small>{data.profile.email}</small>
            </span>
            <I name="more" />
          </button>
        </div>
      </aside>
      <div className="content-shell">
        <header className="mobile-header">
          <div className="brand">
            <span className="brand-mark">
              <I name="gift" />
            </span>
            <strong>Dárkovník</strong>
          </div>
          <div className="mobile-header-actions">
            <button onClick={() => setModal("alerts")} aria-label="Oznámení">
              <I name="bell" />
            </button>
            <button
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
              aria-label="Přepnout motiv"
            >
              <I name="moon" />
            </button>
            <button onClick={() => go("profile")} aria-label="Profil">
              <I name="user" />
            </button>
          </div>
        </header>
        {offline && (
          <div className="offline-banner">
            <I name="link" /> Jste offline. Zobrazujeme naposledy uložená data,
            změny nejsou dostupné.
          </div>
        )}
        {syncing && <p className="live-sync">Aktualizuji údaje…</p>}
        <main id="main-content">
          <div className="page">
            {data?.profile &&
              groups.length === 0 &&
              own.length === 0 &&
              !welcomeDismissed &&
              !localStorage.getItem("darkovnik_welcome_" + data.profile.id) && (
                <section
                  className="panel live-welcome"
                  aria-label="První spuštění"
                >
                  <span className="eyebrow">VÍTEJ V DÁRKOVNÍKU</span>
                  <h2>Začni svým prvním přáním</h2>
                  <p>
                    Vytvoř seznam přání, sdílej ho s blízkými a rezervace
                    ostatních necháme jako překvapení.
                  </p>
                  <div>
                    <Btn
                      onClick={() => {
                        setWelcomeDismissed(true);
                        localStorage.setItem(
                          "darkovnik_welcome_" + data.profile.id,
                          "1",
                        );
                        newGift();
                      }}
                    >
                      Přidat přání
                    </Btn>
                    <Btn
                      variant="secondary"
                      onClick={() => {
                        setWelcomeDismissed(true);
                        localStorage.setItem(
                          "darkovnik_welcome_" + data.profile.id,
                          "1",
                        );
                        setGroupDraft({ name: "" });
                        setModal("createGroup");
                      }}
                    >
                      Založit skupinu
                    </Btn>
                    <Btn
                      variant="ghost"
                      onClick={() => {
                        setWelcomeDismissed(true);
                        localStorage.setItem(
                          "darkovnik_welcome_" + data.profile.id,
                          "1",
                        );
                      }}
                    >
                      Přeskočit
                    </Btn>
                  </div>
                </section>
              )}
            {error && (
              <div className="live-error" role="alert">
                {error} <button onClick={() => setError("")}>Zavřít</button>
              </div>
            )}
            {notice && (
              <div className="live-notice" role="status">
                {notice}
              </div>
            )}
            {screen === "overview" && (
              <>
                <Header
                  eyebrow={new Date().toLocaleDateString("cs-CZ", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}
                  title={
                    vocative(data.profile.name)
                      ? "Ahoj, " + vocative(data.profile.name) + "!"
                      : "Ahoj!"
                  }
                  description="Co se blíží a co je potřeba zařídit?"
                >
                  <Btn icon="plus" onClick={() => newGift()}>
                    Přidat přání
                  </Btn>
                </Header>
                <div className="overview-grid">
                  <div className="main-column">
                    <SectionTitle
                      title="Blížící se události"
                      action="Celý kalendář"
                      onAction={() => go("calendar")}
                    />
                    <div className="event-list panel">
                      {events.length ? (
                        events
                          .map((e: any) => {
                            const y = new Date().getFullYear();
                            const d = { ...e, shownDate: dateForYear(e, y) };
                            const when = new Date(d.shownDate + "T12:00:00");
                            if (
                              bool(e.repeatYearly) &&
                              when < new Date(new Date().toDateString())
                            )
                              d.shownDate = dateForYear(e, y + 1);
                            return d;
                          })
                          .filter(
                            (e: any) =>
                              e.shownDate >=
                              new Date().toISOString().slice(0, 10),
                          )
                          .sort((a: any, b: any) =>
                            a.shownDate.localeCompare(b.shownDate),
                          )
                          .slice(0, 5)
                          .map(showEvent)
                      ) : (
                        <p className="live-pad">
                          Zatím žádné blížící se události.
                        </p>
                      )}
                    </div>
                    <SectionTitle title="Moje rezervace" />
                    {reservations.length ? (
                      <div className="reservation-grid">
                        {reservations.slice(0, 4).map((r: any) => (
                          <button
                            key={r.id}
                            className="reservation-card panel live-reservation"
                            onClick={() => {
                              setCurrent(r);
                              setQuantity(Number(r.quantity));
                              setModal("reservation");
                            }}
                          >
                            <div className="product-thumb live-small-image">
                              {r.image ? (
                                <img src={r.image} alt="" />
                              ) : (
                                <I name="gift" />
                              )}
                            </div>
                            <div>
                              <span className="micro-label">
                                PRO {r.personName}
                              </span>
                              <h3>{r.giftName}</h3>
                              <p>{r.quantity} ks</p>
                            </div>
                            <span className="reserved">
                              {r.status === "purchased"
                                ? "Nakoupeno"
                                : "Rezervováno"}
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <Empty
                        title="Žádné rezervace"
                        description="Dárky pro ostatní najdeš ve skupinách."
                      />
                    )}
                  </div>
                  <aside className="side-column">
                    <SectionTitle title="Rychlé akce" />
                    <div className="quick-actions panel">
                      {[
                        [
                          "heart",
                          "Nové přání",
                          "Přidat na seznam",
                          () => newGift(),
                        ],
                        [
                          "users",
                          "Nová skupina",
                          "Pro rodinu nebo přátele",
                          () => {
                            setGroupDraft({ name: "", description: "" });
                            setModal("createGroup");
                          },
                        ],
                        [
                          "calendar",
                          "Přidat událost",
                          "Výročí a oslavy",
                          () => openEvent(),
                        ],
                      ].map(([icon, title, desc, fn]: any) => (
                        <button key={title} onClick={fn}>
                          <span>
                            <I name={icon} />
                          </span>
                          <div>
                            <strong>{title}</strong>
                            <small>{desc}</small>
                          </div>
                          <I name="chevron" size={16} />
                        </button>
                      ))}
                    </div>
                    <SectionTitle
                      title="Nové zprávy"
                      action="Otevřít zprávy"
                      onAction={() => go("messages")}
                    />
                    <button
                      className="message-preview panel live-message-preview"
                      onClick={() => go("messages")}
                    >
                      <div className="anonymous-mark">
                        <I name="message" />
                      </div>
                      <div>
                        <strong>
                          {unread
                            ? `${unread} nepřečtených zpráv`
                            : "Anonymní zprávy"}
                        </strong>
                        <p>
                          {unread
                            ? "Někdo ti napsal."
                            : "Zeptej se ostatních, aniž bys prozradil/a překvapení."}
                        </p>
                      </div>
                    </button>
                  </aside>
                </div>
              </>
            )}
            {screen === "wishes" && (
              <>
                <Header
                  eyebrow="SEZNAM PŘÁNÍ"
                  title="Moje přání"
                  description="Věci, které by ti udělaly radost."
                >
                  <Btn icon="plus" onClick={() => newGift()}>
                    Přidat přání
                  </Btn>
                </Header>
                <div className="toolbar">
                  <div className="tabs">
                    {(
                      [
                        ["active", "Aktuální"],
                        ["done", "Obdržená"],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        className={wishFilter === id ? "active" : ""}
                        onClick={() => { closeRevealMode(); setWishFilter(id); }}
                      >
                        {label}{" "}
                        <span>
                          {own.filter((g) => id === "done"
                            ? Number(g.receivedQuantity) > 0
                            : Number(g.quantity) > Number(g.receivedQuantity || 0)
                          ).length}
                        </span>
                      </button>
                    ))}
                  </div>
                  {wishFilter !== "done" && (
                    <Btn
                      variant="ghost"
                      onClick={() => revealMode ? closeRevealMode() : setModal("revealConfirm")}
                    >
                      <I name={revealMode ? "close" : "eye"} size={16}/>
                      {revealMode ? "Ukončit kontrolu" : "Zkontrolovat stav přání"}
                    </Btn>
                  )}
                </div>
                <div className="v7-own-tools">
                  <div><input aria-label="Hledat moje přání" type="search" value={ownQuery} placeholder="Hledat vlastní přání…" onChange={e=>setOwnQuery(e.target.value)}/></div>
                  <div><select aria-label="Filtrovat podle priority" value={ownPriority} onChange={e=>setOwnPriority(e.target.value)}><option value="all">Všechny priority</option><option value="high">Vysoká</option><option value="medium">Střední</option><option value="low">Nízká</option><option value="none">Bez priority</option></select></div>
                  <div><select aria-label="Řadit přání" value={ownSort} onChange={e=>setOwnSort(e.target.value)}><option value="newest">Nejnovější</option><option value="oldest">Nejstarší</option><option value="name">Název A–Z</option><option value="priceAsc">Nejlevnější</option><option value="priceDesc">Nejdražší</option></select></div>
                </div>
                <h2 className="v7-section-heading">{wishFilter==='done'?'Obdržená přání':'Aktuální přání'}</h2>
                {revealMode && (
                  <div className="reveal-info" role="status">
                    <I name="eye" size={19}/>
                    <span><strong>Režim kontroly je zapnutý.</strong> Vyber aktuální přání. Zobrazí se jeho rezervace a nákupy, ostatní zůstanou skryté.</span>
                    <button type="button" onClick={closeRevealMode}>Ukončit</button>
                  </div>
                )}
                <div className="product-grid">
                  {own
                    .filter(g => wishFilter === 'done'
                      ? Number(g.receivedQuantity || 0) > 0
                      : Number(g.quantity) > Number(g.receivedQuantity || 0))
                    .filter(g=> !ownQuery.trim() || [g.name,g.notes].some(v=>String(v||'').toLocaleLowerCase('cs-CZ').includes(ownQuery.trim().toLocaleLowerCase('cs-CZ'))))
                    .filter(g=>ownPriority==='all'||String(g.priority||'none')===ownPriority)
                    .sort((a,b)=>{
                      if(ownSort==='name')return String(a.name).localeCompare(String(b.name),'cs-CZ');
                      if(ownSort==='priceAsc'||ownSort==='priceDesc'){
                        const av=a.price===''?null:Number(String(a.price).replace(',','.'));
                        const bv=b.price===''?null:Number(String(b.price).replace(',','.'));
                        if(av===null)return bv===null?0:1;
                        if(bv===null)return -1;
                        return ownSort==='priceAsc'?av-bv:bv-av;
                      }
                      const diff=Date.parse(b.createdAt||'')-Date.parse(a.createdAt||'');
                      return ownSort==='newest'?(diff||0):-(diff||0);
                    })
                    .map((g) => (
                      <div
                        key={g.id}
                        className={"reveal-card-wrap" + (revealMode ? " reveal-active" : "") + (revealedStatuses[g.id] ? " reveal-open" : "") + (wishFilter === 'done' ? " v7-received-card" : "")}
                        onClick={(event) => {
                          if (!revealMode || revealedStatuses[g.id]) return;
                          // Úpravy, odkazy a tlačítka v produktu fungují normálně.
                          const target = event.target as HTMLElement;
                          if (target.closest("button, a, input, select, textarea")) return;
                          revealGiftStatus(g.id);
                        }}
                      >
                        <Product
                          g={{...g,
                            displayQuantity: wishFilter === 'done'
                              ? Number(g.receivedQuantity || 0)
                              : Math.max(0, Number(g.quantity) - Number(g.receivedQuantity || 0)),
                            displayKind: wishFilter === 'done' ? 'received' : 'active'
                          }}
                          owner
                          groups={groups}
                          onEdit={() => newGift(g)}
                          onReceive={() => {
                            if(Number(g.quantity)===1) {
                              mutate(()=>call('markReceived',token,g.id,Number(g.receivedQuantity)>=1?0:1),undefined,'Ukládám obdržený dárek…');
                            } else {
                              setCurrent(g);
                              setQuantity(Number(g.receivedQuantity)||0);
                              setModal('received');
                            }
                          }}
                          onReserve={() => {}}
                          onMessage={() => {}}
                          onManage={() => {}}
                        />
                        {revealMode && !revealedStatuses[g.id] && (
                          <button
                            type="button"
                            className="reveal-card-action"
                            disabled={revealLoadingId !== null || offline}
                            onClick={() => revealGiftStatus(g.id)}
                          >
                            <I name="eye" size={16}/>
                            {revealLoadingId === g.id ? "Načítám stav…" : "Zobrazit stav tohoto přání"}
                          </button>
                        )}
                        {revealMode && revealedStatuses[g.id] && (
                          <div className="reveal-status-detail" aria-live="polite">
                            <strong>Stav přání</strong>
                            <div className="reveal-status-counts">
                              <span><b>{revealedStatuses[g.id].reserved}</b> Rezervováno</span>
                              <span><b>{revealedStatuses[g.id].purchased}</b> Nakoupeno</span>
                              <span><b>{Math.max(0, Number(g.quantity) - Number(g.receivedQuantity || 0) - revealedStatuses[g.id].reserved - revealedStatuses[g.id].purchased)}</b> Volné</span>
                            </div>
                            <small>Jména kupujících zůstávají skrytá.</small>
                          </div>
                        )}
                      </div>
                    ))}
                  {wishFilter !== 'done' && <button className="add-card" onClick={() => newGift()}>
                    <span>
                      <I name="plus" />
                    </span>
                    <strong>Přidat další přání</strong>
                    <small>Vlož odkaz nebo přidej ručně</small>
                  </button>}
                </div>
              </>
            )}
            {screen === "groups" && (
              <>
                <Header
                  eyebrow="SPOLEČNÉ SEZNAMY"
                  title={
                    person
                      ? `Přání: ${person.nickname || person.name}`
                      : selectedGroup?.name || "Moje skupiny"
                  }
                  description={
                    person
                      ? `Skupina: ${selectedGroup?.name}`
                      : selectedGroup
                        ? `${selectedGroup.members.length} členů · ${selectedGroup.role === "admin" ? "Spravuješ skupinu" : "Jsi členem skupiny"}`
                        : "Přání rodiny a přátel."
                  }
                >
                  {!person && groups.length > 1 && selectedGroup && (
                    <Btn
                      variant="secondary"
                      onClick={() => {
                        setGroupId("");
                        setPersonId("");
                      }}
                    >
                      Všechny skupiny
                    </Btn>
                  )}

                  {!person && (
                    <Btn
                      icon="plus"
                      onClick={() => {
                        setGroupDraft({ name: "", description: "" });
                        setModal("createGroup");
                      }}
                    >
                      Nová skupina
                    </Btn>
                  )}
                  {person && person.id !== data.profile.id && (
                    <Btn
                      icon="message"
                      onClick={() =>
                        startMessage({
                          userId: person.id,
                          groupId,
                          name: person.name,
                        })
                      }
                    >
                      Zeptat se anonymně
                    </Btn>
                  )}
                </Header>
                {!selectedGroup ? (
                  <div className="live-group-grid">
                    {groups.map((g) => (
                      <button
                        key={g.id}
                        className="panel live-group-card"
                        onClick={() => {
                          openGroup(g.id);
                        }}
                      >
                        <div className="group-symbol">
                          <I name="users" size={27} />
                        </div>
                        <h2>{g.name} {Number(g.unreadWishCount)>0 && !newSeenLocally.includes(g.id) && <span className="v7-unread-count">+{g.unreadWishCount}</span>}</h2>
                        <p>{g.description || "Společný seznam přání"}</p>
                        <span>
                          {g.members.length} členů ·{" "}
                          {g.role === "admin" ? "Správce" : "Člen"}
                        </span>
                      </button>
                    ))}
                    {groups.length === 0 && (
                      <Empty
                        title="Zatím žádná skupina"
                        description="Založ skupinu a pozvi svoje blízké."
                      />
                    )}
                  </div>
                ) : (
                  <>
                    {!person && (
                      <>
                        <div className="live-group-actions">
                          <Btn
                            variant="secondary"
                            onClick={() => {
                              setShareIds(
                                own
                                  .filter((g) => g.groupIds?.includes(groupId))
                                  .map((g) => g.id),
                              );
                              setModal("shares");
                            }}
                          >
                            Moje přání ve skupině
                          </Btn>
                          {selectedGroup.role === "admin" && (
                            <>
                              <Btn
                                variant="secondary"
                                onClick={() => openGroupSettings(selectedGroup)}
                              >
                                Nastavení
                              </Btn>
                              <Btn
                                icon="plus"
                                onClick={() => {
                                  setInviteEmail("");
                                  setInviteRole("member");
                                  setModal("invite");
                                }}
                              >
                                Pozvat člena
                              </Btn>
                            </>
                          )}
                          <Btn
                            variant="secondary"
                            onClick={() => {
                              setGroupDangerStep(1); setGroupSuccessorId("");
                              setGroupDangerConfirm(""); setModal("leaveGroup");
                            }}
                          >
                            Opustit skupinu
                          </Btn>
                          {selectedGroup.role === "admin" && (
                            <button
                              type="button"
                              className="v8-danger-button"
                              onClick={() => {
                                setGroupDangerStep(1); setGroupDangerConfirm("");
                                setModal("dissolveGroup");
                              }}
                            >
                              Rozpustit skupinu
                            </button>
                          )}
                        </div>
                        <SectionTitle title={"Členové skupiny" + (selectedGroup.role === "admin" && (selectedGroup.pendingInvites || []).length ? " · " + selectedGroup.pendingInvites.length + " čeká na přijetí" : "")} />
                        <div className="live-member-grid">
                          {selectedGroup.members.map((m: any) => (
                            <div key={m.id} className="panel live-member member-card-v75">
                              <button
                                type="button"
                                className="member-card-main"
                                onClick={() => selectPerson(m.id)}
                                aria-label={`Zobrazit přání: ${m.nickname || m.name}`}
                              >
                                <Avatar name={m.nickname || m.name} avatar={m.avatar} />
                                <span className="member-card-identity">
                                  <strong>{m.nickname || m.name}{m.id === data.profile.id ? " (ty)" : ""}</strong>
                                  {m.nickname && <small className="member-card-realname">{m.name}</small>}
                                  <small className="member-card-role">{m.role === "admin" ? "Administrátor" : "Člen"}</small>
                                </span>
                                <span className="member-card-view">
                                  Zobrazit přání <I name="chevron" size={15} />
                                </span>
                              </button>
                              {(m.id === data.profile.id || selectedGroup.role === "admin" ||
                                (selectedGroup.ownerId === data.profile.id && m.id !== data.profile.id)) && (
                                <div className="member-card-controls">
                                  {(m.id === data.profile.id || selectedGroup.role === "admin") && (
                                    <button
                                      type="button"
                                      className="member-card-nickname"
                                      onClick={() => {
                                        setNicknameMember(m);
                                        setNicknameDraft(m.nickname || "");
                                        setModal("nickname");
                                      }}
                                    >
                                      <I name="user" size={15} />
                                      {m.nickname ? "Změnit přezdívku" : "Nastavit přezdívku"}
                                    </button>
                                  )}
                                  {selectedGroup.role === "admin" && m.id !== data.profile.id && m.id !== selectedGroup.ownerId && (
                                    <button
                                      type="button"
                                      className="v8-member-remove"
                                      onClick={() => {setMemberToRemove(m);setGroupDangerStep(1);setModal("removeGroupMember");}}
                                    >
                                      Odebrat ze skupiny
                                    </button>
                                  )}
                                  {selectedGroup.ownerId === data.profile.id && m.id !== data.profile.id && (
                                    <label className="member-card-role-control">
                                      <span>Role ve skupině</span>
                                      <select
                                        aria-label={`Role člena ${m.nickname || m.name}`}
                                        value={m.role}
                                        onChange={(e) =>
                                          mutate(() =>
                                            call("setRole", token, groupId, m.id, e.target.value),
                                          )
                                        }
                                      >
                                        <option value="member">Člen</option>
                                        <option value="admin">Administrátor</option>
                                      </select>
                                    </label>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                          {selectedGroup.role === "admin" &&
                            (selectedGroup.pendingInvites || []).map((invite: any) => (
                              <article key={"invite-" + invite.id} className="panel v81-pending-member">
                                <div className="v81-pending-member-info">
                                  <span className="v81-pending-avatar" aria-hidden="true"><I name="mail" size={19} /></span>
                                  <div className="v81-pending-identity">
                                    <strong>{invite.email}</strong>
                                    <span className="v81-pending-status">Pozvánka čeká na přijetí</span>
                                    <small>Po přihlášení se objeví mezi členy.</small>
                                  </div>
                                </div>
                                <div className="v81-pending-actions">
                                  <Btn variant="secondary" disabled={busy || offline}
                                    onClick={() => mutate(() => call("resendInvite", token, invite.id))}>
                                    Znovu poslat
                                  </Btn>
                                  <Btn variant="ghost" disabled={busy || offline}
                                    onClick={() => {
                                      if (window.confirm("Zrušit pozvánku pro " + invite.email + "?"))
                                        mutate(() => call("cancelInvite", token, invite.id));
                                    }}>
                                    Zrušit pozvánku
                                  </Btn>
                                </div>
                              </article>
                            ))}
                        </div>
                        <SectionTitle title="Přání ostatních" />
                        <GiftToolbar
                          search={giftSearch}
                          onSearch={setGiftSearch}
                          filter={giftFilter}
                          onFilter={setGiftFilter}
                          sort={giftSort}
                          onSort={setGiftSort}
                        />
                        <div className="product-grid">
                          {findGifts(
                            visible.filter((g) =>
                              g.groupIds?.includes(groupId),
                            ),
                          ).map((g) => (
                            <Product
                              key={g.id}
                              g={{...g,ownerName:selectedGroup.members.find((m:any)=>m.id===g.ownerId)?.nickname || g.ownerName, isNew:(selectedGroup.newWishIds||[]).includes(g.id)}}
                              owner={false}
                              groups={groups}
                              onEdit={() => {}}
                              onReceive={() => {}}
                              onReserve={() => openReservation(g)}
                              onMessage={() =>
                                startMessage({
                                  userId: g.ownerId,
                                  groupId,
                                  giftId: g.id,
                                  giftName: g.name,
                                  name: g.ownerName,
                                })
                              }
                              onManage={(r) => {
                                setCurrent(r);
                                setQuantity(Number(r.quantity));
                                setModal("reservation");
                              }}
                            />
                          ))}
                        </div>
                        {!findGifts(
                          visible.filter((g) => g.groupIds?.includes(groupId)),
                        ).length && (
                          <Empty
                            title="Žádná odpovídající přání"
                            description="Zkus jiné hledání nebo uprav filtry."
                          />
                        )}
                      </>
                    )}
                    {person && (
                      <>
                        <button
                          className="live-back"
                          onClick={() => selectPerson("")}
                        >
                          <I name="arrow" size={16} /> Zpět ke skupině
                        </button>
                        <GiftToolbar
                          search={giftSearch}
                          onSearch={setGiftSearch}
                          filter={giftFilter}
                          onFilter={setGiftFilter}
                          sort={giftSort}
                          onSort={setGiftSort}
                        />
                        <div className="product-grid">
                          {findGifts(
                            (person.id === data.profile.id
                              ? own
                              : visible
                            ).filter(
                              (g) =>
                                g.ownerId === person.id &&
                                g.groupIds?.includes(groupId),
                            ),
                          ).map((g) => (
                            <Product
                              key={g.id}
                              g={{...g,ownerName:person.nickname || g.ownerName, isNew:(selectedGroup.newWishIds||[]).includes(g.id)}}
                              owner={person.id === data.profile.id}
                              groups={groups}
                              onEdit={() => newGift(g)}
                              onReceive={() => {
                                if(Number(g.quantity)===1)mutate(()=>call('markReceived',token,g.id,Number(g.receivedQuantity)>=1?0:1),undefined,'Ukládám obdržený dárek…');
                                else {setCurrent(g);setQuantity(Number(g.receivedQuantity)||0);setModal('received');}
                              }}
                              onReserve={() => openReservation(g)}
                              onMessage={() =>
                                startMessage({
                                  userId: g.ownerId,
                                  groupId,
                                  giftId: g.id,
                                  giftName: g.name,
                                  name: g.ownerName,
                                })
                              }
                              onManage={(r) => {
                                setCurrent(r);
                                setQuantity(Number(r.quantity));
                                setModal("reservation");
                              }}
                            />
                          ))}
                        </div>
                        {!findGifts(
                          (person.id === data.profile.id
                            ? own
                            : visible
                          ).filter(
                            (g) =>
                              g.ownerId === person.id &&
                              g.groupIds?.includes(groupId),
                          ),
                        ).length && (
                          <Empty
                            title="Žádná odpovídající přání"
                            description="Zkus změnit hledání nebo filtry."
                          />
                        )}
                      </>
                    )}
                  </>
                )}
              </>
            )}
            {screen === "calendar" && (
              <>
                <Header
                  eyebrow="CO SE BLÍŽÍ"
                  title="Kalendář"
                  description="Narozeniny, svátky a další příležitosti."
                >
                  {groups.some((g) => g.role === "admin") && (
                    <Btn icon="plus" onClick={() => openEvent()}>
                      Přidat událost
                    </Btn>
                  )}
                </Header>
                <div className="live-calendar-controls">
                  <Btn
                    variant="ghost"
                    onClick={() => {
                      if (month === 0) {
                        setMonth(11);
                        setYear((y) => y - 1);
                      } else setMonth((m) => m - 1);
                    }}
                  >
                    ‹
                  </Btn>
                  <h2>
                    {new Date(year, month, 1).toLocaleDateString("cs-CZ", {
                      month: "long",
                      year: "numeric",
                    })}
                  </h2>
                  <Btn
                    variant="ghost"
                    onClick={() => {
                      if (month === 11) {
                        setMonth(0);
                        setYear((y) => y + 1);
                      } else setMonth((m) => m + 1);
                    }}
                  >
                    ›
                  </Btn>
                  <div className="tabs">
                    <button
                      className={calendarView === "month" ? "active" : ""}
                      onClick={() => setCalendarView("month")}
                    >
                      Měsíc
                    </button>
                    <button
                      className={calendarView === "agenda" ? "active" : ""}
                      onClick={() => setCalendarView("agenda")}
                    >
                      Seznam
                    </button>
                  </div>
                </div>
                {calendarView === "month" && (
                  <div className="live-calendar-grid panel">
                    {["Po", "Út", "St", "Čt", "Pá", "So", "Ne"].map((x) => (
                      <span key={x} className="live-calendar-label">
                        {x}
                      </span>
                    ))}
                    {Array.from(
                      { length: (new Date(year, month, 1).getDay() + 6) % 7 },
                      (_, i) => (
                        <span key={"offset" + i} />
                      ),
                    )}
                    {Array.from(
                      { length: new Date(year, month + 1, 0).getDate() },
                      (_, i) => {
                        const day = i + 1,
                          occ = listEvents.filter(
                            (x: any) =>
                              Number(x.shownDate.slice(8, 10)) === day,
                          );
                        return (
                          <div key={day} className="live-cal-day">
                            <b>{day}</b>
                            {occ.slice(0, 2).map((x: any) => (
                              <span
                                key={x.id}
                                className={
                                  "status-pill event-kind-" + eventType(x)
                                }
                                title={eventText(x) + ": " + x.name}
                              >
                                {x.name}
                              </span>
                            ))}
                            {occ.length > 2 && <small>+{occ.length - 2}</small>}
                          </div>
                        );
                      },
                    )}
                  </div>
                )}
                <div className="event-legend">
                  {(
                    [
                      "birthday",
                      "nameday",
                      "holiday",
                      "giftHoliday",
                      "custom",
                    ] as const
                  ).map((k) => (
                    <span key={k} className={"event-kind-" + k}>
                      {
                        {
                          birthday: "Narozeniny",
                          nameday: "Jmeniny",
                          holiday: "Svátek",
                          giftHoliday: "Svátek",
                          custom: "Vlastní",
                        }[k]
                      }
                    </span>
                  ))}
                </div>
                <SectionTitle title="Události v měsíci" />
                <div className="event-list panel">
                  {listEvents.length ? (
                    listEvents.map(showEvent)
                  ) : (
                    <p className="live-pad">Žádné události v tomto měsíci.</p>
                  )}
                </div>
              </>
            )}
            {screen === "messages" && (
              <LiveMessages
                key={messagesKey}
                token={token}
                initialTarget={messageTarget}
                onClearTarget={() => setMessageTarget(null)}
                offline={offline}
                onUnread={loadUnread}
              />
            )}
            {screen === "feedback" && (
              <>
                <Header
                  eyebrow="POMÁHEJ VYLEPŠOVAT DÁRKOVNÍK"
                  title="Nápad nebo problém?"
                  description="Napiš nám, co v aplikaci zlepšit nebo co nefunguje."
                />
                <section className="panel v74-feedback-page">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      mutate(
                        () => call("sendFeedback", token, feedbackKind, feedbackBody),
                        () => { setFeedbackBody(""); setFeedbackKind("idea"); },
                        "Odesílám zpětnou vazbu…",
                      );
                    }}
                  >
                    <Field title="Typ zprávy">
                      <select value={feedbackKind} onChange={(e) => setFeedbackKind(e.target.value)}>
                        <option value="idea">Nápad na vylepšení</option>
                        <option value="bug">Nahlásit problém</option>
                        <option value="other">Ostatní</option>
                      </select>
                    </Field>
                    <Field title="Tvoje zpráva">
                      <textarea
                        required minLength={5} maxLength={2000} rows={6}
                        value={feedbackBody}
                        onChange={(e) => setFeedbackBody(e.target.value)}
                        placeholder="Popiš svůj nápad nebo problém…"
                      />
                    </Field>
                    <p className="live-caption">Zpráva není anonymní. Dostane ji pouze provozovatel Dárkovníku.</p>
                    <div className="live-form-actions">
                      <Btn type="submit" disabled={busy || offline || feedbackBody.trim().length < 5}>Odeslat zprávu</Btn>
                    </div>
                  </form>
                </section>
              </>
            )}
            {screen === "profile" && (
              <>
                <Header
                  eyebrow="OSOBNÍ ÚČET"
                  title="Profil"
                  description="Spravuj osobní údaje, vzhled aplikace a přihlášení."
                />
                <div className="profile-redesign">
                  <div className="profile-left">
                    <aside className="panel profile-summary">
                    <Avatar
                      name={data.profile.name}
                      avatar={data.profile.avatar}
                      size="xl"
                    />
                    <label className="profile-avatar-upload">
                      {savingImage ? "Zpracovávám…" : "Změnit fotografii"}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={savingImage || offline}
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          setSavingImage(true);
                          try {
                            const avatar = await uploadWebP(token, f);
                            await mutate(() =>
                              call("saveProfile", token, {
                                name: data.profile.name,
                                birthday: data.profile.birthday || "",
                                avatar,
                              }),
                            );
                          } catch (err: any) {
                            setError(err.message || "Fotografii nelze uložit.");
                          } finally {
                            setSavingImage(false);
                            e.target.value = "";
                          }
                        }}
                      />
                    </label>
                    <h2>{data.profile.name}</h2>
                    <p>{data.profile.email}</p>
                    <span className="profile-member-since">
                      Člen od{" "}
                      {new Date(
                        data.profile.createdAt || Date.now(),
                      ).toLocaleDateString("cs-CZ", {
                        month: "long",
                        year: "numeric",
                      })}
                    </span>
                    <div className="profile-stats">
                      <div>
                        <strong>{own.length}</strong>
                        <small>Přání</small>
                      </div>
                      <div>
                        <strong>{groups.length}</strong>
                        <small>Skupiny</small>
                      </div>
                      <div>
                        <strong>{reservations.length}</strong>
                        <small>Rezervace</small>
                      </div>
                    </div>
                    </aside>
                    <section className="panel profile-detail">
                      <h2>
                        <I name="moon" /> Vzhled aplikace
                      </h2>
                      <p>Vyber motiv, který ti nejlépe vyhovuje.</p>
                      <div className="profile-theme-choices">
                        {(
                          [
                            ["light", "Světlý", "Jasné a čisté rozhraní"],
                            ["dark", "Tmavý", "Příjemný pro oči večer"],
                            [
                              "system",
                              "Podle systému",
                              "Přizpůsobí se zařízení",
                            ],
                          ] as const
                        ).map(([value, label, desc]) => (
                          <button
                            key={value}
                            type="button"
                            aria-pressed={theme === value}
                            className={theme === value ? "selected" : ""}
                            onClick={() => setTheme(value)}
                          >
                            <I
                              name={
                                value === "dark"
                                  ? "moon"
                                  : value === "light"
                                    ? "sun"
                                    : "settings"
                              }
                            />
                            <span>
                              <strong>{label}</strong>
                              <small>{desc}</small>
                            </span>
                            {theme === value && <I name="check" />}
                          </button>
                        ))}
                      </div>
                    </section>
                  </div>
                  <div className="profile-right">
                    <section className="panel profile-detail">
                      <h2>
                        <I name="user" /> Osobní údaje
                      </h2>
                      <p>Tyto informace se zobrazují členům tvých skupin.</p>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const f = new FormData(e.currentTarget);
                          mutate(() =>
                            call("saveProfile", token, {
                              name: f.get("name"),
                              birthday: f.get("birthday"),
                              avatar: data.profile.avatar || "",
                            }),
                          );
                        }}
                      >
                        <Field title="Jméno a příjmení">
                          <input
                            name="name"
                            defaultValue={data.profile.name}
                            required
                            maxLength={80}
                          />
                        </Field>
                        <Field title="E-mail">
                          <input value={data.profile.email} readOnly />
                        </Field>
                        <Field title="Datum narození">
                          <input
                            type="date"
                            name="birthday"
                            min={birthdayMinDate()}
                            max={localISODate(new Date())}
                            defaultValue={data.profile.birthday || ""}
                          />
                        </Field>
                        <div className="live-form-actions">
                          <Btn type="submit" disabled={busy || offline}>
                            Uložit profil
                          </Btn>
                        </div>
                      </form>
                    </section>
                    <section className="panel profile-detail">
                      <h2><I name="bell" /> E-mailová upozornění</h2>
                      <p>Vyber si, které zprávy ti mají chodit na e-mail.</p>
                      <div className="v7-email-prefs">
                        <label className="v7-email-pref"><input type="checkbox" checked readOnly disabled/><span><strong>Pozvánky do skupin</strong><small>Vždy zapnuto</small></span></label>
                        {([
                          ['messages','Anonymní zprávy'],['changes','Změny rezervovaných přání'],
                          ['reminders','Připomínky událostí'],['followup','Po proběhlé události'],
                          ['newWishes','Nová přání ve skupinách']
                        ] as const).map(([key,label])=>{
                          const prefs=mailDraft||data.emailPrefs||{};
                          return <label className="v7-email-pref" key={key}>
                            <input type="checkbox" checked={prefs[key]===true} onChange={e=>setMailDraft(v=>({...data.emailPrefs,...v,[key]:e.target.checked}))}/>
                            <span>{label}</span>
                          </label>;
                        })}
                      </div>
                      <Btn disabled={busy||offline||!mailDraft} onClick={()=>mutate(()=>call('saveEmailPreferences',token,mailDraft),()=>setMailDraft(null))}>Uložit upozornění</Btn>
                    </section>
                    <section className="panel profile-detail">
                      <h2>Účet</h2>
                      <p>
                        Odhlášením ukončíš aktuální relaci na tomto zařízení.
                      </p>
                      <button type="button" className="v7-danger-action" onClick={logout}>
                        Odhlásit se
                      </button>
                    </section>
                  </div>
                </div>
              </>
            )}
          </div>
        </main>
      </div>
      <nav className="bottom-nav" aria-label="Mobilní navigace">
        {NAV.map(([id, label, icon]) => (
          <button
            key={id}
            className={screen === id ? "active" : ""}
            onClick={() => go(id)}
          >
            <span>
              <I name={icon} size={20} />
              {id === "messages" && unread > 0 && <i />}
              {id === "groups" && groups.some(g=>Number(g.unreadWishCount)>0 && !newSeenLocally.includes(g.id)) && <i />}
            </span>
            <small>{label === "Moje přání" ? "Přání" : label}</small>
          </button>
        ))}
      </nav>
      {modal === "leaveGroup" && selectedGroup && (
        <Dialog title="Opustit skupinu" onClose={() => setModal(null)}>
          {groupDangerStep === 1 ? (
            <div className="v8-danger-dialog">
              <p>Chystáš se opustit skupinu <strong>{selectedGroup.name}</strong>.</p>
              <p>Přestaneš vidět její přání a události. Tvoje přání v osobním seznamu zůstanou, ale přestanou být v této skupině sdílená. Rezervace navázané na tvoje členství se zruší.</p>
              {selectedGroup.ownerId === data.profile.id && selectedGroup.members.length > 1 && (
                <Field title="Předej správu skupiny">
                  <select value={groupSuccessorId} onChange={e => setGroupSuccessorId(e.target.value)}>
                    <option value="">Vyber nástupce</option>
                    {selectedGroup.members.filter((m:any)=>m.id !== data.profile.id).map((m:any)=>(
                      <option key={m.id} value={m.id}>{m.nickname || m.name}</option>
                    ))}
                  </select>
                </Field>
              )}
              {selectedGroup.ownerId === data.profile.id && selectedGroup.members.length === 1 && (
                <p className="v8-danger-note">Jsi poslední člen. Skupinu můžeš zrušit pomocí „Rozpustit skupinu“.</p>
              )}
              <div className="live-form-actions">
                <Btn variant="secondary" onClick={()=>setModal(null)}>Zůstat ve skupině</Btn>
                <button type="button" className="v8-danger-button" disabled={selectedGroup.ownerId === data.profile.id && (selectedGroup.members.length === 1 || !groupSuccessorId)} onClick={()=>setGroupDangerStep(2)}>Pokračovat</button>
              </div>
            </div>
          ) : (
            <div className="v8-danger-dialog">
              <p>Opravdu chceš odejít ze skupiny <strong>{selectedGroup.name}</strong>? Akci nebude možné jednoduše vrátit.</p>
              <div className="live-form-actions">
                <Btn variant="secondary" onClick={()=>setGroupDangerStep(1)}>Zpět</Btn>
                <button className="v8-danger-button" disabled={busy||offline} onClick={()=>mutate(
                  ()=>call("leaveGroup",token,selectedGroup.id,groupSuccessorId),
                  ()=>{setModal(null);setGroupId("");setPersonId("");},"Opouštím skupinu…")}>Ano, opustit skupinu</button>
              </div>
            </div>
          )}
        </Dialog>
      )}
      {modal === "removeGroupMember" && selectedGroup && memberToRemove && (
        <Dialog title="Odebrat člena" onClose={()=>setModal(null)}>
          <div className="v8-danger-dialog">
            <p>Odebrat <strong>{memberToRemove.nickname || memberToRemove.name}</strong> ze skupiny <strong>{selectedGroup.name}</strong>?</p>
            <p>Člen ztratí přístup ke skupině. Jeho sdílení a rezervace v této skupině budou odstraněny. Jeho vlastní přání a profil se nesmažou.</p>
            <div className="live-form-actions">
              <Btn variant="secondary" onClick={()=>setModal(null)}>Zrušit</Btn>
              <button type="button" className="v8-danger-button" disabled={busy||offline}
                onClick={()=>mutate(()=>call("removeGroupMember",token,selectedGroup.id,memberToRemove.id),()=>{setModal(null);setMemberToRemove(null);},"Odebírám člena…")}>Odebrat člena</button>
            </div>
          </div>
        </Dialog>
      )}
      {modal === "dissolveGroup" && selectedGroup && (
        <Dialog title="Rozpustit skupinu" onClose={()=>setModal(null)}>
          <div className="v8-danger-dialog">
            {selectedGroup.ownerId !== data.profile.id ? (
              <>
                <p>Definitivní rozpuštění může potvrdit vlastník skupiny. Jako administrátor můžeš odebrat ostatní členy, ale zakladatele nelze vyhodit.</p>
                <p>Pokud máš skupinu převzít a zrušit, zakladatel ti musí nejdřív předat vlastnictví při svém odchodu.</p>
                <div className="live-form-actions"><Btn variant="secondary" onClick={()=>setModal(null)}>Rozumím</Btn></div>
              </>
            ) : selectedGroup.members.length > 1 ? (
              <>
                <p>Nejdřív musíš odebrat ostatní členy skupiny. Zbývá <strong>{selectedGroup.members.length-1}</strong> dalších členů.</p>
                <p>Vrať se do seznamu členů a použij u každého možnost „Odebrat ze skupiny“.</p>
                <div className="live-form-actions"><Btn variant="secondary" onClick={()=>setModal(null)}>Rozumím</Btn></div>
              </>
            ) : groupDangerStep === 1 ? (
              <>
                <p><strong>Zrušení skupiny {selectedGroup.name} je nevratné.</strong></p>
                <p>Odstraní se její členství, sdílení, rezervace, události, pozvánky a skupinové konverzace. Osobní přání uživatelů se nesmažou.</p>
                <div className="live-form-actions">
                  <Btn variant="secondary" onClick={()=>setModal(null)}>Ponechat skupinu</Btn>
                  <button type="button" className="v8-danger-button" onClick={()=>setGroupDangerStep(2)}>Pokračovat ke zrušení</button>
                </div>
              </>
            ) : (
              <>
                <p>Pro definitivní potvrzení napiš přesný název skupiny: <strong>{selectedGroup.name}</strong></p>
                <input type="text" autoComplete="off" value={groupDangerConfirm} onChange={e=>setGroupDangerConfirm(e.target.value)} placeholder="Název skupiny" aria-label="Potvrzení názvu skupiny" />
                <div className="live-form-actions">
                  <Btn variant="secondary" onClick={()=>setGroupDangerStep(1)}>Zpět</Btn>
                  <button type="button" className="v8-danger-button" disabled={busy||offline||groupDangerConfirm!==selectedGroup.name}
                    onClick={()=>mutate(()=>call("dissolveGroup",token,selectedGroup.id,groupDangerConfirm),()=>{setModal(null);setGroupId("");setPersonId("");},"Ruším skupinu…")}>Definitivně rozpustit</button>
                </div>
              </>
            )}
          </div>
        </Dialog>
      )}
      {modal==='nickname' && nicknameMember && (
        <Dialog title="Přezdívka ve skupině" onClose={()=>setModal(null)}>
          <p>Upravuješ přezdívku pro {nicknameMember.name} ve skupině {selectedGroup?.name}. Jméno v profilu se nezmění.</p>
          <Field title="Přezdívka"><input value={nicknameDraft} maxLength={50} placeholder={nicknameMember.name} onChange={e=>setNicknameDraft(e.target.value)}/></Field>
          <div className="live-form-actions"><Btn variant="secondary" onClick={()=>setModal(null)}>Zrušit</Btn>
            <Btn disabled={busy||offline} onClick={()=>mutate(()=>call('setGroupNickname',token,groupId,nicknameMember.id,nicknameDraft),()=>setModal(null),'Ukládám přezdívku…')}>Uložit</Btn></div>
        </Dialog>
      )}
      {modal==='feedback' && (
        <Dialog title="Nápad nebo problém?" onClose={()=>setModal(null)}>
          <form onSubmit={e=>{e.preventDefault();mutate(()=>call('sendFeedback',token,feedbackKind,feedbackBody),()=>setModal(null));}}>
            <Field title="Typ zprávy"><select value={feedbackKind} onChange={e=>setFeedbackKind(e.target.value)}><option value="idea">Nápad</option><option value="bug">Problém</option><option value="other">Ostatní</option></select></Field>
            <Field title="Tvoje zpráva"><textarea required minLength={5} maxLength={2000} rows={6} value={feedbackBody} onChange={e=>setFeedbackBody(e.target.value)} placeholder="Co bychom měli vylepšit?"/></Field>
            <p className="live-caption">Zpráva nebude anonymní. Uvidí ji provozovatel Dárkovníku.</p>
            <div className="live-form-actions"><Btn variant="secondary" onClick={()=>setModal(null)}>Zrušit</Btn><Btn type="submit" disabled={busy||offline}>Odeslat</Btn></div>
          </form>
        </Dialog>
      )}
      {modal === "gift" && (
        <Dialog
          title={current ? "Upravit přání" : "Nové přání"}
          eyebrow={current ? "MOJE PŘÁNÍ" : "PŘIDAT NA SEZNAM"}
          wide
          onClose={() => setModal(null)}
        >
          <form
            className="wish-redesign-form"
            onSubmit={(e) => {
              e.preventDefault();
              mutate(
                () => call("saveGift", token, draft),
                () => setModal(null),
              );
            }}
          >
            <div className="wish-form-grid">
              <div className="wish-form-main">
                <Field title="Odkaz na produkt">
                  <div className="wish-link-row">
                    <input
                      type="url"
                      value={draft.url}
                      onChange={(e) =>
                        setDraft((d: any) => ({ ...d, url: e.target.value, exactProduct: e.target.value.trim() ? d.exactProduct : false }))
                      }
                      placeholder="https://obchod.cz/produkt"
                    />
                    <Btn
                      variant="secondary"
                      disabled={!draft.url || busy}
                      onClick={async () => {
                        setBusy(true);
                        setError("");
                        try {
                          const x: any = await call(
                            "fetchProduct",
                            token,
                            draft.url,
                          );
                          setDraft((d: any) => ({
                            ...d,
                            name: d.name || x.name || "",
                            price: d.price || String(x.price || ""),
                            image: d.image || x.image || "",
                          }));
                        } catch (err: any) {
                          setError(
                            err.message || "Nepodařilo se načíst produkt.",
                          );
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Načíst
                    </Btn>
                  </div>
                </Field>
                <label className={"v7-exact-choice" + (!String(draft.url || "").trim() ? " is-disabled" : "") }>
                  <input
                    type="checkbox"
                    checked={Boolean(String(draft.url || "").trim()) && bool(draft.exactProduct)}
                    disabled={!String(draft.url || "").trim()}
                    onChange={(e) => setDraft((d: any) => ({ ...d, exactProduct: e.target.checked }))}
                  />
                  <span>
                    <strong>Chci přesně produkt z tohoto odkazu</strong>
                    <small>{String(draft.url || "").trim()
                      ? "Bez zaškrtnutí je odkaz pouze pro inspiraci."
                      : "Nejdřív vlož odkaz na produkt."}</small>
                  </span>
                </label>
                <Field title="Název přání *">
                  <input
                    required
                    maxLength={160}
                    value={draft.name}
                    placeholder="Co by ti udělalo radost?"
                    onChange={(e) =>
                      setDraft((d: any) => ({ ...d, name: e.target.value }))
                    }
                  />
                </Field>
                <div className="wish-image-field">
                  <span className="wish-section-label">Obrázek produktu</span>
                  <label className="wish-upload-zone">
                    {draft.image ? (
                      <img src={draft.image} alt="Náhled obrázku" />
                    ) : (
                      <>
                        <span className="wish-upload-plus">+</span>
                        <strong>
                          {savingImage
                            ? "Zpracovávám obrázek…"
                            : "Nahrát obrázek"}
                        </strong>
                        <small>Automatický převod do WebP</small>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={savingImage}
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setSavingImage(true);
                        setError("");
                        try {
                          const image = await uploadWebP(token, f);
                          setDraft((d: any) => ({ ...d, image }));
                        } catch (err: any) {
                          setError(err.message);
                        } finally {
                          setSavingImage(false);
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>
                  {draft.image && (
                    <Btn
                      variant="ghost"
                      onClick={() =>
                        setDraft((d: any) => ({ ...d, image: "" }))
                      }
                    >
                      Odebrat obrázek
                    </Btn>
                  )}
                  <p className="live-caption">
                    Obrázek převedeme do WebP, výsledná velikost nejvýše 8 MB.
                  </p>
                </div>
                <div className="wish-inline-fields">
                  <Field title="Cena (Kč) – nepovinná">
                    <div className="wish-price">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={draft.price}
                        placeholder="0"
                        onChange={(e) => {
                          const v = e.target.value.replace(/[^0-9,.]/g, "");
                          if (/^\d*(?:[.,]\d{0,2})?$/.test(v))
                            setDraft((d: any) => ({ ...d, price: v }));
                        }}
                      />
                      <span>Kč</span>
                    </div>
                  </Field>
                  <Field title="Počet kusů">
                    <Qty
                      value={Number(draft.quantity)}
                      onChange={(v) =>
                        setDraft((d: any) => ({ ...d, quantity: v }))
                      }
                    />
                  </Field>
                </div>
                <Field title="Priorita">
                  <select
                    value={draft.priority || "none"}
                    onChange={(e) =>
                      setDraft((d: any) => ({ ...d, priority: e.target.value }))
                    }
                  >
                    <option value="none">Bez priority</option>
                    <option value="low">Nízká</option>
                    <option value="medium">Střední</option>
                    <option value="high">Vysoká</option>
                  </select>
                </Field>
                <Field title="Poznámka">
                  <textarea
                    maxLength={1000}
                    rows={4}
                    value={draft.notes || ""}
                    onChange={(e) =>
                      setDraft((d: any) => ({ ...d, notes: e.target.value }))
                    }
                    placeholder="Barva, velikost nebo cokoliv, co pomůže s výběrem…"
                  />
                  <small className="wish-counter">
                    {(draft.notes || "").length}/1000
                  </small>
                </Field>
              </div>
              <div className="wish-form-side">
                <fieldset className="wish-share-list">
                  <legend>Sdílet se skupinami</legend>
                  <p className="live-caption">Vyber, kdo toto přání uvidí.</p>
                  {groups.map((g) => (
                    <label key={g.id}>
                      <input
                        type="checkbox"
                        checked={draft.groupIds.includes(g.id)}
                        onChange={(e) =>
                          setDraft((d: any) => ({
                            ...d,
                            groupIds: e.target.checked
                              ? [...d.groupIds, g.id]
                              : d.groupIds.filter((id: string) => id !== g.id),
                          }))
                        }
                      />
                      <span className="wish-group-badge">
                        <I name="users" size={17} />
                      </span>
                      <span className="wish-group-name">
                        <strong>{g.name}</strong>
                        <small>{g.members?.length || 0} členů</small>
                      </span>
                    </label>
                  ))}
                  {groups.length === 0 && (
                    <p className="live-caption">
                      Pro sdílení nejprve vytvoř skupinu.
                    </p>
                  )}
                </fieldset>
              </div>
            </div>
            <div className="wish-form-footer">
              {current && (
                <button
                  type="button"
                  className="v7-danger-action wish-delete-action"
                  disabled={busy || offline}
                  onClick={() => {
                    if (window.confirm("Opravdu smazat přání? Tuto akci nelze vrátit."))
                      mutate(
                        () => call("deleteGift", token, current.id),
                        () => setModal(null),
                      );
                  }}
                >
                  Smazat přání
                </button>
              )}
              <Btn variant="ghost" onClick={() => setModal(null)}>
                Zrušit
              </Btn>
              <Btn
                type="submit"
                disabled={busy || savingImage || offline}
                icon="check"
              >
                {busy ? "Ukládám…" : current ? "Uložit změny" : "Přidat přání"}
              </Btn>
            </div>
          </form>
        </Dialog>
      )}
      {modal === "reserve" && current && (
        <Dialog title="Rezervovat dárek" onClose={() => setModal(null)}>
          <div className="live-product-summary">
            <strong>{current.name}</strong>
            <span>
              {money(current.price)} · volné {current.available} ks
            </span>
          </div>
          <Field title="Počet kusů">
            <Qty
              value={quantity}
              max={Number(current.available) || 1}
              onChange={setQuantity}
            />
          </Field>
          {(current.groupIds || []).length > 1 && (
            <Field title="Skupina">
              <select
                value={reserveGroup}
                onChange={(e) => setReserveGroup(e.target.value)}
              >
                {current.groupIds.map((id: string) => (
                  <option key={id} value={id}>
                    {groups.find((g) => g.id === id)?.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <p className="live-caption">
            Majitel přání neuvidí, kdo rezervaci vytvořil.
          </p>
          <div className="live-form-actions">
            <Btn variant="secondary" onClick={() => setModal(null)}>
              Zrušit
            </Btn>
            <Btn
              disabled={busy || offline}
              onClick={() =>
                mutate(
                  () =>
                    call(
                      "reserveGift",
                      token,
                      current.id,
                      reserveGroup,
                      quantity,
                    ),
                  () => setModal(null),
                )
              }
            >
              Rezervovat
            </Btn>
          </div>
        </Dialog>
      )}
      {modal === "reservation" && current && (
        <Dialog title="Správa rezervace" onClose={() => setModal(null)}>
          <div className="live-product-summary">
            <strong>
              {current.giftName ||
                visible.find((g) => g.id === current.giftId)?.name}
            </strong>
            <span>
              Stav:{" "}
              {current.status === "purchased" ? "Nakoupeno" : "Rezervováno"} ·{" "}
              {current.quantity} ks
            </span>
          </div>
          <Field title="Kolik kusů změnit">
            <Qty
              value={quantity}
              max={Number(current.quantity)}
              onChange={setQuantity}
            />
          </Field>
          <div className="live-vertical-actions">
            <Btn
              disabled={busy || offline}
              onClick={() =>
                mutate(
                  () =>
                    call(
                      "updateReservation",
                      token,
                      current.id,
                      "purchased",
                      quantity,
                    ),
                  () => setModal(null),
                )
              }
            >
              Označit jako nakoupené
            </Btn>
            <Btn
              variant="secondary"
              disabled={busy || offline}
              onClick={() =>
                mutate(
                  () =>
                    call(
                      "updateReservation",
                      token,
                      current.id,
                      "reserved",
                      quantity,
                    ),
                  () => setModal(null),
                )
              }
            >
              Vrátit na rezervované
            </Btn>
            <Btn
              variant="ghost"
              disabled={busy || offline}
              onClick={() =>
                mutate(
                  () =>
                    call(
                      "updateReservation",
                      token,
                      current.id,
                      "cancel",
                      quantity,
                    ),
                  () => setModal(null),
                )
              }
            >
              Uvolnit rezervaci
            </Btn>
          </div>
        </Dialog>
      )}
      {modal === "received" && current && (
        <Dialog title="Kolik kusů už máš?" onClose={() => setModal(null)}>
          <p>Aktualizuj počet již obdržených kusů přání „{current.name}“.</p>
          <Field title="Celkový obdržený počet">
            <Qty
              min={0}
              max={Number(current.quantity)}
              value={quantity}
              onChange={setQuantity}
            />
          </Field>
          <div className="live-form-actions">
            <Btn variant="secondary" onClick={() => setModal(null)}>
              Zrušit
            </Btn>
            <Btn
              disabled={busy || offline}
              onClick={() =>
                mutate(
                  () => call("markReceived", token, current.id, quantity),
                  () => setModal(null),
                  'Ukládám obdržený dárek…',
                )
              }
            >
              Uložit
            </Btn>
          </div>
        </Dialog>
      )}
      {modal === "createGroup" && (
        <Dialog title="Nová skupina" onClose={() => setModal(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mutate(
                async () => {
                  const result: any = await call(
                    "createGroup",
                    token,
                    groupDraft.name,
                  );
                  setGroupId(result.id);
                  setPersonId("");
                  setGroupDraft({
                    id: result.id,
                    name: groupDraft.name,
                    description: "",
                    image: "",
                    birthdaysEnabled: true,
                    namedaysEnabled: false,
                    easterEnabled: false,
                    holidaysSelected: [],
                  });
                  go("groups");
                  return result;
                },
                () => {
                  setModal("groupSettings");
                },
              );
            }}
          >
            <Field title="Název skupiny">
              <input
                required
                minLength={2}
                maxLength={100}
                value={groupDraft.name || ""}
                onChange={(e) =>
                  setGroupDraft((v: any) => ({ ...v, name: e.target.value }))
                }
                placeholder="Například Rodina"
              />
            </Field>
            <p className="live-caption">
              Po vytvoření budeš správcem skupiny. Popis a události nastavíš v
              detailu.
            </p>
            <div className="live-form-actions">
              <Btn variant="secondary" onClick={() => setModal(null)}>
                Zrušit
              </Btn>
              <Btn type="submit" disabled={busy || offline}>
                Vytvořit skupinu
              </Btn>
            </div>
          </form>
        </Dialog>
      )}
      {modal === "groupSettings" && (
        <Dialog title="Nastavení skupiny" wide onClose={() => setModal(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mutate(
                () => call("updateGroup", token, groupDraft),
                () => setModal(null),
              );
            }}
          >
            <div className="v81-settings-grid">
              <div className="v81-settings-basics">
                <h3>Informace o skupině</h3>
                <Field title="Název">
                  <input required minLength={2} maxLength={100}
                    value={groupDraft.name || ""}
                    onChange={(e) => setGroupDraft((v: any) => ({ ...v, name: e.target.value }))} />
                </Field>
                <Field title="Popis">
                  <textarea maxLength={800} rows={3}
                    value={groupDraft.description || ""}
                    onChange={(e) => setGroupDraft((v: any) => ({ ...v, description: e.target.value }))} />
                </Field>
                <h3>Automatické události</h3>
                <div className="v81-settings-toggles">
                  {([
                    ["birthdaysEnabled", "Narozeniny"],
                    ["namedaysEnabled", "Jmeniny"],
                    ["easterEnabled", "Velikonoční pondělí"],
                  ] as const).map(([key, label]) => (
                    <label key={key} className="live-toggle">
                      <input type="checkbox" checked={!!groupDraft[key]}
                        onChange={(e) => setGroupDraft((v: any) => ({ ...v, [key]: e.target.checked }))} />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
              <fieldset className="v81-holiday-options">
                <legend>Významné svátky</legend>
                <p>Vyber svátky, které se budou zobrazovat v kalendáři skupiny.</p>
                <div className="v81-holiday-grid">
                  {(data.holidayOptions || []).map((h: any) => {
                    const id = h.id || h.key;
                    const checked = (groupDraft.holidaysSelected || []).includes(id);
                    return (
                      <label key={id} className={"v81-holiday-option" + (checked ? " is-selected" : "")}>
                        <input type="checkbox" checked={checked}
                          onChange={(e) => setGroupDraft((v: any) => ({
                            ...v,
                            holidaysSelected: e.target.checked
                              ? [...(v.holidaysSelected || []), id]
                              : (v.holidaysSelected || []).filter((x: string) => x !== id),
                          }))} />
                        <span className="v81-holiday-name">{h.name || h.title || id}</span>
                        {h.date && <small>{h.date.slice(3)}.{h.date.slice(0,2)}.</small>}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </div>
            <div className="live-form-actions v81-settings-actions">
              <Btn variant="secondary" onClick={() => setModal(null)}>Zrušit</Btn>
              <Btn type="submit" disabled={busy || offline}>Uložit nastavení</Btn>
            </div>
          </form>
        </Dialog>
      )}
      {modal === "invite" && selectedGroup && (
        <Dialog title="Pozvat člena" onClose={() => setModal(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mutate(
                () =>
                  call(
                    "inviteMember",
                    token,
                    selectedGroup.id,
                    inviteEmail,
                    inviteRole,
                  ),
                () => setModal(null),
              );
            }}
          >
            <Field title="E-mail">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="jmeno@example.cz"
              />
            </Field>
            {selectedGroup.ownerId === data.profile.id && (
              <Field title="Role">
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                >
                  <option value="member">Člen</option>
                  <option value="admin">Administrátor</option>
                </select>
              </Field>
            )}
            <p className="live-caption">
              Pozvánka se okamžitě objeví ve skupině jako čekající. Mezi členy se
              člověk přesune po prvním přihlášení. Platnost pozvánky je 30 dní.
            </p>
            <div className="live-form-actions">
              <Btn variant="secondary" onClick={() => setModal(null)}>
                Zrušit
              </Btn>
              <Btn type="submit" disabled={busy || offline}>
                Odeslat pozvánku
              </Btn>
            </div>
          </form>
        </Dialog>
      )}
      {modal === "shares" && selectedGroup && (
        <Dialog title="Moje přání ve skupině" onClose={() => setModal(null)}>
          <p>
            Vyber přání, která mohou členové skupiny {selectedGroup.name} vidět.
          </p>
          <div className="v7-share-grid" role="group" aria-label="Vyber přání pro sdílení">
            {own.map((g) => {
              const selected = shareIds.includes(g.id);
              return <button key={g.id} type="button"
                className={"v7-share-tile" + (selected ? " is-shared" : " is-hidden")}
                aria-pressed={selected}
                onClick={() => setShareIds(ids => selected ? ids.filter(id => id !== g.id) : [...ids, g.id])}>
                <span className="v7-share-tile-image">
                  {g.image ? <img src={g.image} loading="lazy" alt=""/> : <I name="gift" size={27}/>}
                </span>
                <span className="v7-share-tile-info">
                  <strong>{g.name}</strong><small>{money(g.price)}</small>
                  <span className="v7-share-state">{selected ? '✓ Sdíleno' : 'Nesdíleno'}</span>
                </span>
              </button>;
            })}
            {own.length === 0 && <p>Zatím nemáš žádná přání ke sdílení.</p>}
          </div>
          <div className="live-form-actions">
            <Btn variant="secondary" onClick={() => setModal(null)}>
              Zrušit
            </Btn>
            <Btn
              disabled={busy || offline}
              onClick={() =>
                mutate(
                  () => call("setGroupShares", token, groupId, shareIds),
                  () => setModal(null),
                )
              }
            >
              Uložit sdílení
            </Btn>
          </div>
        </Dialog>
      )}
      {modal === "event" && (
        <Dialog
          title={eventDraft.id ? "Upravit událost" : "Nová událost"}
          onClose={() => setModal(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!eventDraft.date || eventDraft.date < localISODate(new Date())) {
                setError("Událost musí mít dnešní nebo budoucí datum.");
                return;
              }
              mutate(
                () => call("saveEvent", token, eventDraft),
                () => setModal(null),
              );
            }}
          >
            <Field title="Název">
              <input
                required
                maxLength={110}
                value={eventDraft.name || ""}
                onChange={(e) =>
                  setEventDraft((v: any) => ({ ...v, name: e.target.value }))
                }
              />
            </Field>
            <Field title="Datum">
              <input
                required
                type="date"
                min={localISODate(new Date())}
                value={eventDraft.date || ""}
                onChange={(e) =>
                  setEventDraft((v: any) => ({ ...v, date: e.target.value }))
                }
              />
            </Field>
            <Field title="Skupina">
              <select
                required
                value={eventDraft.groupId}
                onChange={(e) =>
                  setEventDraft((v: any) => ({
                    ...v,
                    groupId: e.target.value,
                    userId: "",
                  }))
                }
              >
                {groups
                  .filter((g) => g.role === "admin")
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
              </select>
            </Field>
            <Field title="Komu je událost určena">
              <select
                value={eventDraft.userId || ""}
                onChange={(e) =>
                  setEventDraft((v: any) => ({ ...v, userId: e.target.value }))
                }
              >
                <option value="">Všem členům</option>
                {groups
                  .find((g) => g.id === eventDraft.groupId)
                  ?.members?.map((m: any) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </select>
            </Field>
            <label className="live-toggle">
              <input
                type="checkbox"
                checked={!!eventDraft.repeatYearly}
                onChange={(e) =>
                  setEventDraft((v: any) => ({
                    ...v,
                    repeatYearly: e.target.checked,
                  }))
                }
              />
              Opakovat každý rok
            </label>
            <div className="live-form-actions">
              {eventDraft.id && (
                <Btn
                  variant="ghost"
                  onClick={() => {
                    if (window.confirm("Smazat událost?"))
                      mutate(
                        () => call("deleteEvent", token, eventDraft.id),
                        () => setModal(null),
                      );
                  }}
                >
                  Smazat
                </Btn>
              )}
              <Btn variant="secondary" onClick={() => setModal(null)}>
                Zrušit
              </Btn>
              <Btn type="submit" disabled={busy || offline}>
                Uložit událost
              </Btn>
            </div>
          </form>
        </Dialog>
      )}
      {modal === "revealConfirm" && (
        <Dialog
          title="Zkontrolovat stav přání?"
          eyebrow="SOUKROMÍ PŘÁNÍ"
          onClose={() => setModal(null)}
        >
          <div className="reveal-confirm-body">
            <p>Můžeš zjistit, zda si někdo vybrané přání rezervoval nebo koupil. Můžeš tím přijít o překvapení.</p>
            <p>Po potvrzení se zvýrazní tvoje karty. <strong>Stav se zobrazí až po kliknutí na konkrétní přání.</strong> Identita kupujících zůstane skrytá.</p>
            <div className="reveal-confirm-actions">
              <Btn variant="secondary" onClick={() => setModal(null)}>Zrušit</Btn>
              <Btn onClick={() => {setRevealedStatuses({}); setRevealMode(true); setModal(null);}}>Pokračovat</Btn>
            </div>
          </div>
        </Dialog>
      )}
      {modal === "alerts" && (
        <Dialog title="Oznámení" onClose={() => setModal(null)}>
          {alerts.some((a) => !a.readAt) && (
            <div className="v78-alert-toolbar">
              <span>{alerts.filter((a) => !a.readAt).length} nepřečtených</span>
              <Btn
                variant="secondary"
                disabled={offline || busy}
                onClick={() => mutate(
                  () => call("markAllAlertsRead", token),
                  undefined,
                  "Označuji oznámení jako přečtená…",
                )}
              >
                <I name="check" /> Označit vše jako přečtené
              </Btn>
            </div>
          )}
          <div className="live-alert-list">
            {alerts.length ? (
              alerts.map((a) => (
                <button
                  key={a.id}
                  className={a.readAt ? "read" : ""}
                  onClick={() =>
                    mutate(() => call("markAlertRead", token, a.id))
                  }
                >
                  <strong>{a.readAt ? "Přečteno" : "Nové oznámení"}</strong>
                  <p>{a.message}</p>
                  <small>{shortDate(a.createdAt)}</small>
                </button>
              ))
            ) : (
              <p>Nemáš žádná oznámení.</p>
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
}

function LiveMessages({
  token,
  initialTarget,
  onClearTarget,
  offline,
  onUnread,
}: {
  token: string;
  initialTarget: any;
  onClearTarget: () => void;
  offline: boolean;
  onUnread: () => void;
}) {
  const [threads, setThreads] = useState<any[]>([]),
    [selected, setSelected] = useState(""),
    [history, setHistory] = useState<any[]>([]),
    [target, setTarget] = useState<any>(initialTarget),
    [draft, setDraft] = useState(""),
    [filter, setFilter] = useState(""),
    [busy, setBusy] = useState(false),
    [loadingThreads, setLoadingThreads] = useState(true),
    [loadingHistory, setLoadingHistory] = useState(false),
    [error, setError] = useState(""),
    [more, setMore] = useState(false);
  const threadLoaded = useRef(false);
  const historyCache = useRef(new Map<string, any[]>());
  const activeRequest = useRef(0);
  const refresh = useCallback(async () => {
    if (!threadLoaded.current) setLoadingThreads(true);
    try {
      const updated = await call("conversations", token);
      setThreads(updated);
      threadLoaded.current = true;
      setError("");
      onUnread();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoadingThreads(false);
    }
  }, [token, onUnread]);
  useEffect(() => {
    refresh();
  }, [refresh]);
  useEffect(() => {
    if (initialTarget) {
      setTarget(initialTarget);
      setSelected("");
    }
  }, [initialTarget]);
  const open = async (id: string, offset = 0) => {
    // Historie se zobrazuje okamžitě při opětovném otevření; síť ji obnovuje na pozadí.
    const requestId = ++activeRequest.current;
    const cached = historyCache.current.get(id);
    if (!offset) {
      setSelected(id);
      setTarget(null);
      setHistory(cached || []);
    }
    setBusy(true);
    setLoadingHistory(!offset && !cached);
    try {
      const x: any = await call("conversationMessages", token, id, 50, offset);
      if (requestId !== activeRequest.current) return;
      const updated = offset
        ? [...x.messages, ...(historyCache.current.get(id) || [])]
        : x.messages;
      historyCache.current.set(id, updated);
      setHistory(updated);
      setSelected(id);
      setTarget(null);
      setMore(x.hasMore);
      setError("");
      // Obnovení seznamu neskrývá již vykreslené konverzace.
      void refresh();
    } catch (e: any) {
      if (requestId === activeRequest.current) setError(e.message);
    } finally {
      if (requestId === activeRequest.current) {
        setBusy(false);
        setLoadingHistory(false);
      }
    }
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || offline || busy) return;
    setBusy(true);
    try {
      if (target) {
        const x: any = await call(
          "createConversation",
          token,
          target.userId,
          target.groupId,
          target.giftId || "",
          draft.trim(),
        );
        setTarget(null);
        onClearTarget();
        setDraft("");
        await open(x.id);
      } else {
        await call("sendMessage", token, selected, draft.trim());
        setDraft("");
        await open(selected);
      }
      await refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const action = async (kind: string) => {
    if (!selected || offline) return;
    setBusy(true);
    try {
      await call("setConversationState", token, selected, kind);
      await refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const report = async () => {
    const reason = window.prompt("Proč tuto konverzaci nahlašuješ?");
    if (!reason?.trim()) return;
    try {
      await call("reportConversation", token, selected, reason);
      setError("Nahlášení bylo uloženo.");
    } catch (e: any) {
      setError(e.message);
    }
  };
  const item = threads.find((x) => x.id === selected);
  return (
    <div className="messages-page live-messages">
      <aside
        className={
          "conversation-list " + (selected || target ? "live-chat-open" : "")
        }
      >
        <div className="messages-heading">
          <div>
            <p className="eyebrow">SOUKROMÁ KOMUNIKACE</p>
            <h1>Zprávy</h1>
          </div>
          <button className="live-icon" onClick={refresh} aria-label="Obnovit">
            <I name="clock" />
          </button>
        </div>
        <label className="search">
          <I name="search" size={18} />
          <input
            placeholder="Hledat konverzaci"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
        <div className="conversation-items" aria-busy={loadingThreads}>
          {loadingThreads && (
            <div className="v77-message-loading" role="status" aria-live="polite">
              <span className="live-spinner" aria-hidden="true" />
              <span>Načítám konverzace…</span>
            </div>
          )}
          {!loadingThreads && threads
            .filter((x) =>
              (x.recipientName + " " + x.giftName + " " + x.lastBody)
                .toLowerCase()
                .includes(filter.toLowerCase()),
            )
            .map((c) => (
              <button
                key={c.id}
                className={
                  "conversation " + (selected === c.id ? "selected" : "")
                }
                onClick={() => open(c.id)}
              >
                <span className="anonymous-mark">
                  <I name="message" />
                </span>
                <div>
                  <strong>
                    {c.isAnonymousSender ? c.recipientName : "Anonymní člen"}
                    {c.giftName ? " · " + c.giftName : ""}
                  </strong>
                  <p>{c.lastBody || "Nová konverzace"}</p>
                </div>
                <span>{shortDate(c.lastAt)}</span>
                {c.unread > 0 && <b>{c.unread}</b>}
              </button>
            ))}
          {!loadingThreads && threads.length === 0 && (
            <p className="live-pad">
              Žádné konverzace. Začni dotazem u přání nebo člena skupiny.
            </p>
          )}
        </div>
        <div className="anonymous-info">
          <I name="message" />
          <p>
            <strong>Chraň překvapení</strong>
            <span>Příjemce zprávy nevidí tvoji identitu ani rezervace.</span>
          </p>
        </div>
      </aside>
      <section
        className={"chat " + (selected || target ? "live-chat-open" : "")}
      >
        <header className="chat-header">
          <button
            className="mobile-back live-icon"
            onClick={() => {
              activeRequest.current++;
              setSelected("");
              setTarget(null);
              onClearTarget();
            }}
            aria-label="Zpět"
          >
            <I name="arrow" />
          </button>
          <span className="anonymous-mark">
            <I name="message" />
          </span>
          <div>
            <strong>
              {target
                ? "Nová anonymní zpráva"
                : item
                  ? item.isAnonymousSender
                    ? item.recipientName
                    : "Anonymní člen"
                  : "Vyber konverzaci"}
            </strong>
            <span>
              {target?.giftName ||
                item?.giftName ||
                item?.groupName ||
                "Soukromá komunikace"}
            </span>
          </div>
          {item && (
            <div className="live-chat-actions">
              {item.closed && !item.blocked && (
                <Btn variant="ghost" onClick={() => action("reopen")}>
                  Otevřít
                </Btn>
              )}
              {!item.closed && (
                <Btn variant="ghost" onClick={() => action("close")}>
                  Uzavřít
                </Btn>
              )}
              {!item.isAnonymousSender && !item.blocked && (
                <Btn variant="ghost" onClick={() => action("block")}>
                  Blokovat
                </Btn>
              )}
              <Btn variant="ghost" onClick={report}>
                Nahlásit
              </Btn>
            </div>
          )}
        </header>
        {error && (
          <div className="live-error" role="alert">
            {error}
          </div>
        )}
        <div className="chat-body" aria-busy={loadingHistory}>
          {loadingHistory && history.length === 0 && (
            <div className="v77-message-loading" role="status" aria-live="polite">
              <span className="live-spinner" aria-hidden="true" />
              <span>Načítám zprávy…</span>
            </div>
          )}
          {target && (
            <div className="live-chat-intro">
              <I name="message" size={32} />
              <h3>Nový anonymní dotaz</h3>
              <p>
                Příjemce neuvidí tvoje jméno. Podle obsahu ale může poznat, kdo
                píše.
              </p>
            </div>
          )}
          {!loadingHistory && !target && !item && (
            <div className="live-chat-intro">
              <I name="message" size={32} />
              <h3>Vyber konverzaci</h3>
            </div>
          )}
          {more && (
            <Btn variant="ghost" onClick={() => open(selected, history.length)}>
              Starší zprávy
            </Btn>
          )}
          {history.map((m) => (
            <div key={m.id} className={"bubble-row " + (m.mine ? "mine" : "")}>
              <div>
                <span className="sender">
                  {m.mine ? "Ty" : "Anonymní člen"}
                </span>
                <div className="bubble">{m.body}</div>
                <small className="read-state">{shortDate(m.createdAt)}</small>
              </div>
            </div>
          ))}
        </div>
        {(target || (item && !item.closed && !item.blocked)) && (
          <form className="live-chat-compose" onSubmit={send}>
            <textarea
              maxLength={2000}
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Napsat zprávu…"
              disabled={offline || busy}
            />
            <Btn
              type="submit"
              disabled={offline || busy || !draft.trim()}
              icon="send"
            >
              Odeslat
            </Btn>
          </form>
        )}
      </section>
    </div>
  );
}
