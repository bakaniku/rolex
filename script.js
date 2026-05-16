const MISTAKES_STORAGE_KEY = "rolex-reference-quiz-mistakes";

const state = {
  watches: [],
  order: [],
  index: 0,
  score: 0,
  streak: 0,
  answered: false,
  currentQuestionRecorded: false,
  mistakes: loadMistakes(),
};

const els = {
  imageInput: document.querySelector("#imageInput"),
  setupMessage: document.querySelector("#setupMessage"),
  setupPanel: document.querySelector("#setupPanel"),
  gamePanel: document.querySelector("#gamePanel"),
  finishedPanel: document.querySelector("#finishedPanel"),
  watchImage: document.querySelector("#watchImage"),
  answerForm: document.querySelector("#answerForm"),
  answerInput: document.querySelector("#answerInput"),
  feedback: document.querySelector("#feedback"),
  score: document.querySelector("#score"),
  progress: document.querySelector("#progress"),
  streak: document.querySelector("#streak"),
  finalScore: document.querySelector("#finalScore"),
  mistakeCount: document.querySelector("#mistakeCount"),
  mistakeList: document.querySelector("#mistakeList"),
  finishMistakeCount: document.querySelector("#finishMistakeCount"),
  finishMistakeList: document.querySelector("#finishMistakeList"),
  skipButton: document.querySelector("#skipButton"),
  revealButton: document.querySelector("#revealButton"),
  restartButton: document.querySelector("#restartButton"),
  playAgainButton: document.querySelector("#playAgainButton"),
  clearMistakesButton: document.querySelector("#clearMistakesButton"),
  finishClearMistakesButton: document.querySelector("#finishClearMistakesButton"),
};

els.imageInput.addEventListener("change", handleImagesSelected);
els.answerForm.addEventListener("submit", handleSubmit);
els.skipButton.addEventListener("click", skipQuestion);
els.revealButton.addEventListener("click", revealAnswer);
els.restartButton.addEventListener("click", restart);
els.playAgainButton.addEventListener("click", restart);
els.clearMistakesButton.addEventListener("click", clearMistakes);
els.finishClearMistakesButton.addEventListener("click", clearMistakes);

renderMistakes();
loadHostedImages();

async function loadHostedImages() {
  try {
    const response = await fetch("images/manifest.json", { cache: "no-store" });
    if (!response.ok) return;

    const filenames = await response.json();
    const watches = filenames.map(createHostedWatch).filter(Boolean);

    if (watches.length === 0) return;

    state.watches.forEach((watch) => {
      if (watch.url.startsWith("blob:")) URL.revokeObjectURL(watch.url);
    });
    state.watches = watches;
    restart();
  } catch {
    els.setupMessage.textContent =
      "找不到線上題庫。請確認圖片放在 images/，並且 images/manifest.json 有列出圖片檔名。";
  }
}

function handleImagesSelected(event) {
  const files = Array.from(event.target.files).filter((file) => file.type.startsWith("image/"));

  state.watches.forEach((watch) => {
    if (watch.url.startsWith("blob:")) URL.revokeObjectURL(watch.url);
  });
  state.watches = files
    .map((file) => {
      const filename = file.name.replace(/\.[^.]+$/, "");
      const answer = extractReference(filename);

      if (!answer) return null;

      return {
        answer,
        displayAnswer: answer,
        filename,
        url: URL.createObjectURL(file),
      };
    })
    .filter(Boolean);

  if (state.watches.length === 0) {
    setFeedback("沒有讀到可用圖片，請確認檔名中的數字總數剛好是 6 個。", "wrong");
    return;
  }

  restart();
}

function createHostedWatch(filename) {
  const answer = extractReference(filename);

  if (!answer) return null;

  return {
    answer,
    displayAnswer: answer,
    filename,
    url: `images/${encodeURIComponent(filename)}`,
  };
}

function restart() {
  state.order = shuffle([...state.watches.keys()]);
  state.index = 0;
  state.score = 0;
  state.streak = 0;
  state.answered = false;
  state.currentQuestionRecorded = false;

  els.setupPanel.hidden = true;
  els.finishedPanel.hidden = true;
  els.gamePanel.hidden = false;

  showQuestion();
  updateStats();
}

function showQuestion() {
  if (state.index >= state.order.length) {
    finishGame();
    return;
  }

  const watch = currentWatch();
  state.answered = false;
  state.currentQuestionRecorded = false;
  els.watchImage.src = watch.url;
  els.answerInput.value = "";
  els.answerInput.disabled = false;
  els.answerInput.focus();
  setFeedback("", "");
  updateStats();
}

function handleSubmit(event) {
  event.preventDefault();

  if (state.answered) {
    nextQuestion(true);
    return;
  }

  const guess = normalizeGuess(els.answerInput.value);
  if (!guess) {
    setFeedback("請輸入 6 位數字。", "wrong");
    return;
  }

  if (guess.length !== 6) {
    setFeedback("型號需要剛好 6 位數字。", "wrong");
    return;
  }

  const watch = currentWatch();
  if (guess === watch.answer) {
    state.score += 1;
    state.streak += 1;
    state.answered = true;
    els.answerInput.disabled = true;
    setFeedback("答對了。按 Enter 進入下一題。", "correct");
    updateStats();
    return;
  }

  state.streak = 0;
  recordMistake(watch);
  setFeedback("不對，再試一次。", "wrong");
  updateStats();
}

function revealAnswer() {
  if (state.index >= state.order.length) return;

  state.streak = 0;
  state.answered = true;
  els.answerInput.disabled = true;
  recordMistake(currentWatch());
  setFeedback(`答案是 ${currentWatch().displayAnswer}`, "wrong");
  updateStats();
}

function skipQuestion() {
  if (state.index >= state.order.length) return;

  state.streak = 0;
  recordMistake(currentWatch());
  nextQuestion(false);
}

function nextQuestion(markAnswered) {
  if (!markAnswered) {
    state.streak = 0;
  }

  state.index += 1;
  showQuestion();
}

function finishGame() {
  els.gamePanel.hidden = true;
  els.finishedPanel.hidden = false;
  els.finalScore.textContent = `共 ${state.watches.length} 題，答對 ${state.score} 題。`;
  updateStats();
  renderMistakes();
}

function currentWatch() {
  return state.watches[state.order[state.index]];
}

function extractReference(value) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 6 ? digits : "";
}

function normalizeGuess(value) {
  return value.replace(/\D/g, "").slice(0, 6);
}

function setFeedback(message, status) {
  els.feedback.textContent = message;
  els.feedback.className = `feedback ${status}`.trim();
}

function updateStats() {
  els.score.textContent = state.score;
  els.progress.textContent = `${Math.min(state.index + 1, state.watches.length)} / ${state.watches.length}`;
  els.streak.textContent = state.streak;
  renderMistakes();
}

function recordMistake(watch) {
  if (!watch || state.currentQuestionRecorded) return;

  const existing = state.mistakes.find((mistake) => mistake.answer === watch.answer);
  if (existing) {
    existing.count += 1;
    existing.filename = watch.filename;
  } else {
    state.mistakes.push({
      answer: watch.answer,
      filename: watch.filename,
      count: 1,
    });
  }

  state.currentQuestionRecorded = true;
  saveMistakes();
  renderMistakes();
}

function clearMistakes() {
  state.mistakes = [];
  state.currentQuestionRecorded = false;
  saveMistakes();
  renderMistakes();
}

function renderMistakes() {
  const sortedMistakes = [...state.mistakes].sort((a, b) => a.answer.localeCompare(b.answer));
  const count = sortedMistakes.length.toString();

  els.mistakeCount.textContent = count;
  els.finishMistakeCount.textContent = count;
  renderMistakeList(els.mistakeList, sortedMistakes);
  renderMistakeList(els.finishMistakeList, sortedMistakes);
}

function renderMistakeList(listElement, mistakes) {
  listElement.replaceChildren();

  if (mistakes.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "empty";
    emptyItem.textContent = "目前沒有錯題";
    listElement.append(emptyItem);
    return;
  }

  for (const mistake of mistakes) {
    const item = document.createElement("li");
    const answer = document.createElement("strong");
    const meta = document.createElement("span");

    answer.textContent = mistake.answer;
    meta.textContent = `錯 ${mistake.count} 次`;
    item.title = mistake.filename;
    item.append(answer, meta);
    listElement.append(item);
  }
}

function loadMistakes() {
  try {
    const savedMistakes = JSON.parse(localStorage.getItem(MISTAKES_STORAGE_KEY) || "[]");
    if (!Array.isArray(savedMistakes)) return [];

    return savedMistakes
      .filter((mistake) => mistake && /^\d{6}$/.test(mistake.answer))
      .map((mistake) => ({
        answer: mistake.answer,
        filename: mistake.filename || mistake.answer,
        count: Number.isFinite(mistake.count) && mistake.count > 0 ? mistake.count : 1,
      }));
  } catch {
    return [];
  }
}

function saveMistakes() {
  localStorage.setItem(MISTAKES_STORAGE_KEY, JSON.stringify(state.mistakes));
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
