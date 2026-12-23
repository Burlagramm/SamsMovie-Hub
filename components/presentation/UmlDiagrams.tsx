"use client";

/**
 * Vector UML and architecture diagrams bound strictly to theme CSS variables
 * so every diagram renders crisply in both dark mode, light mode, and print.
 */

export function FrontendTreeDiagram() {
  return (
    <div className="w-full overflow-x-auto rounded-lg border border-[var(--hairline)] bg-[var(--surface)] p-4">
      <svg
        viewBox="0 0 980 390"
        className="w-full min-w-[700px] h-auto"
        role="img"
        aria-label="Frontend component hierarchy diagram for SamsMovie Hub"
      >
        <defs>
          <marker
            id="fe-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--ink-muted)" />
          </marker>
        </defs>

        {/* RootLayout */}
        <rect x="345" y="16" width="290" height="54" rx="6" fill="var(--surface-subtle)" stroke="var(--ink)" strokeWidth="1.5" />
        <text x="490" y="38" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="13" fontWeight="600">
          RootLayout (app/layout.tsx)
        </text>
        <text x="490" y="56" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-sans)" fontSize="11">
          Theme init script · Fonts · Metadata
        </text>

        {/* Connector down to AppProvider */}
        <line x1="490" y1="70" x2="490" y2="104" stroke="var(--ink-muted)" strokeWidth="1.2" markerEnd="url(#fe-arrow)" />

        {/* AppProvider */}
        <rect x="245" y="106" width="490" height="58" rx="6" fill="var(--surface)" stroke="var(--accent)" strokeWidth="1.6" />
        <text x="490" y="129" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="13" fontWeight="600">
          AppProvider (React Context)
        </text>
        <text x="490" y="149" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-sans)" fontSize="11">
          Unified Session · Google Sync · Theme · Search / Auth Modals · Watchlist Queue · Toast
        </text>

        {/* Trunk lines to Global Shell and Page Routes */}
        <line x1="490" y1="164" x2="490" y2="192" stroke="var(--ink-muted)" strokeWidth="1.2" />
        <line x1="95" y1="192" x2="885" y2="192" stroke="var(--ink-muted)" strokeWidth="1.2" />

        {/* Global Persistent Shell (5 boxes) */}
        {[
          { x: 20, w: 150, title: "CinemaField3D", sub: "Three.js canvas" },
          { x: 185, w: 150, title: "SiteHeader", sub: "3-zone nav · theme" },
          { x: 350, w: 150, title: "SearchOverlay", sub: "⌘K · Tier 1/2 credits" },
          { x: 515, w: 150, title: "AuthModal", sub: "Google + email/pass" },
          { x: 680, w: 135, title: "WatchlistToast", sub: "Queue feedback" },
          { x: 830, w: 130, title: "SiteFooter", sub: "Directory · deck" },
        ].map((node) => {
          const cx = node.x + node.w / 2;
          return (
            <g key={node.title}>
              <line x1={cx} y1="192" x2={cx} y2="214" stroke="var(--ink-muted)" strokeWidth="1.1" markerEnd="url(#fe-arrow)" />
              <rect x={node.x} y="216" width={node.w} height="52" rx="5" fill="var(--surface-subtle)" stroke="var(--hairline)" strokeWidth="1.2" />
              <text x={cx} y="238" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="11.5" fontWeight="500">
                {node.title}
              </text>
              <text x={cx} y="255" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-sans)" fontSize="10.5">
                {node.sub}
              </text>
            </g>
          );
        })}

        {/* Main Slot Connector */}
        <line x1="490" y1="268" x2="490" y2="294" stroke="var(--ink-muted)" strokeWidth="1.2" strokeDasharray="4 3" />
        <text x="502" y="286" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="10">
          {"<main>{children}</main>"}
        </text>

        {/* Page Route Groups */}
        <rect x="20" y="296" width="225" height="74" rx="5" fill="var(--surface)" stroke="var(--hairline)" strokeWidth="1.2" />
        <text x="34" y="317" fill="var(--accent)" fontFamily="var(--font-sans)" fontSize="10.5" fontWeight="600">
          DISCOVERY &amp; CATALOG
        </text>
        <text x="34" y="336" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="11">
          /  ·  /movies  ·  /tv
        </text>
        <text x="34" y="354" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="10.5">
          /explore  ·  /archive
        </text>

        <rect x="260" y="296" width="225" height="74" rx="5" fill="var(--surface)" stroke="var(--hairline)" strokeWidth="1.2" />
        <text x="274" y="317" fill="var(--accent)" fontFamily="var(--font-sans)" fontSize="10.5" fontWeight="600">
          DETAIL &amp; EDITORIAL
        </text>
        <text x="274" y="336" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="11">
          /movie/[id]  ·  /news
        </text>
        <text x="274" y="354" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="10.5">
          Credits, cast &amp; RSS feed
        </text>

        <rect x="500" y="296" width="225" height="74" rx="5" fill="var(--surface)" stroke="var(--hairline)" strokeWidth="1.2" />
        <text x="514" y="317" fill="var(--accent)" fontFamily="var(--font-sans)" fontSize="10.5" fontWeight="600">
          PERSONAL WORKSPACE
        </text>
        <text x="514" y="336" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="11">
          /watchlist  ·  /journal
        </text>
        <text x="514" y="354" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="10.5">
          /profile (password + data)
        </text>

        <rect x="740" y="296" width="220" height="74" rx="5" fill="var(--surface)" stroke="var(--hairline)" strokeWidth="1.2" />
        <text x="754" y="317" fill="var(--accent)" fontFamily="var(--font-sans)" fontSize="10.5" fontWeight="600">
          AI &amp; DOCUMENTATION
        </text>
        <text x="754" y="336" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="11">
          /chat  ·  /presentation
        </text>
        <text x="754" y="354" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="10.5">
          Multi-turn personas &amp; UML
        </text>
      </svg>
    </div>
  );
}

function UmlComponentIcon({ x, y }: { x: number; y: number }) {
  return (
    <g stroke="var(--ink-muted)" strokeWidth="1" fill="var(--surface)">
      <rect x={x} y={y} width="14" height="16" rx="1" />
      <rect x={x - 4} y={y + 3} width="8" height="3.5" />
      <rect x={x - 4} y={y + 9.5} width="8" height="3.5" />
    </g>
  );
}

export function BackendComponentUml() {
  return (
    <div className="w-full overflow-x-auto rounded-lg border border-[var(--hairline)] bg-[var(--surface)] p-4">
      <svg
        viewBox="0 0 1000 440"
        className="w-full min-w-[740px] h-auto"
        role="img"
        aria-label="UML Component Diagram of SamsMovie Hub backend architecture"
      >
        <defs>
          <marker
            id="uml-dep-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto"
          >
            <path d="M 1 1 L 9 5 L 1 9" fill="none" stroke="var(--ink-muted)" strokeWidth="1.4" />
          </marker>
        </defs>

        {/* Outer System Boundary */}
        <rect
          x="220"
          y="16"
          width="540"
          height="406"
          rx="6"
          fill="none"
          stroke="var(--hairline)"
          strokeWidth="1.5"
          strokeDasharray="6 4"
        />
        <text x="234" y="36" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="10.5">
          «boundary» Next.js 15 Standalone Runtime (Cloud Run)
        </text>

        {/* Client Node */}
        <rect x="18" y="138" width="160" height="160" rx="4" fill="var(--surface-subtle)" stroke="var(--ink)" strokeWidth="1.4" />
        <UmlComponentIcon x={152} y={148} />
        <text x="98" y="164" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="10">
          «client»
        </text>
        <text x="98" y="182" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-sans)" fontSize="13" fontWeight="600">
          Browser SPA
        </text>
        <line x1="30" y1="194" x2="166" y2="194" stroke="var(--hairline)" />
        <text x="32" y="214" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="10">
          React 19 UI
        </text>
        <text x="32" y="232" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="10">
          authFetch()
        </text>
        <text x="32" y="250" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="10">
          Firebase Web SDK
        </text>
        <text x="32" y="268" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="10">
          HttpOnly Cookie
        </text>
        <text x="32" y="284" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="10">
          localStorage lists
        </text>

        {/* API Layer Components inside Boundary */}
        <rect x="242" y="58" width="230" height="82" rx="4" fill="var(--surface-subtle)" stroke="var(--ink)" strokeWidth="1.2" />
        <UmlComponentIcon x={446} y={66} />
        <text x="256" y="77" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          «component»
        </text>
        <text x="256" y="95" fill="var(--ink)" fontFamily="var(--font-sans)" fontSize="12.5" fontWeight="600">
          Auth API Routes (7)
        </text>
        <text x="256" y="113" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          signup · login · google-sync
        </text>
        <text x="256" y="128" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          me · logout · profile · password
        </text>

        <rect x="242" y="164" width="230" height="82" rx="4" fill="var(--surface-subtle)" stroke="var(--ink)" strokeWidth="1.2" />
        <UmlComponentIcon x={446} y={172} />
        <text x="256" y="183" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          «component»
        </text>
        <text x="256" y="201" fill="var(--ink)" fontFamily="var(--font-sans)" fontSize="12.5" fontWeight="600">
          Chat API Routes (6 handlers)
        </text>
        <text x="256" y="219" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          GET/POST /api/chat/threads
        </text>
        <text x="256" y="234" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          CRUD [id] · POST messages
        </text>

        <rect x="242" y="270" width="230" height="82" rx="4" fill="var(--surface-subtle)" stroke="var(--ink)" strokeWidth="1.2" />
        <UmlComponentIcon x={446} y={278} />
        <text x="256" y="289" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          «component»
        </text>
        <text x="256" y="307" fill="var(--ink)" fontFamily="var(--font-sans)" fontSize="12.5" fontWeight="600">
          Discovery &amp; Feed API (5)
        </text>
        <text x="256" y="325" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          tmdb/discover · search · movie
        </text>
        <text x="256" y="340" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          recommendations · news (RSS)
        </text>

        {/* Internal Service Components */}
        <rect x="512" y="58" width="234" height="96" rx="4" fill="var(--surface)" stroke="var(--accent)" strokeWidth="1.3" />
        <UmlComponentIcon x={720} y={66} />
        <text x="526" y="77" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          «component»
        </text>
        <text x="526" y="95" fill="var(--ink)" fontFamily="var(--font-sans)" fontSize="12.5" fontWeight="600">
          Security &amp; Auth Core
        </text>
        <text x="526" y="113" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          auth-server.ts (dual verify)
        </text>
        <text x="526" y="128" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          password.ts (scrypt + salt)
        </text>
        <text x="526" y="143" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          session-cookie · rate-limit
        </text>

        <rect x="518" y="176" width="220" height="72" rx="4" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.2" />
        <UmlComponentIcon x={712} y={184} />
        <text x="532" y="195" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          «component»
        </text>
        <text x="532" y="213" fill="var(--ink)" fontFamily="var(--font-sans)" fontSize="12.5" fontWeight="600">
          Data Access Layer
        </text>
        <text x="532" y="232" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          src/db/chat.ts · Drizzle ORM
        </text>

        <rect x="518" y="270" width="220" height="82" rx="4" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.2" />
        <UmlComponentIcon x={712} y={278} />
        <text x="532" y="289" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          «component»
        </text>
        <text x="532" y="307" fill="var(--ink)" fontFamily="var(--font-sans)" fontSize="12.5" fontWeight="600">
          AI &amp; Catalog Adapters
        </text>
        <text x="532" y="325" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          gemini.ts (Interactions API)
        </text>
        <text x="532" y="340" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          tmdbServer · fastapiProxy
        </text>

        {/* Bottom Cross-Cutting Config */}
        <rect x="242" y="370" width="496" height="36" rx="4" fill="var(--surface)" stroke="var(--hairline)" strokeWidth="1" />
        <text x="490" y="393" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="10">
          Shared Config &amp; Ranking: chat-config.ts · searchRanking.ts · searchState.ts · curatedCatalog.ts
        </text>

        {/* External Systems (Right Column) */}
        {[
          { y: 52, title: "Firebase Admin", sub: "verifyIdToken()", stereo: "«service»" },
          { y: 146, title: "Cloud SQL", sub: "PostgreSQL · pg", stereo: "«database»" },
          { y: 240, title: "Gemini API", sub: "@google/genai", stereo: "«external»" },
          { y: 334, title: "TMDB & RSS", sub: "Metadata · News", stereo: "«external»" },
        ].map((ext) => (
          <g key={ext.title}>
            <rect x="812" y={ext.y} width="170" height="72" rx="4" fill="var(--surface-subtle)" stroke="var(--ink)" strokeWidth="1.2" />
            <UmlComponentIcon x={956} y={ext.y + 8} />
            <text x="826" y={ext.y + 20} fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
              {ext.stereo}
            </text>
            <text x="826" y={ext.y + 39} fill="var(--ink)" fontFamily="var(--font-sans)" fontSize="12.5" fontWeight="600">
              {ext.title}
            </text>
            <text x="826" y={ext.y + 57} fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="10">
              {ext.sub}
            </text>
          </g>
        ))}

        {/* Client -> API Arrows */}
        <line x1="178" y1="185" x2="240" y2="105" stroke="var(--ink-muted)" strokeWidth="1.2" markerEnd="url(#uml-dep-arrow)" />
        <line x1="178" y1="210" x2="240" y2="205" stroke="var(--ink-muted)" strokeWidth="1.2" markerEnd="url(#uml-dep-arrow)" />
        <line x1="178" y1="242" x2="240" y2="305" stroke="var(--ink-muted)" strokeWidth="1.2" markerEnd="url(#uml-dep-arrow)" />
        <text x="184" y="138" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9">
          HTTPS JSON
        </text>

        {/* Internal Dependencies (dashed UML «use») */}
        <line x1="472" y1="98" x2="516" y2="98" stroke="var(--ink-muted)" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#uml-dep-arrow)" />
        <line x1="472" y1="190" x2="516" y2="122" stroke="var(--ink-muted)" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#uml-dep-arrow)" />
        <line x1="472" y1="212" x2="516" y2="212" stroke="var(--ink-muted)" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#uml-dep-arrow)" />
        <line x1="472" y1="230" x2="516" y2="296" stroke="var(--ink-muted)" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#uml-dep-arrow)" />
        <line x1="472" y1="312" x2="516" y2="312" stroke="var(--ink-muted)" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#uml-dep-arrow)" />
        <line x1="628" y1="154" x2="628" y2="174" stroke="var(--ink-muted)" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#uml-dep-arrow)" />

        {/* Boundary -> External Services */}
        <line x1="738" y1="88" x2="810" y2="88" stroke="var(--ink-muted)" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#uml-dep-arrow)" />
        <line x1="738" y1="212" x2="810" y2="182" stroke="var(--ink-muted)" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#uml-dep-arrow)" />
        <line x1="738" y1="296" x2="810" y2="276" stroke="var(--ink-muted)" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#uml-dep-arrow)" />
        <line x1="738" y1="330" x2="810" y2="365" stroke="var(--ink-muted)" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#uml-dep-arrow)" />
      </svg>
    </div>
  );
}

export function AuthSequenceUml() {
  const cols = [
    { x: 96, w: 136, label: "User / UI", sub: "AuthModal" },
    { x: 298, w: 136, label: "Auth API", sub: "/api/auth/*" },
    { x: 500, w: 146, label: "Security Core", sub: "scrypt / Admin SDK" },
    { x: 706, w: 158, label: "Cloud SQL", sub: "users · auth_sessions" },
    { x: 904, w: 136, label: "Google OAuth", sub: "Firebase Auth" },
  ];

  return (
    <div className="w-full overflow-x-auto rounded-lg border border-[var(--hairline)] bg-[var(--surface)] p-4">
      <svg
        viewBox="0 0 1000 478"
        className="w-full min-w-[740px] h-auto"
        role="img"
        aria-label="UML Sequence Diagram showing unified Google and email/password authentication flow"
      >
        <defs>
          <marker id="seq-solid" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--ink)" />
          </marker>
          <marker id="seq-return" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 1 1 L 9 5 L 1 9" fill="none" stroke="var(--ink-muted)" strokeWidth="1.3" />
          </marker>
        </defs>

        {/* Lifeline headers & dashed lifelines */}
        {cols.map((c) => (
          <g key={c.label}>
            <rect x={c.x - c.w / 2} y="14" width={c.w} height="44" rx="4" fill="var(--surface-subtle)" stroke="var(--ink)" strokeWidth="1.2" />
            <text x={c.x} y="33" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-sans)" fontSize="11.5" fontWeight="600">
              {c.label}
            </text>
            <text x={c.x} y="49" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
              {c.sub}
            </text>
            <line x1={c.x} y1="58" x2={c.x} y2="462" stroke="var(--hairline)" strokeWidth="1.4" strokeDasharray="5 4" />
          </g>
        ))}

        {/* ALT Frame 1: Email/Password Sign-Up */}
        <rect x="20" y="76" width="765" height="202" rx="3" fill="none" stroke="var(--ink-muted)" strokeWidth="1.1" />
        <polygon points="20,76 164,76 164,92 154,99 20,99" fill="var(--surface-subtle)" stroke="var(--ink-muted)" strokeWidth="1" />
        <text x="30" y="91" fill="var(--accent)" fontFamily="var(--font-mono)" fontSize="9.5" fontWeight="600">
          alt [Email Sign-Up]
        </text>

        <line x1="96" y1="118" x2="296" y2="118" stroke="var(--ink)" strokeWidth="1.3" markerEnd="url(#seq-solid)" />
        <text x="196" y="112" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="9.5">
          POST /signup (email, password)
        </text>

        <line x1="298" y1="144" x2="704" y2="144" stroke="var(--ink)" strokeWidth="1.3" markerEnd="url(#seq-solid)" />
        <text x="500" y="138" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="9.5">
          SELECT * FROM users WHERE email = lower($1)
        </text>

        <line x1="706" y1="168" x2="300" y2="168" stroke="var(--ink-muted)" strokeWidth="1.1" strokeDasharray="4 3" markerEnd="url(#seq-return)" />
        <text x="500" y="162" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          row found (google_uid != null) OR null
        </text>

        {/* Divider for collision vs new */}
        <line x1="20" y1="184" x2="785" y2="184" stroke="var(--hairline)" strokeWidth="1" strokeDasharray="4 3" />
        <text x="30" y="199" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="8.8">
          [existing Google row]
        </text>
        <line x1="298" y1="214" x2="98" y2="214" stroke="var(--accent)" strokeWidth="1.3" strokeDasharray="4 3" markerEnd="url(#seq-return)" />
        <text x="198" y="208" textAnchor="middle" fill="var(--accent)" fontFamily="var(--font-mono)" fontSize="9.2">
          409 GOOGLE_ACCOUNT_EXISTS
        </text>

        <line x1="20" y1="228" x2="785" y2="228" stroke="var(--hairline)" strokeWidth="1" strokeDasharray="4 3" />
        <text x="30" y="244" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="8.8">
          [new email]
        </text>
        <line x1="298" y1="246" x2="498" y2="246" stroke="var(--ink)" strokeWidth="1.2" markerEnd="url(#seq-solid)" />
        <text x="398" y="240" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="9.5">
          hashPassword() [scrypt]
        </text>
        <line x1="298" y1="266" x2="704" y2="266" stroke="var(--ink)" strokeWidth="1.2" markerEnd="url(#seq-solid)" />
        <text x="500" y="261" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="9.2">
          INSERT users + auth_sessions (SHA-256 hash)
        </text>

        {/* ALT Frame 2: Google Sign-In Reconciliation */}
        <rect x="20" y="294" width="960" height="158" rx="3" fill="none" stroke="var(--ink-muted)" strokeWidth="1.1" />
        <polygon points="20,294 176,294 176,310 166,317 20,317" fill="var(--surface-subtle)" stroke="var(--ink-muted)" strokeWidth="1" />
        <text x="30" y="309" fill="var(--accent)" fontFamily="var(--font-mono)" fontSize="9.5" fontWeight="600">
          alt [Google Sign-In]
        </text>

        <line x1="96" y1="334" x2="902" y2="334" stroke="var(--ink)" strokeWidth="1.3" markerEnd="url(#seq-solid)" />
        <text x="500" y="328" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="9.5">
          signInWithPopup(googleAuthProvider)
        </text>

        <line x1="96" y1="360" x2="296" y2="360" stroke="var(--ink)" strokeWidth="1.3" markerEnd="url(#seq-solid)" />
        <text x="196" y="354" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="9.5">
          POST /google-sync (Bearer JWT)
        </text>

        <line x1="298" y1="384" x2="498" y2="384" stroke="var(--ink)" strokeWidth="1.2" markerEnd="url(#seq-solid)" />
        <text x="398" y="378" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="9.5">
          adminAuth.verifyIdToken()
        </text>

        <line x1="298" y1="410" x2="704" y2="410" stroke="var(--ink)" strokeWidth="1.3" markerEnd="url(#seq-solid)" />
        <text x="500" y="404" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="9.5">
          Match lower(email) → link google_uid · keep canonical uid
        </text>

        <line x1="298" y1="436" x2="98" y2="436" stroke="var(--ink-muted)" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#seq-return)" />
        <text x="196" y="430" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.2">
          200 user + HttpOnly cookie + token
        </text>
      </svg>
    </div>
  );
}

export function ChatSequenceUml() {
  const cols = [
    { x: 92, label: "ChatClient", sub: "React 19" },
    { x: 295, label: "Messages API", sub: "POST .../messages" },
    { x: 500, label: "Auth Server", sub: "JWT / Session" },
    { x: 705, label: "Cloud SQL", sub: "Drizzle Tx" },
    { x: 902, label: "Gemini API", sub: "@google/genai" },
  ];

  return (
    <div className="w-full overflow-x-auto rounded-lg border border-[var(--hairline)] bg-[var(--surface)] p-4">
      <svg
        viewBox="0 0 1000 410"
        className="w-full min-w-[740px] h-auto"
        role="img"
        aria-label="UML Sequence Diagram for Cinema Chat message persistence and Gemini generation"
      >
        <defs>
          <marker id="chat-solid" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--ink)" />
          </marker>
          <marker id="chat-return" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 1 1 L 9 5 L 1 9" fill="none" stroke="var(--ink-muted)" strokeWidth="1.3" />
          </marker>
        </defs>

        {cols.map((c) => (
          <g key={c.label}>
            <rect x={c.x - 68} y="14" width="136" height="44" rx="4" fill="var(--surface-subtle)" stroke="var(--ink)" strokeWidth="1.2" />
            <text x={c.x} y="33" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-sans)" fontSize="11.5" fontWeight="600">
              {c.label}
            </text>
            <text x={c.x} y="49" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
              {c.sub}
            </text>
            <line x1={c.x} y1="58" x2={c.x} y2="394" stroke="var(--hairline)" strokeWidth="1.4" strokeDasharray="5 4" />
          </g>
        ))}

        {/* Activation bar on Messages API */}
        <rect x="289" y="88" width="12" height="288" fill="var(--surface-subtle)" stroke="var(--ink-muted)" strokeWidth="1" />

        <line x1="92" y1="94" x2="287" y2="94" stroke="var(--ink)" strokeWidth="1.3" markerEnd="url(#chat-solid)" />
        <text x="190" y="88" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="9.5">
          1. POST message + model + role
        </text>

        <line x1="301" y1="126" x2="498" y2="126" stroke="var(--ink)" strokeWidth="1.2" markerEnd="url(#chat-solid)" />
        <text x="400" y="120" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="9.5">
          2. verifyAuthRequest() + CSRF
        </text>

        <line x1="500" y1="150" x2="303" y2="150" stroke="var(--ink-muted)" strokeWidth="1.1" strokeDasharray="4 3" markerEnd="url(#chat-return)" />
        <text x="400" y="144" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          AuthContext (user.id) | 401
        </text>

        <line x1="301" y1="184" x2="703" y2="184" stroke="var(--ink)" strokeWidth="1.2" markerEnd="url(#chat-solid)" />
        <text x="502" y="178" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="9.5">
          3. Load thread (check owner) + ordered messages
        </text>

        <line x1="705" y1="208" x2="303" y2="208" stroke="var(--ink-muted)" strokeWidth="1.1" strokeDasharray="4 3" markerEnd="url(#chat-return)" />
        <text x="502" y="202" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          thread + history[] | 404
        </text>

        <line x1="301" y1="244" x2="900" y2="244" stroke="var(--ink)" strokeWidth="1.3" markerEnd="url(#chat-solid)" />
        <text x="600" y="238" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="9.5">
          4. ai.interactions.create(model, system, history)
        </text>

        <line x1="902" y1="270" x2="303" y2="270" stroke="var(--ink-muted)" strokeWidth="1.1" strokeDasharray="4 3" markerEnd="url(#chat-return)" />
        <text x="600" y="264" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
          assistantReply | 503 GeminiConfigError
        </text>

        {/* Atomic Transaction Frame */}
        <rect x="275" y="290" width="465" height="60" rx="3" fill="none" stroke="var(--accent)" strokeWidth="1.1" />
        <text x="311" y="305" fill="var(--accent)" fontFamily="var(--font-mono)" fontSize="9.2" fontWeight="600">
          tx [Atomic DB Transaction]
        </text>
        <line x1="301" y1="324" x2="703" y2="324" stroke="var(--ink)" strokeWidth="1.2" markerEnd="url(#chat-solid)" />
        <text x="502" y="318" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="9.2">
          5. INSERT user + assistant msgs · UPDATE updated_at &amp; title
        </text>
        <line x1="705" y1="342" x2="303" y2="342" stroke="var(--ink-muted)" strokeWidth="1.1" strokeDasharray="4 3" markerEnd="url(#chat-return)" />
        <text x="502" y="337" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9">
          committed rows
        </text>

        <line x1="289" y1="376" x2="94" y2="376" stroke="var(--ink-muted)" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#chat-return)" />
        <text x="190" y="370" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.2">
          6. 201 Created (sync msgs)
        </text>
      </svg>
    </div>
  );
}

interface UmlTableSpec {
  x: number;
  y: number;
  w: number;
  name: string;
  columns: { key?: string; name: string; type: string }[];
  indexes?: string[];
}

function UmlClassBox({ table }: { table: UmlTableSpec }) {
  const rowH = 19;
  const headerH = 44;
  const indexH = table.indexes && table.indexes.length > 0 ? 12 + table.indexes.length * 14 : 0;
  const bodyH = table.columns.length * rowH + 14;
  const totalH = headerH + bodyH + indexH;

  return (
    <g>
      <rect
        x={table.x}
        y={table.y}
        width={table.w}
        height={totalH}
        rx="4"
        fill="var(--surface)"
        stroke="var(--ink)"
        strokeWidth="1.3"
      />
      <rect
        x={table.x}
        y={table.y}
        width={table.w}
        height={headerH}
        rx="4"
        fill="var(--surface-subtle)"
        stroke="var(--ink)"
        strokeWidth="1.3"
      />
      <text
        x={table.x + table.w / 2}
        y={table.y + 16}
        textAnchor="middle"
        fill="var(--ink-muted)"
        fontFamily="var(--font-mono)"
        fontSize="9"
      >
        «table»
      </text>
      <text
        x={table.x + table.w / 2}
        y={table.y + 34}
        textAnchor="middle"
        fill="var(--ink)"
        fontFamily="var(--font-mono)"
        fontSize="13"
        fontWeight="600"
      >
        {table.name}
      </text>

      {table.columns.map((col, idx) => {
        const cy = table.y + headerH + 17 + idx * rowH;
        return (
          <g key={col.name}>
            {col.key ? (
              <text
                x={table.x + 12}
                y={cy}
                fill="var(--accent)"
                fontFamily="var(--font-mono)"
                fontSize="9.5"
                fontWeight="600"
              >
                {col.key}
              </text>
            ) : null}
            <text
              x={table.x + 42}
              y={cy}
              fill="var(--ink)"
              fontFamily="var(--font-mono)"
              fontSize="10.5"
            >
              {col.name}
            </text>
            <text
              x={table.x + table.w - 12}
              y={cy}
              textAnchor="end"
              fill="var(--ink-muted)"
              fontFamily="var(--font-mono)"
              fontSize="10"
            >
              {col.type}
            </text>
          </g>
        );
      })}

      {table.indexes && table.indexes.length > 0 && (
        <g>
          <line
            x1={table.x}
            y1={table.y + headerH + bodyH}
            x2={table.x + table.w}
            y2={table.y + headerH + bodyH}
            stroke="var(--hairline)"
            strokeWidth="1"
          />
          {table.indexes.map((ix, idx) => (
            <text
              key={ix}
              x={table.x + 12}
              y={table.y + headerH + bodyH + 15 + idx * 14}
              fill="var(--ink-muted)"
              fontFamily="var(--font-mono)"
              fontSize="8.8"
            >
              idx: {ix}
            </text>
          ))}
        </g>
      )}
    </g>
  );
}

export function DatabaseClassUml() {
  const usersTable: UmlTableSpec = {
    x: 28,
    y: 20,
    w: 290,
    name: "users",
    columns: [
      { key: "PK", name: "id", type: "serial" },
      { key: "UQ", name: "uid", type: "text NOT NULL" },
      { key: "UQ", name: "email", type: "text NOT NULL" },
      { name: "display_name", type: "text NULL" },
      { name: "password_hash", type: "text NULL" },
      { key: "UQ", name: "google_uid", type: "text NULL" },
      { name: "created_at", type: "timestamp" },
    ],
    indexes: ["users_email_unique_idx", "users_google_uid_unique_idx"],
  };

  const sessionsTable: UmlTableSpec = {
    x: 28,
    y: 308,
    w: 290,
    name: "auth_sessions",
    columns: [
      { key: "PK", name: "id", type: "serial" },
      { key: "FK", name: "user_id", type: "integer NOT NULL" },
      { key: "UQ", name: "token_hash", type: "text NOT NULL" },
      { name: "expires_at", type: "timestamp NOT NULL" },
      { name: "created_at", type: "timestamp" },
    ],
    indexes: ["auth_sessions_user_id_idx"],
  };

  const threadsTable: UmlTableSpec = {
    x: 392,
    y: 20,
    w: 266,
    name: "chat_threads",
    columns: [
      { key: "PK", name: "id", type: "serial" },
      { key: "FK", name: "user_id", type: "integer NOT NULL" },
      { name: "title", type: "text NOT NULL" },
      { name: "role_preset", type: "text DEFAULT" },
      { name: "system_instruction", type: "text NOT NULL" },
      { name: "model", type: "text DEFAULT" },
      { name: "created_at", type: "timestamp" },
      { name: "updated_at", type: "timestamp" },
    ],
    indexes: ["chat_threads_user_updated_idx"],
  };

  const messagesTable: UmlTableSpec = {
    x: 734,
    y: 44,
    w: 242,
    name: "chat_messages",
    columns: [
      { key: "PK", name: "id", type: "serial" },
      { key: "FK", name: "thread_id", type: "integer NOT NULL" },
      { name: "sender_role", type: "text NOT NULL" },
      { name: "content", type: "text NOT NULL" },
      { name: "model_used", type: "text NULL" },
      { name: "created_at", type: "timestamp" },
    ],
    indexes: ["chat_messages_thread_id_idx"],
  };

  return (
    <div className="w-full overflow-x-auto rounded-lg border border-[var(--hairline)] bg-[var(--surface)] p-4">
      <svg
        viewBox="0 0 1000 508"
        className="w-full min-w-[760px] h-auto"
        role="img"
        aria-label="UML Class and Entity-Relationship Diagram for SamsMovie Hub PostgreSQL database"
      >
        {/* Relationship: users 1 -> 0..* auth_sessions (vertical: y 251 -> 308) */}
        <line x1="173" y1="251" x2="173" y2="308" stroke="var(--ink)" strokeWidth="1.3" />
        <polygon points="173,251 178,260 173,269 168,260" fill="var(--ink)" />
        <text x="155" y="268" textAnchor="end" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="10" fontWeight="600">
          1
        </text>
        <text x="155" y="301" textAnchor="end" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="10" fontWeight="600">
          0..*
        </text>
        <text x="188" y="284" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="9.2">
          owns · ON DELETE CASCADE
        </text>

        {/* Relationship: users 1 -> 0..* chat_threads */}
        <line x1="318" y1="112" x2="392" y2="112" stroke="var(--ink)" strokeWidth="1.3" />
        <polygon points="318,112 327,107 336,112 327,117" fill="var(--ink)" />
        <text x="328" y="102" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="10" fontWeight="600">
          1
        </text>
        <text x="385" y="102" textAnchor="end" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="10" fontWeight="600">
          0..*
        </text>
        <text x="355" y="129" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="8.8">
          owns
        </text>
        <text x="355" y="141" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="8">
          CASCADE
        </text>

        {/* Relationship: chat_threads 1 -> 0..* chat_messages (76px horizontal gap) */}
        <line x1="658" y1="126" x2="734" y2="126" stroke="var(--ink)" strokeWidth="1.3" />
        <polygon points="658,126 667,121 676,126 667,131" fill="var(--ink)" />
        <text x="668" y="116" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="10" fontWeight="600">
          1
        </text>
        <text x="726" y="116" textAnchor="end" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="10" fontWeight="600">
          0..*
        </text>
        <text x="696" y="143" textAnchor="middle" fill="var(--ink-muted)" fontFamily="var(--font-mono)" fontSize="8.5">
          CASCADE
        </text>

        <UmlClassBox table={usersTable} />
        <UmlClassBox table={sessionsTable} />
        <UmlClassBox table={threadsTable} />
        <UmlClassBox table={messagesTable} />

        {/* Legend bar */}
        <rect x="392" y="308" width="584" height="179" rx="4" fill="var(--surface-subtle)" stroke="var(--hairline)" strokeWidth="1" />
        <text x="414" y="336" fill="var(--accent)" fontFamily="var(--font-sans)" fontSize="11.5" fontWeight="600">
          Schema Notes &amp; Storage Boundaries
        </text>
        <text x="414" y="360" fill="var(--ink)" fontFamily="var(--font-mono)" fontSize="10.2">
          PostgreSQL (Cloud SQL · europe-west2) — Drizzle ORM
        </text>
        <text x="414" y="386" fill="var(--ink-muted)" fontFamily="var(--font-sans)" fontSize="11.2">
          • One unified users row per lowercased email supports Google and password sign-in.
        </text>
        <text x="414" y="408" fill="var(--ink-muted)" fontFamily="var(--font-sans)" fontSize="11.2">
          • Raw session tokens are never stored; only SHA-256 token_hash persists (30-day TTL).
        </text>
        <text x="414" y="430" fill="var(--ink-muted)" fontFamily="var(--font-sans)" fontSize="11.2">
          • Foreign keys enforce cascading deletes from users to sessions, threads, and messages.
        </text>
        <text x="414" y="452" fill="var(--ink-muted)" fontFamily="var(--font-sans)" fontSize="11.2">
          • Watchlists &amp; personal notes stay keyed by canonical users.uid in browser storage.
        </text>
      </svg>
    </div>
  );
}
