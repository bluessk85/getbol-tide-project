const state = {
  time: 6,
  lunarAge: 0
};

const LUNAR_MONTH = 29.53;
const SOLAR_TIDE_RATIO = 0.46;
const TWO_PI = Math.PI * 2;

const canvas = document.querySelector("#tideCanvas");
const ctx = canvas.getContext("2d");
const timeSlider = document.querySelector("#timeSlider");
const moonSlider = document.querySelector("#moonSlider");
const timeOutput = document.querySelector("#timeOutput");
const moonOutput = document.querySelector("#moonOutput");
const tideState = document.querySelector("#tideState");
const waterReadout = document.querySelector("#waterReadout");
const alignmentReadout = document.querySelector("#alignmentReadout");
const conceptText = document.querySelector("#conceptText");
const toast = document.querySelector("#toast");

function formatTime(value) {
  const hour = Math.floor(value);
  const minute = Math.round((value - hour) * 60);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function normalizeAngle(angle) {
  return ((angle % TWO_PI) + TWO_PI) % TWO_PI;
}

function getMoonAngle() {
  return normalizeAngle((state.lunarAge / LUNAR_MONTH) * TWO_PI);
}

function getObserverAngle(time = state.time) {
  return normalizeAngle(((time - 12) / 24) * TWO_PI);
}

function getPhaseName() {
  const age = state.lunarAge;
  if (age < 2.2 || age > 27.3) return "삭";
  if (age >= 5.2 && age <= 9.8) return "상현";
  if (age >= 12.4 && age <= 17.1) return "보름";
  if (age >= 19.9 && age <= 24.5) return "하현";
  if (age < 7.4) return "초승달";
  if (age < 14.8) return "상현 이후";
  if (age < 22.1) return "하현 전";
  return "그믐달";
}

function getAlignmentInfo() {
  const moonAngle = getMoonAngle();
  const alignment = Math.cos(2 * moonAngle);
  if (alignment > 0.62) {
    return {
      label: "사리: 조차 큼",
      short: "사리",
      description: "달, 지구, 태양이 거의 한 줄에 놓이면 달과 태양의 조석 효과가 보태져 조차가 커집니다."
    };
  }
  if (alignment < -0.62) {
    return {
      label: "조금: 조차 작음",
      short: "조금",
      description: "달과 태양이 지구에서 보아 직각에 가까우면 두 효과가 서로 일부 줄어들어 조차가 작아집니다."
    };
  }
  return {
    label: "중간 조차",
    short: "중간",
    description: "달과 태양의 방향이 완전히 한 줄도, 직각도 아니어서 조차가 중간 정도입니다."
  };
}

function getTideAt(time = state.time) {
  const moonAngle = getMoonAngle();
  const sunAngle = 0;
  const observerAngle = getObserverAngle(time);
  const lunar = Math.cos(2 * (observerAngle - moonAngle));
  const solar = SOLAR_TIDE_RATIO * Math.cos(2 * (observerAngle - sunAngle));
  const total = lunar + solar;
  const normalized = total / (1 + SOLAR_TIDE_RATIO);
  const level = Math.max(0.1, Math.min(0.9, 0.5 + normalized * 0.36));

  const vectorX = Math.cos(2 * moonAngle) + SOLAR_TIDE_RATIO * Math.cos(2 * sunAngle);
  const vectorY = Math.sin(2 * moonAngle) + SOLAR_TIDE_RATIO * Math.sin(2 * sunAngle);
  const bulgeAngle = Math.atan2(vectorY, vectorX) / 2;
  const bulgeStrength = Math.sqrt(vectorX * vectorX + vectorY * vectorY) / (1 + SOLAR_TIDE_RATIO);

  return {
    moonAngle,
    observerAngle,
    normalized,
    level,
    bulgeAngle,
    bulgeStrength
  };
}

function classifyTide() {
  const now = getTideAt(state.time);
  if (now.normalized > 0.68) return "만조에 가까움";
  if (now.normalized < -0.68) return "간조에 가까움";
  const next = getTideAt(state.time + 0.25);
  return next.level > now.level ? "밀물: 물이 들어오는 중" : "썰물: 물이 빠지는 중";
}

function fillRoundRect(x, y, width, height, radius, fillStyle) {
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
  ctx.fill();
}

function drawLabel(text, x, y, options = {}) {
  const fontSize = options.fontSize || 16;
  ctx.save();
  ctx.font = `${options.weight || 700} ${fontSize}px Malgun Gothic, sans-serif`;
  ctx.textAlign = options.align || "center";
  ctx.textBaseline = "middle";
  const metrics = ctx.measureText(text);
  if (options.box !== false) {
    const paddingX = 8;
    const paddingY = 5;
    const left = ctx.textAlign === "center" ? x - metrics.width / 2 - paddingX : x - paddingX;
    fillRoundRect(left, y - fontSize / 2 - paddingY, metrics.width + paddingX * 2, fontSize + paddingY * 2, 7, "rgba(255, 255, 255, 0.88)");
  }
  ctx.fillStyle = options.color || "#172124";
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawSpace(width, spaceHeight, tide) {
  const gradient = ctx.createLinearGradient(0, 0, width, spaceHeight);
  gradient.addColorStop(0, "#101829");
  gradient.addColorStop(0.65, "#15283b");
  gradient.addColorStop(1, "#203f4c");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, spaceHeight);

  ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
  for (let i = 0; i < 55; i += 1) {
    const x = (i * 73) % width;
    const y = (i * 41) % spaceHeight;
    const r = i % 7 === 0 ? 1.7 : 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TWO_PI);
    ctx.fill();
  }

  const earthX = width * 0.42;
  const earthY = spaceHeight * 0.53;
  const earthR = Math.max(34, Math.min(width, spaceHeight) * 0.11);
  const orbitR = Math.max(82, Math.min(width * 0.27, spaceHeight * 0.34));
  const sunX = width * 0.87;
  const sunY = earthY;
  const moonX = earthX + Math.cos(tide.moonAngle) * orbitR;
  const moonY = earthY + Math.sin(tide.moonAngle) * orbitR;

  ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(earthX, earthY, orbitR, 0, TWO_PI);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = "rgba(241, 184, 75, 0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(earthX, earthY);
  ctx.lineTo(sunX, sunY);
  ctx.stroke();

  ctx.strokeStyle = "rgba(247, 244, 237, 0.6)";
  ctx.beginPath();
  ctx.moveTo(earthX, earthY);
  ctx.lineTo(moonX, moonY);
  ctx.stroke();

  ctx.save();
  ctx.translate(earthX, earthY);
  ctx.rotate(tide.bulgeAngle);
  ctx.fillStyle = "rgba(75, 176, 211, 0.48)";
  ctx.beginPath();
  ctx.ellipse(0, 0, earthR * (1.75 + tide.bulgeStrength * 0.42), earthR * 1.2, 0, 0, TWO_PI);
  ctx.fill();
  ctx.restore();

  const earthOcean = ctx.createRadialGradient(earthX - earthR * 0.4, earthY - earthR * 0.5, earthR * 0.2, earthX, earthY, earthR);
  earthOcean.addColorStop(0, "#58b7d6");
  earthOcean.addColorStop(1, "#1f7a8c");
  ctx.fillStyle = earthOcean;
  ctx.beginPath();
  ctx.arc(earthX, earthY, earthR, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = "#4f8f52";
  ctx.beginPath();
  ctx.ellipse(earthX - earthR * 0.28, earthY - earthR * 0.08, earthR * 0.34, earthR * 0.22, -0.4, 0, TWO_PI);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(earthX + earthR * 0.28, earthY + earthR * 0.18, earthR * 0.28, earthR * 0.18, 0.55, 0, TWO_PI);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.74)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(earthX, earthY, earthR, 0, TWO_PI);
  ctx.stroke();

  const observerX = earthX + Math.cos(tide.observerAngle) * earthR * 1.13;
  const observerY = earthY + Math.sin(tide.observerAngle) * earthR * 1.13;
  ctx.fillStyle = "#d65f45";
  ctx.beginPath();
  ctx.arc(observerX, observerY, Math.max(5, earthR * 0.11), 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = "#f1b84b";
  ctx.beginPath();
  ctx.arc(sunX, sunY, Math.max(30, earthR * 0.62), 0, TWO_PI);
  ctx.fill();
  ctx.strokeStyle = "rgba(241, 184, 75, 0.5)";
  for (let i = 0; i < 14; i += 1) {
    const angle = (i / 14) * TWO_PI;
    ctx.beginPath();
    ctx.moveTo(sunX + Math.cos(angle) * earthR * 0.78, sunY + Math.sin(angle) * earthR * 0.78);
    ctx.lineTo(sunX + Math.cos(angle) * earthR * 1.02, sunY + Math.sin(angle) * earthR * 1.02);
    ctx.stroke();
  }

  ctx.fillStyle = "#f7f4ed";
  ctx.beginPath();
  ctx.arc(moonX, moonY, Math.max(17, earthR * 0.34), 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = "rgba(31, 122, 140, 0.2)";
  ctx.beginPath();
  ctx.arc(moonX + earthR * 0.12, moonY - earthR * 0.06, Math.max(14, earthR * 0.28), 0, TWO_PI);
  ctx.fill();

  drawLabel("태양", sunX, sunY + earthR * 1.28, { fontSize: Math.max(13, width * 0.018) });
  drawLabel("지구", earthX, earthY + earthR * 1.45, { fontSize: Math.max(13, width * 0.018) });
  drawLabel(`달: ${getPhaseName()}`, moonX, moonY - earthR * 0.68, { fontSize: Math.max(12, width * 0.016) });
  drawLabel("우리 해안", observerX, observerY - earthR * 0.42, { fontSize: Math.max(12, width * 0.015) });
  drawLabel("조석 팽대부", earthX, earthY - earthR * 1.45, { fontSize: Math.max(12, width * 0.015) });

  ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
  ctx.font = `700 ${Math.max(15, width * 0.02)}px Malgun Gothic, sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText("우주에서 본 개념 모형", width * 0.04, spaceHeight * 0.12);
}

function drawCoast(width, height, spaceHeight, tide) {
  const coastTop = spaceHeight;
  const coastH = height - spaceHeight;
  ctx.fillStyle = "#f7f4ed";
  ctx.fillRect(0, coastTop, width, coastH);

  const mudTop = coastTop + coastH * 0.56;
  const waterTop = coastTop + coastH * (0.8 - tide.level * 0.48);
  const isSmallCanvas = width < 520;

  const mud = ctx.createLinearGradient(0, mudTop, 0, height);
  mud.addColorStop(0, "#b78a5d");
  mud.addColorStop(1, "#765032");
  ctx.fillStyle = mud;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, mudTop);
  ctx.bezierCurveTo(width * 0.2, mudTop - 14, width * 0.34, mudTop + 24, width * 0.54, mudTop + 4);
  ctx.bezierCurveTo(width * 0.72, mudTop - 16, width * 0.84, mudTop + 22, width, mudTop);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const y = mudTop + coastH * (0.08 + i * 0.1);
    ctx.beginPath();
    ctx.moveTo(width * 0.05, y);
    ctx.bezierCurveTo(width * 0.24, y - 16, width * 0.38, y + 18, width * 0.56, y);
    ctx.bezierCurveTo(width * 0.72, y - 14, width * 0.83, y + 12, width * 0.96, y - 2);
    ctx.stroke();
  }

  const water = ctx.createLinearGradient(0, waterTop, 0, height);
  water.addColorStop(0, "rgba(61, 155, 184, 0.86)");
  water.addColorStop(1, "rgba(15, 76, 92, 0.94)");
  ctx.fillStyle = water;
  ctx.beginPath();
  ctx.moveTo(0, waterTop);
  for (let x = 0; x <= width; x += width / 18) {
    ctx.lineTo(x, waterTop + Math.sin((x / width) * Math.PI * 4 + state.time) * 6);
  }
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.76)";
  ctx.beginPath();
  for (let x = 0; x <= width; x += width / 24) {
    const y = waterTop + Math.sin((x / width) * Math.PI * 5 + state.time * 1.3) * 5;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.fillStyle = "#172124";
  ctx.font = `700 ${Math.max(13, width * 0.018)}px Malgun Gothic, sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(isSmallCanvas ? "우리 해안 결과" : "우리 해안에서 보이는 결과", width * 0.04, coastTop + coastH * 0.16);
  if (!isSmallCanvas) {
    ctx.font = `${Math.max(12, width * 0.015)}px Malgun Gothic, sans-serif`;
    ctx.fillText("우주 모형의 힘이 해안의 물 높이 변화로 나타납니다.", width * 0.04, coastTop + coastH * 0.3);
  }

  const rulerX = width * 0.86;
  ctx.strokeStyle = "#172124";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rulerX, coastTop + coastH * 0.22);
  ctx.lineTo(rulerX, coastTop + coastH * 0.84);
  ctx.stroke();
  ctx.fillStyle = "#172124";
  ctx.fillRect(rulerX - 7, waterTop - 2, 14, 4);
  drawLabel(`${Math.round(tide.level * 100)}%`, rulerX, waterTop - 18, { fontSize: Math.max(12, width * 0.015) });
}

function draw() {
  const scale = window.devicePixelRatio || 1;
  const width = canvas.width / scale;
  const height = canvas.height / scale;
  const tide = getTideAt();
  const spaceHeight = height * 0.66;
  ctx.clearRect(0, 0, width, height);
  drawSpace(width, spaceHeight, tide);
  drawCoast(width, height, spaceHeight, tide);
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * scale);
  canvas.height = Math.round(rect.width * 9 / 16 * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  draw();
}

function updateReadouts() {
  const tide = getTideAt();
  const alignment = getAlignmentInfo();
  timeOutput.textContent = formatTime(state.time);
  moonOutput.textContent = `${getPhaseName()} ${state.lunarAge.toFixed(1)}일`;
  tideState.textContent = classifyTide();
  waterReadout.textContent = `${Math.round(tide.level * 100)}%`;
  alignmentReadout.textContent = alignment.label;
  conceptText.textContent = `달의 조석 효과를 1.00으로 보면 태양의 조석 효과는 약 ${SOLAR_TIDE_RATIO}입니다. ${alignment.description}`;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.setTimeout(() => toast.classList.remove("is-visible"), 1600);
}

function saveInputs() {
  document.querySelectorAll("[data-save]").forEach((field) => {
    const key = `getbol-project:${field.id}`;
    const saved = localStorage.getItem(key);
    if (saved !== null) field.value = saved;
    field.addEventListener("input", () => localStorage.setItem(key, field.value));
  });
}

function attachCopyButtons() {
  document.querySelectorAll("[data-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      const target = document.getElementById(button.dataset.copy);
      const text = target.value;
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        target.select();
        document.execCommand("copy");
        target.blur();
      }
      showToast("프롬프트를 복사했습니다.");
    });
  });
}

function attachControls() {
  timeSlider.addEventListener("input", () => {
    state.time = Number(timeSlider.value);
    updateReadouts();
    draw();
  });

  moonSlider.addEventListener("input", () => {
    state.lunarAge = Number(moonSlider.value);
    updateReadouts();
    draw();
  });

  document.querySelectorAll("[data-phase]").forEach((button) => {
    button.addEventListener("click", () => {
      state.lunarAge = Number(button.dataset.phase);
      moonSlider.value = String(state.lunarAge);
      updateReadouts();
      draw();
    });
  });

  const clearSaved = document.querySelector("#clearSaved");
  if (clearSaved) {
    clearSaved.addEventListener("click", () => {
      document.querySelectorAll("[data-save]").forEach((field) => {
        localStorage.removeItem(`getbol-project:${field.id}`);
        field.value = "";
      });
      showToast("이 브라우저의 입력 기록을 지웠습니다.");
    });
  }
}

const resizeObserver = new ResizeObserver(resizeCanvas);
resizeObserver.observe(canvas);
saveInputs();
attachCopyButtons();
attachControls();
updateReadouts();
resizeCanvas();
