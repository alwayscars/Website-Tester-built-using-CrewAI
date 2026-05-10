import { useState, useEffect, useRef } from "react";
import "./App.css";

function Loader({ message }) {
  return (
    <div className="loader-clean">
      <div className="spinner-wrap">
        <div className="spinner"></div>
        <div className="spinner-inner"></div>
      </div>
      <p className="loading-msg">{message}</p>
    </div>
  );
}


/* ────────────────────────────────────────────────────────── */
/* Markdown Helpers */
/* ────────────────────────────────────────────────────────── */

function renderInline(text) {
  const boldSplit = text.split(/(\*\*[^*]+\*\*)/g);

  return boldSplit.map((seg, i) =>
    seg.startsWith("**") && seg.endsWith("**") ? (
      <strong key={i}>{seg.slice(2, -2)}</strong>
    ) : (
      seg
    )
  );
}

function parseTableBlock(lines) {
  const parseRow = (l) =>
    l
      .split("|")
      .slice(1, -1)
      .map((c) => c.trim());

  const headers = parseRow(lines[0]);
  const rows = lines.slice(2).map(parseRow);

  return { headers, rows };
}

function parseTestsFromMarkdown(str) {
  const tests = [];

  const regex =
    /\|\s*(TC-[\w-]+)\s*\|\s*(.+?)\s*\|\s*\*\*(PASS|FAIL)\*\*\s*\|/g;

  let m;

  while ((m = regex.exec(str)) !== null) {
    tests.push({
      name: `${m[1]} — ${m[2].trim()}`,
      passed: m[3] === "PASS",
    });
  }

  return tests;
}

function MarkdownReport({ content }) {
  const lines = content.split("\n");

  const elements = [];

  let tableLines = [];
  let listBuffer = [];
  let listType = null;

  const flushTable = (key) => {
    if (tableLines.length < 2) {
      tableLines = [];
      return;
    }

    const { headers, rows } = parseTableBlock(tableLines);

    elements.push(
      <div key={key} className="md-table-wrap">
        <table className="md-table">
          <thead>
            <tr>
              {headers.map((h, j) => (
                <th key={j}>{renderInline(h)}</th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows.map((row, j) => {
              const hasFail = row.some((c) => c.includes("FAIL"));
              const hasPass = row.some((c) => c.includes("PASS"));

              return (
                <tr
                  key={j}
                  className={
                    hasFail
                      ? "row-fail"
                      : hasPass
                        ? "row-pass"
                        : ""
                  }
                >
                  {row.map((cell, k) => (
                    <td key={k}>{renderInline(cell)}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );

    tableLines = [];
  };

  const flushList = (key) => {
    if (!listBuffer.length) return;

    const Tag = listType === "ol" ? "ol" : "ul";

    elements.push(
      <Tag key={key} className="md-list">
        {listBuffer.map((item, j) => (
          <li key={j}>{renderInline(item)}</li>
        ))}
      </Tag>
    );

    listBuffer = [];
    listType = null;
  };

  lines.forEach((line, i) => {
    const t = line.trim();

    if (t.startsWith("|")) {
      flushList(`list-${i}`);
      tableLines.push(t);
      return;
    }

    if (tableLines.length) flushTable(`table-${i}`);

    const olMatch = t.match(/^(\d+)\.\s+(.*)/);

    if (olMatch) {
      if (listType && listType !== "ol") flushList(`list-${i}`);

      listType = "ol";
      listBuffer.push(olMatch[2]);

      return;
    }

    const ulMatch = t.match(/^[\*\-]\s+(.*)/);

    if (ulMatch) {
      if (listType && listType !== "ul") flushList(`list-${i}`);

      listType = "ul";
      listBuffer.push(ulMatch[1]);

      return;
    }

    if (listBuffer.length) flushList(`list-${i}`);

    if (t.startsWith("# ")) {
      elements.push(
        <h1 key={i} className="md-h1">
          {renderInline(t.slice(2))}
        </h1>
      );
    } else if (t.startsWith("## ")) {
      elements.push(
        <div key={i} className="report-section">
          <h2 className="md-h2">
            {renderInline(t.slice(3))}
          </h2>
        </div>
      );
    } else if (t.startsWith("### ")) {
      elements.push(
        <h3 key={i} className="md-h3">
          {renderInline(t.slice(4))}
        </h3>
      );
    } else if (t === "---") {
      elements.push(<hr key={i} className="md-hr" />);
    } else if (t) {
      elements.push(
        <p key={i} className="md-p">
          {renderInline(t)}
        </p>
      );
    }
  });

  if (tableLines.length) flushTable("table-end");

  if (listBuffer.length) flushList("list-end");

  return <div className="md-report">{elements}</div>;
}

/* ────────────────────────────────────────────────────────── */
/* Results */
/* ────────────────────────────────────────────────────────── */

function Results({ data }) {
  let tests = [];
  let markdownContent = null;

  if (data?.status === "success" && typeof data.result === "string") {
    const str = data.result;

    if (str.includes("|") && /\*\*(PASS|FAIL)\*\*/.test(str)) {
      tests = parseTestsFromMarkdown(str);
      markdownContent = str;
    } else {
      for (const line of str.split("\n")) {
        const m = line.match(/^(PASS|FAIL):\s*(.+)$/i);

        if (m) {
          tests.push({
            name: m[2].trim(),
            passed:
              m[1].toUpperCase() === "PASS",
          });
        }
      }
    }
  } else if (Array.isArray(data)) {
    tests = data;
  } else if (Array.isArray(data?.results)) {
    tests = data.results;
  } else if (Array.isArray(data?.tests)) {
    tests = data.tests;
  }

  const passed = tests.filter((t) => t.passed).length;
  const failed = tests.length - passed;

  const pct = tests.length
    ? Math.round((passed / tests.length) * 100)
    : 0;

  return (
    <div className="results-wrap">
      <div className="results-summary">
        <div className="summary-pill">
          <span className="pill-num pass-num">
            {passed}
          </span>
          <span>Passed</span>
        </div>

        <div className="summary-pill">
          <span className="pill-num">
            {tests.length}
          </span>
          <span>Total</span>
        </div>

        <div className="summary-pill">
          <span className="pill-num fail-num">
            {failed}
          </span>
          <span>Failed</span>
        </div>
      </div>

      <div className="score-bar-wrap">
        <div className="score-bar">
          <div
            className="score-bar-fill"
            style={{ width: `${pct}%` }}
          />
        </div>

        <span className="score-pct">
          {pct}% Pass Rate
        </span>
      </div>

      {markdownContent ? (
        <MarkdownReport content={markdownContent} />
      ) : (
        <div className="test-list">
          {tests.map((t, i) => (
            <div
              key={i}
              className={`test-card ${t.passed
                  ? "card-pass"
                  : "card-fail"
                }`}
            >
              <div className="test-card-header">
                <span className="test-name">
                  {t.name}
                </span>

                <span
                  className={`badge ${t.passed
                      ? "badge-pass"
                      : "badge-fail"
                    }`}
                >
                  {t.passed
                    ? "✔ PASSED"
                    : "✘ FAILED"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ────────────────────────────────────────────────────────── */
/* App */
/* ────────────────────────────────────────────────────────── */

function Typewriter({ words }) {
  const [index, setIndex] = useState(0);
  const [subIndex, setSubIndex] = useState(0);
  const [reverse, setReverse] = useState(false);

  useEffect(() => {
    if (subIndex === words[index].length + 1 && !reverse) {
      setTimeout(() => setReverse(true), 2000);
      return;
    }
    if (subIndex === 0 && reverse) {
      setReverse(false);
      setIndex((prev) => (prev + 1) % words.length);
      return;
    }

    const timeout = setTimeout(() => {
      setSubIndex((prev) => prev + (reverse ? -1 : 1));
    }, Math.max(reverse ? 50 : 100, parseInt(Math.random() * 200)));

    return () => clearTimeout(timeout);
  }, [subIndex, index, reverse]);

  return (
    <span className="typewriter">
      {words[index].substring(0, subIndex)}
      <span className="cursor">|</span>
    </span>
  );
}

export default function App() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const mainRef = useRef(null);

  const taglineWords = [
    "AUDIT SEO PERFORMANCE",
    "REVEAL SECURITY FLAWS",
    "OPTIMIZE USER EXPERIENCE",
    "BRIBING THE CSS GODS",
    "CHASING 1PX GHOSTS",
    "SEARCHING FOR SEMICOLONS",
    "CONVINCING IE TO RETIRE",
    "FIXING 'IT WORKS ON MY MACHINE'"
  ];

  const funnyLoadingMessages = [
    "Recruiting highly trained monkeys...",
    "Searching for that missing semicolon...",
    "Consulting the StackOverflow oracle...",
    "Bribing the browser with cookies...",
    "Chasing down a 1px alignment ghost...",
    "Converting caffeine into bug reports...",
    "Untangling the CSS spaghetti...",
    "Bumping into a 404 in the dark...",
    "Convincing the div to center itself...",
    "Polishing the pixels..."
  ];

  const [loadingMessage, setLoadingMessage] = useState(funnyLoadingMessages[0]);

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!mainRef.current) return;
      const { clientX, clientY } = e;
      const xPct = (clientX / window.innerWidth) * 100;
      const yPct = (clientY / window.innerHeight) * 100;
      
      mainRef.current.style.setProperty('--mouse-x', `${xPct}%`);
      mainRef.current.style.setProperty('--mouse-y', `${yPct}%`);
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  useEffect(() => {
    let interval;
    if (loading) {
      interval = setInterval(() => {
        setLoadingMessage(funnyLoadingMessages[Math.floor(Math.random() * funnyLoadingMessages.length)]);
      }, 2500);
    }
    return () => clearInterval(interval);
  }, [loading]);

  const handleTest = async () => {
    if (!url.trim()) return;

    setLoading(true);
    setResult(null);
    setError(null);
    setLoadingMessage(funnyLoadingMessages[0]);

    try {
      const response = await fetch("http://127.0.0.1:8000/test-website", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ webpage: url.trim() }),
      });

      if (!response.ok) {
        throw new Error("SERVER_GHOST_ENCOUNTERED: The backend is playing hide and seek.");
      }

      const data = await response.json();
      setResult(data);
    } catch (err) {
      setError(
        err.message || "UNEXPECTED_MAGIC: Something went wrong and we blame the interns."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div ref={mainRef} className="app-container">
      <div className="bg-wrap">
        <div className="bg-glow glow-1" />
        <div className="bg-glow glow-2" />
        <div className="mouse-follow" />
        <div className="bg-grid" />
        <div className="grain-overlay" />
        
        {/* Testing Background Layers */}
        {[...Array(10)].map((_, i) => (
          <div key={`trl-${i}`} className={`test-runner-line ${i % 2 === 0 ? 'pass' : 'fail'} trl-${i}`} />
        ))}
        {[...Array(8)].map((_, i) => (
          <div key={`ab-${i}`} className={`assert-badge ${i % 3 === 0 ? 'fail' : 'pass'} ab-${i}`}>
            {i % 3 === 0 ? '✗' : '✓'}
          </div>
        ))}
        {[...Array(6)].map((_, i) => (
          <div key={`pr-${i}`} className={`pulse-ring ${i % 2 === 0 ? 'pass' : 'fail'} pr-${i}`} />
        ))}
        {[...Array(9)].map((_, i) => (
          <div key={`cs-${i}`} className={`code-stream ${i % 3 === 0 ? 'fail' : 'pass'} cs-${i}`} />
        ))}
        
        {[...Array(12)].map((_, i) => (
          <div key={`dp-${i}`} className={`data-particle p-${i}`} />
        ))}

        <div className="status-ticker">
          <div className="ticker-inner">
            {[...Array(20)].map((_, i) => (
              <span key={i} className={i % 4 === 0 ? 'ticker-fail' : 'ticker-pass'}>
                {i % 4 === 0 ? 'CSS_IS_HARD' : 'NO_BUGS_FOUND_YET'} • {Math.random().toString(16).slice(2, 8).toUpperCase()}
              </span>
            ))}
          </div>
        </div>
      </div>

      <main className="app-main">
        <div className="tech-decor decor-tl">+</div>
        <div className="tech-decor decor-tr">+</div>
        <div className="tech-decor decor-bl">+</div>
        <div className="tech-decor decor-br">+</div>

        <header className="app-header">
          <div className="logo-wrap">
            <div className="logo-ring">
              <span className="logo-icon">🔬</span>
            </div>
            <h1 className="logo-text">
              Website<span className="logo-accent">Tester</span>
            </h1>
          </div>
          <div className="tagline-wrap">
            <p className="tagline">
              <Typewriter words={taglineWords} />
            </p>
          </div>
        </header>

        <div className="input-card">
          <div className="input-row">
            <span className="input-prefix">🌐</span>
            <input
              className="url-input"
              type="url"
              placeholder="https://your-website.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleTest()}
              disabled={loading}
            />
            <button
              className="run-btn"
              onClick={handleTest}
              disabled={loading || !url.trim()}
            >
              {loading ? "Panic Mode..." : "Run Audit"}
            </button>
          </div>
          <p className="input-hint">Enter a full URL (or a prayer if you're using Safari)</p>
        </div>

      {loading && <Loader message={loadingMessage} />}

      {error && (
        <div className="error-card">
          <span>⚠️</span>
          <span>{error}</span>
        </div>
      )}

      {result && !loading && (
        <Results data={result} />
      )}

      {!loading &&
        !result &&
        !error && (
          <div className="empty-state">
            <div className="empty-icon-wrap">
              <span className="empty-icon">
                🕵️
              </span>
            </div>

            <p>
              Enter a website URL and run a
              full automated audit report
            </p>
          </div>
        )}
      </main>
    </div>
  );
}