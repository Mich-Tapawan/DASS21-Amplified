/* DASS-21 assessment: one question at a time, then an inline results view. */

const QUESTIONS = [
  "I felt that I had nothing to look forward to",
  "I was unable to become enthusiastic about anything",
  "I feel like I am not worth anything as a person",
  "I believe that life is meaningless",
  "I couldn't seem to experience any positive feelings at all",
  "I found it difficult to work up the initiative to do things",
  "I was downhearted and blue",
  "I was aware of dryness of my mouth",
  "I experienced breathing difficulty (e.g. excessively rapid breathing, breathlessness in the absence of physical exertion)",
  "I experienced trembling (e.g. in the hands)",
  "I was worried about situations in which I might panic and make a fool of myself",
  "I felt I was close to panic",
  "I was aware of the action of my heart in the absence of physical exertion (e.g. sense of heart rate increase, heart missing a beat)",
  "I felt scared without any good reason",
  "I found it hard to wind down",
  "I tended to over-react to situations",
  "I felt that I was using a lot of nervous energy",
  "I found myself getting agitated",
  "I found it difficult to relax",
  "I was intolerant of anything that kept me from getting on with what I was doing",
  "I felt that I was rather touchy",
];

const GROUP_SIZE = 7;
const GROUP_NAMES = ["Depression", "Anxiety", "Stress"];

/* Values sent to the backend, with the standard DASS-21 response wording. */
const CHOICES = [
  { value: "Never", gloss: "Did not apply to me at all" },
  { value: "Sometimes", gloss: "Applied to me to some degree, or some of the time" },
  { value: "Often", gloss: "Applied to me a good part of the time" },
  { value: "Very Often", gloss: "Applied to me very much, or most of the time" },
];

/* Upper bound of each band, matching scripts/model.py. Max score is 42. */
const MAX_SCORE = 42;
const BANDS = {
  depression: [9, 13, 20, 27],
  anxiety: [7, 9, 14, 19],
  stress: [14, 18, 25, 33],
};
const BAND_KEYS = ["normal", "mild", "moderate", "severe", "extreme"];
const DEPRESSION_THRESHOLD = 13;

const SEVERITY_RANK = {
  None: 0,
  Normal: 0,
  Mild: 1,
  Moderate: 2,
  Severe: 3,
  "Extremely Severe": 4,
};

const SCALE_BLURBS = {
  depression: {
    Normal: "Within the typical range for low mood and loss of interest.",
    Mild: "You reported some low mood and loss of interest that are worth monitoring.",
    Moderate:
      "Your answers suggest a noticeable level of low mood, low energy, or negative self-view.",
    Severe:
      "Your answers point to substantial depressive symptoms that may be affecting daily life.",
    "Extremely Severe":
      "Your answers indicate very intense depressive symptoms. Professional support is strongly encouraged.",
  },
  anxiety: {
    Normal: "Within the typical range for worry and physical signs of anxiety.",
    Mild: "You reported some worry or physical anxiety signs that are worth keeping an eye on.",
    Moderate:
      "Your answers suggest noticeable anxiety, worry, tension, or bodily symptoms that may be hard to manage alone.",
    Severe:
      "Your answers point to strong anxiety that may be interfering with comfort and daily activities.",
    "Extremely Severe":
      "Your answers indicate very intense anxiety. Speaking with a professional can help you feel safer and more in control.",
  },
  stress: {
    Normal: "Within the typical range for tension and irritability.",
    Mild: "You reported some tension and irritability that are worth monitoring.",
    Moderate:
      "Your answers suggest you have been finding it difficult to relax and may be overreacting to pressure.",
    Severe:
      "Your answers point to high stress and agitation that may be wearing you down.",
    "Extremely Severe":
      "Your answers indicate very high stress. Support can help you recover balance and coping skills.",
  },
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function severityRank(severity) {
  return SEVERITY_RANK[severity] ?? 0;
}

function severityKey(severity) {
  return BAND_KEYS[severityRank(severity)] || "normal";
}

function computeFutureSeverity(score) {
  const n = Number(score);
  if (n <= 9) return "Normal";
  if (n <= 13) return "Mild";
  if (n <= 20) return "Moderate";
  if (n <= 27) return "Severe";
  return "Extremely Severe";
}

function pill(severity) {
  return `<span class="sev-pill sev-pill--${severityKey(severity)}">${escapeHtml(severity)}</span>`;
}

function icon(id) {
  return `<svg class="ico" aria-hidden="true"><use href="#${id}" /></svg>`;
}

/* ---------- Results rendering ---------- */

function bandBarHTML(score, thresholds, severity, label) {
  const edges = [0, ...thresholds.map((t) => t + 0.5), MAX_SCORE];
  const current = severityKey(severity);
  const segs = BAND_KEYS.map((key, i) => {
    const width = ((edges[i + 1] - edges[i]) / MAX_SCORE) * 100;
    const on = key === current ? " is-current" : "";
    return `<span class="band__seg${on}" data-sev="${key}" style="width:${width}%"></span>`;
  }).join("");
  const at = Math.min(Math.max(Number(score) / MAX_SCORE, 0), 1) * 100;
  return `
    <div class="band" role="img" aria-label="${escapeHtml(label)} score ${escapeHtml(score)} out of ${MAX_SCORE}, in the ${escapeHtml(severity)} band">
      <div class="band__track">${segs}</div>
      <span class="band__marker" data-sev="${current}" style="--at:${at}%"></span>
      <div class="band__axis" aria-hidden="true"><span>0</span><span>${MAX_SCORE}</span></div>
    </div>`;
}

function scaleRowsHTML(data) {
  const scales = [
    { label: "Depression", key: "depression", score: data.depression_score, severity: data.depression_severity },
    { label: "Anxiety", key: "anxiety", score: data.anxiety_score, severity: data.anxiety_severity },
    { label: "Stress", key: "stress", score: data.stress_score, severity: data.stress_severity },
  ];
  return scales
    .map(
      ({ label, key, score, severity }) => `
      <li class="scale" data-sev="${severityKey(severity)}">
        <div class="scale__top">
          <h3 class="scale__name">${label}</h3>
          <p class="scale__score"><strong>${escapeHtml(score)}</strong> of ${MAX_SCORE}</p>
          ${pill(severity)}
        </div>
        ${bandBarHTML(score, BANDS[key], severity, label)}
        <p class="scale__blurb">${escapeHtml(SCALE_BLURBS[key][severity] || "")}</p>
      </li>`,
    )
    .join("");
}

function outlookHTML(d) {
  const pct = (Number(d.depression_increase_likelihood) * 100).toFixed(1);
  const mag = Number(d.depression_increase_magnitude);
  const magText = `${mag >= 0 ? "+" : "−"}${Math.abs(mag).toFixed(2)}`;
  const future = (mag + DEPRESSION_THRESHOLD).toFixed(2);
  return `
    <div class="outlook__intro">
      <h2 id="outlook-title" class="results-h2">Depression outlook</h2>
      <p>
        Using your anxiety and stress scores, two statistical models estimate
        how depression scores tend to move for people with similar answers.
      </p>
    </div>
    <dl class="outlook__list">
      <div class="outlook__row">
        <dt>Chance of scoring above the mild range (over ${DEPRESSION_THRESHOLD})</dt>
        <dd>${escapeHtml(pct)}%</dd>
      </div>
      <div class="outlook__row">
        <dt>Distance from the mild cut-off of ${DEPRESSION_THRESHOLD}</dt>
        <dd>${escapeHtml(magText)} <small>points</small></dd>
      </div>
      <div class="outlook__row">
        <dt>Projected depression score</dt>
        <dd>${escapeHtml(future)} ${pill(d.futureSeverity)}</dd>
      </div>
    </dl>
    <p class="outlook__note">
      These are projections from logistic and linear regression models trained
      on survey data. They describe a group trend, not your personal future.
    </p>`;
}

function guidanceHTML(highestRank) {
  let intro;
  let items;
  if (highestRank <= 1) {
    intro = "Your results are in a lower range. To support your wellbeing:";
    items = [
      "Keep regular sleep, meals, and gentle physical activity when possible.",
      "Stay connected with people you trust; isolation can worsen low mood and anxiety.",
      "Use brief grounding or breathing exercises when stress builds.",
      "If small changes persist for two weeks or more, consider speaking with a counselor or GP.",
    ];
  } else if (highestRank === 2) {
    intro = "Your responses suggest moderate distress. Early support can help:";
    items = [
      "Consider booking time with a counselor, GP, or licensed mental health professional.",
      "Talk with a trusted friend, family member, or teacher about how you have been feeling.",
      "Protect sleep and rest, and limit alcohol or stimulants if they make you feel worse.",
      "Read about scoring bands and self-care ideas on the Information page.",
    ];
  } else {
    intro =
      "Your screening shows elevated symptoms. Professional support is strongly encouraged:";
    items = [
      "Contact a licensed therapist, psychologist, psychiatrist, or your local clinical service.",
      "Let a trusted family member or close support person know what you are experiencing.",
      "If you feel unsafe or in immediate danger, use the crisis lines at the top of this page.",
    ];
  }
  return `
    <h2 id="guidance-title" class="results-h2">What you can do next</h2>
    <p class="guidance__intro">${escapeHtml(intro)}</p>
    <ul class="guidance__list">
      ${items.map((t) => `<li>${icon("i-check")}<span>${escapeHtml(t)}</span></li>`).join("")}
    </ul>`;
}

function crisisHTML() {
  return `
    <aside class="crisis" aria-labelledby="crisis-title">
      <h2 id="crisis-title" class="crisis__title">${icon("i-alert")}Talk to someone now</h2>
      <p>
        If you or someone else is in immediate danger, call your local emergency
        number: <strong>117</strong> or <strong>911</strong> in the Philippines,
        <strong>999</strong> in the UK, <strong>911</strong> in the US.
      </p>
      <ul class="crisis__list">
        <li><strong>NCMH Crisis Hotline (PH)</strong> <span><a href="tel:1553">1553</a>, <a href="tel:09178998727">0917-899-8727</a>, <a href="tel:09663514518">0966-351-4518</a></span></li>
        <li><strong>Hopeline Philippines</strong> <span><a href="tel:2919">2919</a>, <a href="tel:09175584673">0917-558-4673</a>, <a href="tel:09188734673">0918-873-4673</a></span></li>
        <li><strong>In Touch Crisis Lines</strong> <span><a href="tel:0288937603">(02) 8893-7603</a>, <a href="tel:09178001123">0917-800-1123</a></span></li>
        <li><strong>988 Lifeline (US)</strong> <span>call or text <a href="tel:988">988</a></span></li>
        <li><strong>Crisis Text Line</strong> <span>text HOME to 741741</span></li>
      </ul>
      <p class="crisis__more">
        Elsewhere, find a local line at
        <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">findahelpline.com</a>,
        or see <a href="/info#crisis">all crisis resources</a>.
      </p>
    </aside>`;
}

/* ---------- Page controller ---------- */

document.addEventListener("DOMContentLoaded", () => {
  const stageQuestions = document.getElementById("stage-questions");
  const stageResults = document.getElementById("stage-results");
  const form = document.getElementById("question-form");
  const countEl = document.getElementById("q-count");
  const textEl = document.getElementById("q-text");
  const optionsEl = document.getElementById("q-options");
  const errorEl = document.getElementById("q-error");
  const backBtn = document.getElementById("q-back");
  const nextBtn = document.getElementById("q-next");
  const nextLabel = nextBtn.querySelector(".btn__label");
  const retakeBtn = document.getElementById("retake");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const answers = new Array(QUESTIONS.length).fill(null);
  let current = 0;
  let submitting = false;

  /* Rail: one button per question, grouped by subscale */
  const railSteps = [];
  document.querySelectorAll(".rail__group").forEach((group, g) => {
    const list = group.querySelector(".rail__steps");
    for (let i = 0; i < GROUP_SIZE; i++) {
      const index = g * GROUP_SIZE + i;
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rail__step";
      btn.addEventListener("click", () => goTo(index));
      li.appendChild(btn);
      list.appendChild(li);
      railSteps.push(btn);
    }
  });

  /* Answer options: built once, re-used for every question */
  const radios = CHOICES.map((choice, i) => {
    const label = document.createElement("label");
    label.className = "option";
    label.innerHTML = `
      <input type="radio" name="answer" value="${escapeHtml(choice.value)}" />
      <span class="option__key" aria-hidden="true">${i + 1}</span>
      <span class="option__text">
        <span class="option__value">${escapeHtml(choice.value)}</span>
        <span class="option__gloss">${escapeHtml(choice.gloss)}</span>
      </span>
      <span class="option__meter" aria-hidden="true">${[1, 2, 3]
        .map((n) => `<i class="${n <= i ? "is-on" : ""}"></i>`)
        .join("")}</span>`;
    optionsEl.appendChild(label);
    return label.querySelector("input");
  });

  function firstUnanswered() {
    const i = answers.indexOf(null);
    return i === -1 ? QUESTIONS.length - 1 : i;
  }

  function updateRail() {
    const reachable = firstUnanswered();
    railSteps.forEach((btn, i) => {
      const done = answers[i] !== null;
      btn.classList.toggle("is-done", done);
      btn.disabled = i > reachable && !done;
      if (i === current) btn.setAttribute("aria-current", "step");
      else btn.removeAttribute("aria-current");
      btn.setAttribute(
        "aria-label",
        `Question ${i + 1}${done ? ", answered" : ""}`,
      );
    });
    document.querySelectorAll(".rail__group").forEach((group, g) => {
      group.classList.toggle(
        "is-active",
        Math.floor(current / GROUP_SIZE) === g,
      );
    });
  }

  function render({ focus = false, animate = true } = {}) {
    const group = GROUP_NAMES[Math.floor(current / GROUP_SIZE)];
    countEl.textContent = `${group}, question ${current + 1} of ${QUESTIONS.length}`;
    textEl.textContent = QUESTIONS[current];
    radios.forEach((r) => {
      r.checked = r.value === answers[current];
    });
    errorEl.hidden = true;
    backBtn.disabled = current === 0;
    const isLast = current === QUESTIONS.length - 1;
    nextLabel.textContent = isLast ? "See my results" : "Next";
    nextBtn.dataset.label = nextLabel.textContent;
    updateRail();

    if (animate && !reduceMotion.matches) {
      form.classList.remove("is-entering");
      void form.offsetWidth;
      form.classList.add("is-entering");
    }
    if (focus) textEl.focus({ preventScroll: true });
  }

  function goTo(index, opts = { focus: true }) {
    current = Math.max(0, Math.min(index, QUESTIONS.length - 1));
    render(opts);
  }

  function showError(message) {
    errorEl.textContent = message;
    errorEl.hidden = false;
  }

  function advance() {
    if (answers[current] === null) {
      showError("Choose an answer to continue.");
      radios[0].focus();
      return;
    }
    if (current < QUESTIONS.length - 1) {
      goTo(current + 1);
    } else {
      const missing = firstUnanswered();
      if (answers[missing] === null) {
        goTo(missing);
        showError("This question still needs an answer.");
        return;
      }
      submit();
    }
  }

  /* Selecting an answer only records it; the Next button moves on. */
  function choose(value) {
    answers[current] = value;
    errorEl.hidden = true;
    updateRail();
  }

  radios.forEach((r) => {
    r.addEventListener("change", () => choose(r.value));
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!submitting) advance();
  });

  backBtn.addEventListener("click", () => {
    if (current > 0) goTo(current - 1);
  });

  document.addEventListener("keydown", (e) => {
    if (stageQuestions.hidden || submitting) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" && document.activeElement.type !== "radio") return;
    const n = Number(e.key);
    if (n >= 1 && n <= CHOICES.length) {
      e.preventDefault();
      radios[n - 1].checked = true;
      radios[n - 1].focus({ preventScroll: true });
      choose(CHOICES[n - 1].value);
    }
  });

  /* ---------- Submit + results ---------- */

  async function submit() {
    submitting = true;
    errorEl.hidden = true;
    setButtonLoading(nextBtn, true, { loadingLabel: "Calculating…" });
    try {
      const res = await fetch("/computeDASS", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dAnswers: answers.slice(0, 7),
          aAnswers: answers.slice(7, 14),
          sAnswers: answers.slice(14, 21),
        }),
      });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data = await res.json();
      await clearButtonLoading(nextBtn, { minDuration: 700 });
      showResults(data);
    } catch (error) {
      console.error("Error computing DASS:", error);
      await clearButtonLoading(nextBtn);
      showError(
        "Your results couldn't be calculated. Check your connection and select See my results again.",
      );
    } finally {
      submitting = false;
    }
  }

  function showResults(raw) {
    const futureScore =
      Number(raw.depression_increase_magnitude) + DEPRESSION_THRESHOLD;
    const data = { ...raw, futureSeverity: computeFutureSeverity(futureScore) };

    const highestRank = Math.max(
      ...[
        data.depression_severity,
        data.anxiety_severity,
        data.stress_severity,
        data.futureSeverity,
      ].map(severityRank),
    );
    const showCrisis =
      highestRank >= 3 ||
      (severityRank(data.depression_severity) >= 2 &&
        Number(data.depression_increase_likelihood) >= 0.5);

    document.getElementById("crisis-slot").innerHTML = showCrisis
      ? crisisHTML()
      : "";
    document.getElementById("scale-list").innerHTML = scaleRowsHTML(data);
    document.getElementById("outlook").innerHTML = outlookHTML(data);
    document.getElementById("guidance").innerHTML = guidanceHTML(highestRank);

    stageQuestions.hidden = true;
    stageResults.hidden = false;
    stageResults.classList.remove("is-revealed");
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() =>
      requestAnimationFrame(() => stageResults.classList.add("is-revealed")),
    );
    document.getElementById("results-title").focus({ preventScroll: true });
  }

  retakeBtn.addEventListener("click", () => {
    answers.fill(null);
    stageResults.hidden = true;
    stageQuestions.hidden = false;
    window.scrollTo({ top: 0 });
    goTo(0);
  });

  render({ animate: false });
});
