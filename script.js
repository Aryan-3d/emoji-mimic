// Teachable Machine uses the tmImage helper from the CDN script in index.html.

const MODEL_CANDIDATES = [
  { model: "./model.json", metadata: "./metadata.json" },
  { model: "./model/model.json", metadata: "./model/metadata.json" },
];

const EMOJI_MAP = {
  neutral: { emoji: "😐", label: "Neutral" },
  "thumbs up": { emoji: "👍", label: "Thumbs Up" },
  "thumbs down": { emoji: "👎", label: "Thumbs Down" },
};

const webcamContainer = document.getElementById("webcam-container");
const startButton = document.getElementById("start-button");
const stopButton = document.getElementById("stop-button");
const loadingIndicator = document.getElementById("loading-indicator");
const emojiElement = document.getElementById("emoji");
const predictionLabel = document.getElementById("prediction-label");
const confidenceElement = document.getElementById("confidence");
const errorMessage = document.getElementById("error-message");
const statusIndicator = document.getElementById("status-indicator");
const floatingDecor = document.querySelectorAll(".floating-decor-item");

let model;
let webcam;
let animationFrameId;
let isRunning = false;

function updateFloatingDecor(x, y) {
  const normalizedX = (x - window.innerWidth / 2) / window.innerWidth;
  const normalizedY = (y - window.innerHeight / 2) / window.innerHeight;

  floatingDecor.forEach((element, index) => {
    const depth = 12 + index * 6;
    element.style.setProperty("--parallax-x", `${normalizedX * depth}px`);
    element.style.setProperty("--parallax-y", `${normalizedY * depth}px`);
  });
}

function setStatus(type, text) {
  statusIndicator.classList.remove("idle", "active", "error");
  statusIndicator.classList.add(type);
  statusIndicator.textContent = text;
}

function setLoading(visible) {
  loadingIndicator.classList.toggle("hidden", !visible);
}

function setRunningState(isActive) {
  startButton.disabled = isActive;
  stopButton.disabled = !isActive;
  startButton.textContent = isActive ? "Camera Running" : "Start Camera";
}

function setError(message) {
  errorMessage.textContent = message;
  if (message) {
    setStatus("error", "Camera Error");
  }
}

function updateEmoji(prediction) {
  const normalizedClassName = String(prediction.className || "").trim().toLowerCase();
  const bestMatch = EMOJI_MAP[normalizedClassName] || EMOJI_MAP.neutral;
  const confidence = Math.round(prediction.probability * 100);

  emojiElement.textContent = bestMatch.emoji;
  predictionLabel.textContent = bestMatch.label;
  confidenceElement.textContent = `Confidence: ${confidence}%`;
}

async function loadModel() {
  if (model) {
    return model;
  }

  let lastError;

  for (const candidate of MODEL_CANDIDATES) {
    try {
      model = await tmImage.load(candidate.model, candidate.metadata);
      return model;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error("Unable to load the Teachable Machine image model.");
}

async function predictLoop() {
  if (!webcam || !model || !isRunning) {
    return;
  }

  webcam.update();
  const predictions = await model.predict(webcam.canvas);

  predictions.sort((a, b) => b.probability - a.probability);
  updateEmoji(predictions[0]);

  animationFrameId = window.requestAnimationFrame(predictLoop);
}

async function startCamera() {
  if (isRunning) {
    return;
  }

  setRunningState(false);
  setError("");
  setStatus("idle", "Loading...");
  setLoading(true);

  try {
    await loadModel();

    // The webcam settings are tuned for a good balance between quality and speed.
    webcam = new tmImage.Webcam(400, 400, true);
    await webcam.setup();
    await webcam.play();

    webcamContainer.innerHTML = "";
    webcamContainer.appendChild(webcam.canvas);

    isRunning = true;
    setLoading(false);
    setStatus("active", "Live");
    setRunningState(true);

    animationFrameId = window.requestAnimationFrame(predictLoop);
  } catch (error) {
    console.error(error);
    setLoading(false);
    setRunningState(false);
    setStatus("error", "Setup Failed");

    if (String(error).includes("Permission")) {
      setError("Camera permission was blocked. Please allow webcam access and try again.");
    } else {
      setError("Unable to start the camera or load the model. Check the model path and refresh the page.");
    }
  }
}

function stopCamera() {
  if (!isRunning) {
    return;
  }

  isRunning = false;

  if (animationFrameId) {
    window.cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }

  if (webcam && typeof webcam.stop === "function") {
    webcam.stop();
  }

  webcamContainer.innerHTML = "";
  setLoading(true);
  setStatus("idle", "Ready");
  setRunningState(false);
  setError("");
  emojiElement.textContent = "😐";
  predictionLabel.textContent = "Neutral";
  confidenceElement.textContent = "Confidence: 0%";
}

startButton.addEventListener("click", startCamera);
stopButton.addEventListener("click", stopCamera);

window.addEventListener("pointermove", (event) => {
  updateFloatingDecor(event.clientX, event.clientY);
});

window.addEventListener("pointerleave", () => {
  updateFloatingDecor(window.innerWidth / 2, window.innerHeight / 2);
});

window.addEventListener("beforeunload", () => {
  if (animationFrameId) {
    window.cancelAnimationFrame(animationFrameId);
  }
});

setLoading(true);
setStatus("idle", "Ready");