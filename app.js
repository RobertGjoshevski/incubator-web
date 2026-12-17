const EGGS = [
  { key: "EGG_CHICKEN", file: "chicken", turn: 240 },
  { key: "EGG_DUCK", file: "duck", turn: 240 },
  { key: "EGG_GOOSE", file: "goose", turn: 240 },
  { key: "EGG_QUAIL", file: "quail", turn: 180 },
  { key: "EGG_TURKEY", file: "turkey", turn: 240 },
  { key: "EGG_MUSCOVY", file: "muscovy", turn: 240 },
  { key: "EGG_GUINEA", file: "guinea", turn: 240 },
  { key: "EGG_PHEASANT", file: "pheasant", turn: 180 },
  { key: "EGG_PEAFOWL", file: "peafowl", turn: 240 },
  { key: "EGG_CUSTOM", file: "custom", turn: 240 }
];

const ALARMS = [
  "",
  "ALARM_SENSOR",
  "ALARM_RTC",
  "ALARM_OVER_TEMP",
  "ALARM_STORAGE",
  "ALARM_OVERLOAD",
  "ALARM_UNDERCURRENT"
];

function t(key, vars) {
  return window.I18n.t(key, vars);
}

function setStatus(el, message) {
  if (!el) return;
  if (message && message.key) {
    el.dataset.msgKey = message.key;
    el.dataset.msgVars = message.vars ? JSON.stringify(message.vars) : "";
    el.textContent = t(message.key, message.vars);
    return;
  }
  delete el.dataset.msgKey;
  delete el.dataset.msgVars;
  el.textContent = (message && message.text) || "";
}

function refreshMessages() {
  document.querySelectorAll("[data-msg-key]").forEach((el) => {
    let vars;
    if (el.dataset.msgVars) {
      try { vars = JSON.parse(el.dataset.msgVars); } catch (e) { vars = undefined; }
    }
    el.textContent = t(el.dataset.msgKey, vars);
  });
}

const GAUGE = { cx: 100, cy: 104, r: 68 };

const cfg = window.INCUBATOR_CONFIG || {};
const client = window.supabase.createClient(cfg.url, cfg.key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: window.localStorage,
    // The browser lock deadlocks after the one-hour token refresh and the
    // dashboard stops painting. Run auth without that lock.
    lock: async (_name, _acquireTimeout, fn) => fn()
  }
});

const viewAuth = document.querySelector("#view-auth");
const viewClaim = document.querySelector("#view-claim");
const viewDash = document.querySelector("#view-dash");
const authForm = document.querySelector("#auth-form");
const authBlurb = document.querySelector("#auth-blurb");
const authError = document.querySelector("#auth-error");
const authSubmit = document.querySelector("#auth-submit");
const authSwitch = document.querySelector("#auth-switch");
const authPassword = document.querySelector("#auth-password");
const claimForm = document.querySelector("#claim-form");
const claimCode = document.querySelector("#claim-code");
const claimError = document.querySelector("#claim-error");
const claimNotice = document.querySelector("#claim-notice");
const extraForm = document.querySelector("#extra-form");
const extraCode = document.querySelector("#extra-code");
const extraError = document.querySelector("#extra-error");
const dashCode = document.querySelector("#dash-code");
const dashTitle = document.querySelector("#dash-title");
const dashSeen = document.querySelector("#dash-seen");
const dashNotice = document.querySelector("#dash-notice");
const dashError = document.querySelector("#dash-error");
const deviceSwitcher = document.querySelector("#device-switcher");
const eggImg = document.querySelector("#egg-img");
const eggName = document.querySelector("#egg-name");
const eggProgress = document.querySelector("#egg-progress");
const eggDay = document.querySelector("#egg-day");
const eggLockdown = document.querySelector("#egg-lockdown");
const heatIcon = document.querySelector("#heat-icon");
const heatState = document.querySelector("#heat-state");
const dropIcon = document.querySelector("#drop-icon");
const dropState = document.querySelector("#drop-state");
const turnNow = document.querySelector("#turn-now");
const turnHint = document.querySelector("#turn-hint");
const tempCard = document.querySelector("#temp-card");
const humCard = document.querySelector("#hum-card");
const turner = document.querySelector("#turner");
const turnerState = document.querySelector("#turner-state");
const turnerNext = document.querySelector("#turner-next");
const turnerRail = document.querySelector("#turner-rail");
const turnerEggs = document.querySelector("#turner-eggs");
const eggSelect = document.querySelector("#egg-select");
const eggLock = document.querySelector("#egg-lock");
const tempInput = document.querySelector("#temp");
const tempHold = document.querySelector("#temp-hold");
const humInput = document.querySelector("#hum");
const humHold = document.querySelector("#hum-hold");
const turnSelect = document.querySelector("#turn");
const turnDuration = document.querySelector("#turn-duration");
const controlsForm = document.querySelector("#controls-form");
const hatchBtn = document.querySelector("#hatch-btn");
const confirmBox = document.querySelector("#confirm-box");
const confirmText = document.querySelector("#confirm-text");
const confirmYes = document.querySelector("#confirm-yes");
const confirmNo = document.querySelector("#confirm-no");
const boxName = document.querySelector("#box-name");
const nameForm = document.querySelector("#name-form");
const nameError = document.querySelector("#name-error");
const ownerTools = document.querySelector("#owner-tools");
const sharedNote = document.querySelector("#shared-note");
const shareError = document.querySelector("#share-error");
const memberList = document.querySelector("#member-list");
const unlinkBtn = document.querySelector("#unlink-btn");
const unlinkBox = document.querySelector("#unlink-box");
const unlinkYes = document.querySelector("#unlink-yes");
const unlinkNo = document.querySelector("#unlink-no");

let session = null;
let authReady = false;
let devices = [];
let selected = "";
let mode = "signin";
let confirmAction = null;
let switcherKey = "";
let memberKey = "";
const turnerAnim = { ready: false, code: "", side: 0, from: 0, to: 0, moving: false, started: 0, duration: 10000, wasTurning: false, optimistic: false, holdUntil: 0 };
let saving = false;
let climate = [];
let climateCode = "";
let climateError = "";
let climateFetchedCode = "";
let climateFetchedAt = 0;
let climateLoading = false;
const CLIMATE_POLL_MS = 60000;
let graphMode = "temp";
let graphSpan = "all";
const GRAPH_SPANS = ["all", "24h", "12h", "6h", "3h", "1h"];
const GRAPH_SPAN_HOURS = { "24h": 24, "12h": 12, "6h": 6, "3h": 3, "1h": 1 };
let plotFrame = null;
let plotCursorEpoch = null;

function asOne(value) {
  if (Array.isArray(value)) return value[0] || {};
  return value || {};
}

function selectedDevice() {
  return devices.find((device) => device.code === selected) || devices[0] || null;
}

function deviceLabel(device) {
  const name = String(device && device.name || "").trim();
  return name || (device ? device.code : "");
}

function isOwner(device) {
  return Boolean(session && session.user && device && device.owner_id === session.user.id);
}

function memberRows(device) {
  const rows = device && device.device_members;
  return Array.isArray(rows) ? rows : [];
}

function ageMs(iso) {
  if (!iso) return Infinity;
  return Date.now() - new Date(iso).getTime();
}

function formatNumber(value, digits) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "--";
  return number.toFixed(digits);
}

function inputNumber(value, digits) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "";
  return number.toFixed(digits);
}

function canonicalCode(input) {
  let text = String(input || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  text = text.replace(/O/g, "0").replace(/[IL]/g, "1");
  if (text.length !== 10) return null;
  return `${text.slice(0, 4)}-${text.slice(4, 8)}-${text.slice(8)}`;
}

function claimMessage(data, error) {
  const reason = data && data.error;
  if (reason === "not_pairing") return { key: "ERR_PAIR" };
  if (reason === "unknown_incubator") return { key: "ERR_WIFI" };
  return { text: (error && error.message) || t("ERR_LINK") };
}

function showView(name) {
  viewAuth.hidden = name !== "auth";
  viewClaim.hidden = name !== "claim";
  viewDash.hidden = name !== "dash";
}

function showNotice(text) {
  [claimNotice, dashNotice].forEach((node) => {
    node.hidden = !text;
    node.textContent = text || "";
  });
}

function showDashError(message) {
  if (!message) {
    dashError.hidden = true;
    setStatus(dashError, { text: "" });
    return;
  }
  if (typeof message === "string") message = { text: message };
  const text = message.key ? t(message.key, message.vars) : message.text;
  dashError.hidden = !text;
  setStatus(dashError, message);
}

function point(deg, radius) {
  const rad = (deg * Math.PI) / 180;
  return [GAUGE.cx + Math.cos(rad) * radius, GAUGE.cy + Math.sin(rad) * radius];
}

function arcPath(start, end) {
  const [x1, y1] = point(start, GAUGE.r);
  const [x2, y2] = point(end, GAUGE.r);
  const large = end - start > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${GAUGE.r} ${GAUGE.r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

function setArc(id, fraction) {
  const path = document.getElementById(id);
  const amount = Math.max(0, Math.min(1, fraction));
  path.setAttribute("d", amount <= 0.004 ? "" : arcPath(180, 180 + amount * 180));
}

function setTick(id, fraction) {
  const line = document.getElementById(id);
  const deg = 180 + Math.max(0, Math.min(1, fraction)) * 180;
  const [x1, y1] = point(deg, GAUGE.r - 10);
  const [x2, y2] = point(deg, GAUGE.r + 9);
  line.setAttribute("x1", x1.toFixed(2));
  line.setAttribute("y1", y1.toFixed(2));
  line.setAttribute("x2", x2.toFixed(2));
  line.setAttribute("y2", y2.toFixed(2));
}

function initGauges() {
  document.getElementById("temp-track").setAttribute("d", arcPath(180, 360));
  document.getElementById("hum-track").setAttribute("d", arcPath(180, 360));
}

function setControl(el, value) {
  if (document.activeElement === el) return;
  const next = String(value);
  if (el.value !== next) el.value = next;
}

function setCheck(el, value) {
  if (document.activeElement === el) return;
  el.checked = Boolean(value);
}

function fillSelect(select, options) {
  const current = select.value;
  select.replaceChildren();
  options.forEach((option) => {
    const node = document.createElement("option");
    node.value = String(option.value);
    node.textContent = option.label;
    select.append(node);
  });
  if ([...select.options].some((option) => option.value === current)) select.value = current;
}

function rebuildSelects() {
  fillSelect(eggSelect, EGGS.map((egg, index) => ({ value: index, label: t(egg.key) })));
  fillSelect(turnSelect, [
    { value: -1, label: t("EGG_PRESET_PLAIN") },
    ...[60, 90, 120, 180, 240, 300, 360, 480, 720].map((minutes) => ({ value: minutes, label: t("EVERY_MIN", { n: minutes }) }))
  ]);
}

function hatchingNow(status, desired) {
  return Boolean(status.session_active) || Boolean(desired.session_active);
}

function eggArt(index) {
  const egg = EGGS[index] || EGGS[0];
  return egg.file === "custom" ? "icons/custom.svg" : `icons/${egg.file}.png`;
}

function placeEggs(amount) {
  const max = Math.max(0, turnerRail.clientWidth - turnerEggs.offsetWidth - 16);
  const t = Math.max(0, Math.min(1, amount));
  turnerEggs.style.transform = `translateX(${(t * max).toFixed(1)}px)`;
}

function turnMs(seconds) {
  const value = Number(seconds);
  return Math.max(3000, (Number.isFinite(value) ? value : 10) * 1000);
}

function sideLabel(side) {
  return side >= 0.5 ? t("RIGHT") : t("LEFT");
}

function startTurnPreview(seconds) {
  if (turnerAnim.moving && turnerAnim.optimistic) return;
  turnerAnim.from = turnerAnim.side;
  turnerAnim.to = turnerAnim.side < 0.5 ? 1 : 0;
  turnerAnim.started = performance.now();
  turnerAnim.duration = turnMs(seconds);
  turnerAnim.moving = true;
  turnerAnim.optimistic = true;
  turnerAnim.ready = true;
  turnerAnim.holdUntil = Date.now() + 180000;
  turner.classList.add("turning");
  turnerState.textContent = t("TURNING");
}

function cancelTurnPreview() {
  if (!turnerAnim.optimistic) return;
  turnerAnim.optimistic = false;
  turnerAnim.moving = false;
  const device = selectedDevice();
  const status = device ? asOne(device.device_status) : {};
  const rest = status.motor_right ? 1 : 0;
  turnerAnim.side = rest;
  placeEggs(rest);
  turner.classList.remove("turning");
  turnerState.textContent = sideLabel(rest);
}

function settleOptimistic(rest, turning) {
  const shown = turnerAnim.to >= 0.5 ? 1 : 0;
  if (turnerAnim.moving) return shown;
  const expired = Date.now() > turnerAnim.holdUntil;
  if (rest === shown || (!turning && expired)) {
    turnerAnim.optimistic = false;
    turnerAnim.side = rest;
    placeEggs(rest);
    return rest;
  }
  turnerAnim.side = shown;
  placeEggs(shown);
  return shown;
}

function syncTurner(status, seconds) {
  const turning = Boolean(status.turning_active);
  const rest = status.motor_right ? 1 : 0;
  if (turnerAnim.optimistic) {
    const shown = settleOptimistic(rest, turning);
    turnerAnim.wasTurning = turning;
    const moving = turnerAnim.moving;
    turner.classList.toggle("turning", moving);
    turnerState.textContent = moving ? t("TURNING") : sideLabel(turnerAnim.optimistic ? shown : rest);
    return;
  }
  if (!turnerAnim.ready) {
    turnerAnim.ready = true;
    turnerAnim.wasTurning = turning;
    if (turning) {
      turnerAnim.from = rest ? 0 : 1;
      turnerAnim.to = rest;
      turnerAnim.side = turnerAnim.from;
      turnerAnim.started = performance.now();
      turnerAnim.duration = turnMs(seconds);
      turnerAnim.moving = true;
      placeEggs(turnerAnim.side);
    } else {
      turnerAnim.moving = false;
      turnerAnim.side = rest;
      placeEggs(rest);
    }
  } else if (turning && !turnerAnim.wasTurning && !turnerAnim.moving) {
    turnerAnim.from = turnerAnim.side;
    turnerAnim.to = turnerAnim.side < 0.5 ? 1 : 0;
    turnerAnim.started = performance.now();
    turnerAnim.duration = turnMs(seconds);
    turnerAnim.moving = true;
  } else if (!turning && !turnerAnim.moving && Math.abs(turnerAnim.side - rest) > 0.02) {
    turnerAnim.side = rest;
    placeEggs(rest);
  }
  turnerAnim.wasTurning = turning;
  turner.classList.toggle("turning", turning || turnerAnim.moving);
  turnerState.textContent = turning || turnerAnim.moving ? t("TURNING") : sideLabel(rest);
}

function tickTurner() {
  if (turnerAnim.moving) {
    const progress = Math.min(1, (performance.now() - turnerAnim.started) / turnerAnim.duration);
    turnerAnim.side = turnerAnim.from + (turnerAnim.to - turnerAnim.from) * progress;
    placeEggs(turnerAnim.side);
    if (progress >= 1) {
      turnerAnim.moving = false;
      turnerAnim.side = turnerAnim.to;
      if (turnerAnim.optimistic) {
        turner.classList.remove("turning");
        turnerState.textContent = sideLabel(turnerAnim.to);
      } else {
        turner.classList.toggle("turning", turnerAnim.wasTurning);
        if (!turnerAnim.wasTurning) turnerState.textContent = sideLabel(turnerAnim.to);
      }
    }
  }
  requestAnimationFrame(tickTurner);
}

function paintSwitcher(device) {
  const key = devices.map((item) => `${item.code}=${item.name || ""}`).join("|") + ":" + device.code;
  if (key === switcherKey) return;
  switcherKey = key;
  deviceSwitcher.replaceChildren();
  if (devices.length < 2) {
    deviceSwitcher.hidden = true;
    return;
  }
  deviceSwitcher.hidden = false;
  devices.forEach((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ghost";
    button.textContent = deviceLabel(item);
    button.setAttribute("aria-pressed", item.code === device.code ? "true" : "false");
    button.addEventListener("click", () => {
      selected = item.code;
      confirmAction = null;
      switcherKey = "";
      memberKey = "";
      climate = [];
      climateCode = "";
      climateError = "";
      climateFetchedCode = "";
      climateFetchedAt = 0;
      plotCursorEpoch = null;
      paint();
      drawGraph();
      refresh();
    });
    deviceSwitcher.append(button);
  });
}

function syncConfirm() {
  confirmBox.hidden = !confirmAction;
  if (!confirmAction) return;
  confirmText.textContent = confirmAction === "start"
    ? t("CONFIRM_START")
    : t("CONFIRM_STOP");
  confirmYes.className = confirmAction === "stop" ? "danger" : "solid";
}

function paintDash(device) {
  const status = asOne(device.device_status);
  const desired = asOne(device.device_desired);
  const offline = ageMs(device.last_seen_at) > 120000;
  const hatching = hatchingNow(status, desired);
  const eggIndex = Math.max(0, Math.min(EGGS.length - 1, Number(hatching ? status.egg_type : desired.egg_type) || 0));
  const egg = EGGS[eggIndex];
  const day = Number(status.day) || 1;
  const total = Math.max(1, Number(status.total_days) || 1);
  const alarmKey = ALARMS[Number(status.alarm)] || "";
  const alarm = alarmKey ? t(alarmKey) : "";
  const notes = [];
  if (offline) notes.push(t("OFFLINE_NOTE"));
  if (alarm) notes.push(alarm);

  const title = String(device.name || "").trim();
  if (dashTitle.dataset.name !== title) {
    dashTitle.dataset.name = title;
    if (title) {
      dashTitle.textContent = title;
    } else {
      dashTitle.innerHTML = "Egg-<span>Cubator</span>";
    }
  }
  dashCode.textContent = device.code;
  dashSeen.textContent = offline ? t("OFFLINE") : t("ONLINE");
  dashNotice.hidden = notes.length === 0;
  dashNotice.textContent = notes.join(" ");
  paintSwitcher(device);

  const src = eggArt(eggIndex);
  if (eggImg.getAttribute("src") !== src) {
    eggImg.src = src;
    eggImg.alt = t(egg.key);
  }
  eggName.textContent = t(egg.key);
  eggProgress.style.width = `${Math.max(0, Math.min(100, (day / total) * 100))}%`;
  eggDay.textContent = status.session_active ? t("DAY_OF", { day, total }) : t("NOT_INCUBATING");
  eggLockdown.hidden = !status.lockdown;

  const targetT = Number(status.target_temperature_c);
  const tempMin = Number.isFinite(targetT) ? targetT - 2 : 35.8;
  const tempMax = Number.isFinite(targetT) ? targetT + 2 : 39.8;
  const tempValue = Number(status.temperature_c);
  document.getElementById("temp-min").textContent = formatNumber(tempMin, 1);
  document.getElementById("temp-max").textContent = formatNumber(tempMax, 1);
  document.getElementById("temp-target").textContent = t("TARGET_C", { n: formatNumber(status.target_temperature_c, 1) });
  document.getElementById("temp-value").textContent = status.climate_valid ? formatNumber(tempValue, 1) : "--";
  setArc("temp-arc", status.climate_valid ? (tempValue - tempMin) / (tempMax - tempMin) : 0);
  setTick("temp-tick", Number.isFinite(targetT) ? (targetT - tempMin) / (tempMax - tempMin) : 0.5);

  const targetH = Number(status.target_humidity_percent);
  const humValue = Number(status.humidity_percent);
  document.getElementById("hum-target").textContent = t("TARGET_H", { n: formatNumber(status.target_humidity_percent, 0) });
  document.getElementById("hum-value").textContent = status.climate_valid ? formatNumber(humValue, 0) : "--";
  setArc("hum-arc", status.climate_valid ? humValue / 100 : 0);
  setTick("hum-tick", Number.isFinite(targetH) ? targetH / 100 : 0.55);

  const heating = Number(status.heater_duty) > 0;
  heatIcon.classList.toggle("on", heating);
  heatState.textContent = heating ? `${status.heater_duty}%` : t("OFF");
  dropIcon.classList.toggle("on", Boolean(status.humidifier_on));
  dropState.textContent = status.humidifier_on ? t("ON") : t("OFF");
  turnNow.disabled = offline || saving || Boolean(status.turning_active) || Boolean(status.lockdown) || turnerAnim.moving || turnerAnim.optimistic;
  if (status.lockdown) turnHint.textContent = t("LOCKDOWN");
  else if (status.turning_active || turnerAnim.moving) turnHint.textContent = "";
  else turnHint.textContent = t("TAP_TURN");
  turnNow.setAttribute("aria-label", `${t("TAP_TURN")}. ${turnerState.textContent}`);

  if (turnerAnim.code !== device.code) {
    turnerAnim.code = device.code;
    turnerAnim.ready = false;
    turnerAnim.moving = false;
    turnerAnim.optimistic = false;
  }
  const minutes = Number(desired.custom_turn_interval_minutes);
  turnerNext.hidden = !status.session_active;
  turnerNext.textContent = status.session_active
    ? t("EVERY_MIN", { n: minutes > 0 ? minutes : egg.turn })
    : "";
  syncTurner(status, desired.turn_duration_sec);

  eggSelect.disabled = hatching;
  eggLock.hidden = !hatching;
  if (hatching || document.activeElement !== eggSelect) setControl(eggSelect, eggIndex);
  const preset = turnSelect.querySelector("option[value='-1']");
  if (preset) preset.textContent = t("EGG_PRESET", { n: egg.turn });
  setControl(turnSelect, desired.custom_turn_interval_minutes ?? -1);
  setControl(tempInput, inputNumber(desired.custom_temperature_c, 1));
  setCheck(tempHold, desired.custom_temperature_enabled);
  setControl(humInput, inputNumber(desired.custom_humidity_percent, 0));
  setCheck(humHold, desired.custom_humidity_enabled);
  setControl(turnDuration, desired.turn_duration_sec ?? 10);

  hatchBtn.textContent = hatching ? t("STOP_HATCH") : t("START_HATCH");
  hatchBtn.className = status.session_active ? "danger" : "ghost";
  syncConfirm();
  paintAccess(device);
}

function paint() {
  if (!session) {
    showView("auth");
    return;
  }
  const device = selectedDevice();
  if (!device) {
    showView("claim");
    return;
  }
  showView("dash");
  paintDash(device);
}

function climateDue() {
  if (!selected || climateLoading) return false;
  if (climateFetchedCode !== selected) return true;
  return Date.now() - climateFetchedAt >= CLIMATE_POLL_MS;
}

async function loadClimate() {
  const code = selected;
  if (!session || !code || climateLoading) return;
  climateLoading = true;
  climateFetchedCode = code;
  climateFetchedAt = Date.now();
  try {
    const result = await client
      .from("device_climate")
      .select("epoch,temperature_c,humidity_percent,heater_duty,humidifier_duty")
      .eq("code", code)
      .order("epoch", { ascending: true })
      .limit(288);
    if (result.error) {
      if (selected === code) climateError = result.error.message || t("CLIMATE_ERR");
    } else if (selected === code) {
      climateError = "";
      climate = result.data || [];
      climateCode = code;
    }
    if (selected === code) drawGraph();
  } finally {
    climateLoading = false;
    if (selected && selected !== code) {
      climateFetchedCode = "";
      climateFetchedAt = 0;
      loadClimate();
    }
  }
}

let refreshFlight = null;

async function ensureSession() {
  const expiresAt = (session && session.expires_at ? session.expires_at : 0) * 1000;
  if (expiresAt && expiresAt - Date.now() > 120000) return true;
  const refreshed = await client.auth.refreshSession();
  if (refreshed.error || !refreshed.data.session) {
    const current = await client.auth.getSession();
    if (current.error || !current.data.session) return false;
    session = current.data.session;
    return true;
  }
  session = refreshed.data.session;
  return true;
}

function refresh() {
  if (!session) return Promise.resolve();
  if (refreshFlight) return refreshFlight;
  refreshFlight = refreshBody().finally(() => {
    refreshFlight = null;
  });
  return refreshFlight;
}

async function refreshBody() {
  if (!session) return;
  let signedIn = true;
  try {
    signedIn = await ensureSession();
  } catch (error) {
    showNotice(error && error.message ? error.message : "Network error");
    if (devices.length) paint();
    return;
  }
  if (!signedIn || !session) return;
  let deviceResult;
  try {
    deviceResult = await client
      .from("devices")
      .select("code,name,owner_id,last_seen_at,device_status(*),device_desired(*),device_members(email)")
      .order("name")
      .order("code");
  } catch (error) {
    showNotice(error && error.message ? error.message : "Network error");
    if (devices.length) paint();
    return;
  }
  if (deviceResult.error) {
    showNotice(deviceResult.error.message);
    if (devices.length) paint();
    return;
  }
  devices = deviceResult.data || [];
  if (!devices.some((device) => device.code === selected)) {
    selected = devices[0] ? devices[0].code : "";
    switcherKey = "";
    memberKey = "";
    climateFetchedCode = "";
    climateFetchedAt = 0;
  }
  showNotice("");
  paint();
  if (climateDue()) loadClimate();
}

async function savePatch(patch) {
  const device = selectedDevice();
  if (!device || saving) return;
  const status = asOne(device.device_status);
  const desired = asOne(device.device_desired);
  if (hatchingNow(status, desired) && Object.prototype.hasOwnProperty.call(patch, "egg_type")) {
    delete patch.egg_type;
  }
  if (!Object.keys(patch).length) return;
  showDashError("");
  saving = true;
  paint();
  try {
    const { data, error } = await client.rpc("update_desired", {
      p_code: device.code,
      p_patch: patch
    });
    if (error || !data || data.ok === false) {
      const reason = (data && data.error) || (error && error.message);
      showDashError(reason ? { text: reason } : { key: "ERR_SAVE" });
      if (patch.turn_now) cancelTurnPreview();
      return;
    }
    await refresh();
  } finally {
    saving = false;
    if (session) paint();
  }
}

async function linkIncubator(raw, errorEl, input) {
  const code = canonicalCode(raw);
  if (!code) {
    setStatus(errorEl, { key: "ERR_CODE" });
    return;
  }
  setStatus(errorEl, { text: "" });
  const { data, error } = await client.rpc("claim_device", { p_code: code });
  if (error || !data || data.ok === false) {
    setStatus(errorEl, claimMessage(data, error));
    return;
  }
  input.value = "";
  await refresh();
}

function syncAuthLabels() {
  const joining = mode === "join";
  authBlurb.textContent = joining ? t("AUTH_CREATE") : t("AUTH_WELCOME");
  authSubmit.textContent = joining ? t("CREATE_ACCOUNT") : t("SIGN_IN");
  authSwitch.textContent = joining ? t("HAVE_ACCOUNT") : t("NEW_HERE");
  authPassword.autocomplete = joining ? "new-password" : "current-password";
}

function setupInstall() {
  const buttons = [...document.querySelectorAll("[data-install]")];
  const notes = [...document.querySelectorAll("[data-install-note]")];
  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
  if (standalone || !buttons.length) return;
  let deferred = null;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const showNote = (key) => {
    const text = t(key);
    notes.forEach((note) => {
      note.hidden = false;
      note.dataset.noteKey = key;
      note.textContent = text;
    });
  };
  buttons.forEach((button) => {
    button.hidden = false;
    button.addEventListener("click", async () => {
      if (ios) {
        showNote("IOS_INSTALL");
        return;
      }
      if (!deferred) {
        showNote("MENU_INSTALL");
        return;
      }
      deferred.prompt();
      await deferred.userChoice;
      deferred = null;
      buttons.forEach((item) => { item.hidden = true; });
    });
  });
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event;
  });
}

rebuildSelects();
syncAuthLabels();
initGauges();
requestAnimationFrame(tickTurner);
window.addEventListener("resize", () => {
  placeEggs(turnerAnim.side);
  drawGraph();
});

authSwitch.addEventListener("click", () => {
  mode = mode === "signin" ? "join" : "signin";
  setStatus(authError, { text: "" });
  syncAuthLabels();
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = authForm.querySelector("[name=email]").value.trim();
  const password = authPassword.value;
  setStatus(authError, { text: "" });
  const result = mode === "signin"
    ? await client.auth.signInWithPassword({ email, password })
    : await client.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: "https://incubator.rgsoft.org/" }
    });
  if (result.error) {
    setStatus(authError, { text: result.error.message });
    return;
  }
  if (!result.data.session) {
    setStatus(authError, { key: "CONFIRM_EMAIL" });
    mode = "signin";
    syncAuthLabels();
    return;
  }
  session = result.data.session;
  await refresh();
});

claimForm.addEventListener("submit", (event) => {
  event.preventDefault();
  linkIncubator(claimCode.value, claimError, claimCode);
});

extraForm.addEventListener("submit", (event) => {
  event.preventDefault();
  linkIncubator(extraCode.value, extraError, extraCode);
});

eggSelect.addEventListener("change", () => {
  if (eggSelect.disabled) return;
  const device = selectedDevice();
  if (!device) return;
  if (hatchingNow(asOne(device.device_status), asOne(device.device_desired))) return;
  savePatch({ egg_type: Number(eggSelect.value) });
});

controlsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  savePatch({
    custom_temperature_enabled: tempHold.checked,
    custom_temperature_c: Number(tempInput.value),
    custom_humidity_enabled: humHold.checked,
    custom_humidity_percent: Number(humInput.value),
    custom_turn_interval_minutes: Number(turnSelect.value),
    turn_duration_sec: Number(turnDuration.value)
  });
});

hatchBtn.addEventListener("click", () => {
  const device = selectedDevice();
  if (!device) return;
  const running = hatchingNow(asOne(device.device_status), asOne(device.device_desired));
  confirmAction = running ? "stop" : "start";
  syncConfirm();
});

confirmNo.addEventListener("click", () => {
  confirmAction = null;
  syncConfirm();
});

confirmYes.addEventListener("click", async () => {
  const action = confirmAction;
  confirmAction = null;
  syncConfirm();
  if (action) await savePatch({ session_active: action === "start" });
});

function shareMessage(data, error) {
  const reason = data && data.error;
  if (reason === "not_owner") return { key: "ERR_OWNER" };
  return { text: (error && error.message) || t("ERR_ACCESS") };
}

function paintAccess(device) {
  const owner = isOwner(device);
  ownerTools.hidden = !owner;
  sharedNote.hidden = owner;
  setControl(boxName, device.name || "");
  if (unlinkBox.dataset.code !== device.code) {
    unlinkBox.dataset.code = device.code;
    unlinkBox.hidden = true;
  }
  const emails = memberRows(device).map((row) => row.email).filter(Boolean).sort();
  const key = `${device.code}:${emails.join("|")}`;
  if (key === memberKey) return;
  memberKey = key;
  memberList.replaceChildren();
  emails.forEach((email) => {
    const item = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = email;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "ghost";
    remove.textContent = t("REMOVE");
    remove.addEventListener("click", () => removeShare(email));
    item.append(label, remove);
    memberList.append(item);
  });
}

async function saveName(name) {
  const device = selectedDevice();
  if (!device) return;
  setStatus(nameError, { text: "" });
  const { data, error } = await client.rpc("set_device_name", {
    p_code: device.code,
    p_name: name
  });
  if (error || !data || data.ok === false) {
    const reason = (data && data.error) || (error && error.message);
    setStatus(nameError, reason ? { text: reason } : { key: "ERR_NAME" });
    return;
  }
  await refresh();
}

async function removeShare(email) {
  const device = selectedDevice();
  if (!device) return;
  setStatus(shareError, { text: "" });
  const { data, error } = await client.rpc("unshare_device", {
    p_code: device.code,
    p_email: email
  });
  if (error || !data || data.ok === false) {
    setStatus(shareError, shareMessage(data, error));
    return;
  }
  memberKey = "";
  await refresh();
}

async function releaseIncubator() {
  const device = selectedDevice();
  if (!device) return;
  setStatus(shareError, { text: "" });
  const { data, error } = await client.rpc("release_device", { p_code: device.code });
  if (error || !data || data.ok === false) {
    setStatus(shareError, shareMessage(data, error));
    return;
  }
  unlinkBox.hidden = true;
  memberKey = "";
  switcherKey = "";
  await refresh();
}

document.querySelectorAll("[data-signout]").forEach((button) => {
  button.addEventListener("click", () => client.auth.signOut());
});

setupInstall();

window.addEventListener("incubator-lang", () => {
  rebuildSelects();
  syncAuthLabels();
  refreshMessages();
  document.querySelectorAll("[data-install-note]").forEach((note) => {
    if (!note.hidden && note.dataset.noteKey) note.textContent = t(note.dataset.noteKey);
  });
  memberKey = "";
  if (authReady || session) {
    paint();
    drawGraph();
  }
});

nameForm.addEventListener("submit", (event) => {
  event.preventDefault();
  saveName(boxName.value);
});

unlinkBtn.addEventListener("click", () => {
  unlinkBox.hidden = false;
});

unlinkNo.addEventListener("click", () => {
  unlinkBox.hidden = true;
});

unlinkYes.addEventListener("click", () => {
  releaseIncubator();
});

function cssColor(name, fallback) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function temperatureAxis(minV, maxV) {
  if (!Number.isFinite(minV) || !Number.isFinite(maxV)) return { yMin: 25, yMax: 45 };
  const step = 5;
  const pad = 2;
  let yMin = Math.floor((minV - pad) / step) * step;
  let yMax = Math.ceil((maxV + pad) / step) * step;
  if (yMax - yMin < step) {
    yMin -= step;
    yMax += step;
  }
  return { yMin, yMax };
}

function axisLabel(value) {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function clockLabel(epoch, withDay) {
  const date = new Date(Number(epoch) * 1000);
  if (!Number.isFinite(date.getTime())) return "--:--";
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  if (!withDay) return `${hh}:${mm}`;
  return `${date.getUTCDate()}/${date.getUTCMonth() + 1} ${hh}:${mm}`;
}

function legendItem(color, bar, label) {
  const node = document.createElement("span");
  const swatch = document.createElement("i");
  swatch.className = bar ? "swatch bar" : "swatch";
  swatch.style.background = color;
  node.append(swatch, document.createTextNode(label));
  return node;
}

function drawGraph() {
  const canvas = document.getElementById("climate-plot");
  const wrap = document.getElementById("plot-wrap");
  const empty = document.getElementById("plot-empty");
  const tempBtn = document.getElementById("graph-temp");
  const humBtn = document.getElementById("graph-hum");
  const legend = document.getElementById("plot-legend");
  if (!canvas || !wrap || !empty || !tempBtn || !humBtn || !legend) return;
  tempBtn.setAttribute("aria-pressed", graphMode === "temp" ? "true" : "false");
  humBtn.setAttribute("aria-pressed", graphMode === "hum" ? "true" : "false");
  GRAPH_SPANS.forEach((span) => {
    const button = document.getElementById(`range-${span}`);
    if (button) button.setAttribute("aria-pressed", graphSpan === span ? "true" : "false");
  });
  const samples = samplesInSpan(climateCode === selected ? climate : []);
  if (!samples.length) {
    plotFrame = null;
    hidePlotCursor();
    wrap.hidden = true;
    empty.hidden = false;
    empty.textContent = climateError ? t("CLIMATE_ERR") : t("NO_CLIMATE");
    return;
  }

  empty.hidden = true;
  wrap.hidden = false;
  const width = Math.max(280, canvas.clientWidth || wrap.clientWidth - 16);
  const height = 220;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const tempMode = graphMode !== "hum";
  const valueOf = (sample) => tempMode ? Number(sample.temperature_c) : Number(sample.humidity_percent);
  let minV = Infinity;
  let maxV = -Infinity;
  samples.forEach((sample) => {
    const value = valueOf(sample);
    if (Number.isFinite(value)) {
      minV = Math.min(minV, value);
      maxV = Math.max(maxV, value);
    }
  });
  const axis = tempMode ? temperatureAxis(minV, maxV) : { yMin: 0, yMax: 100 };
  const yMin = axis.yMin;
  const yMax = axis.yMax;
  const lineColor = tempMode ? cssColor("--amber", "#e0943a") : cssColor("--cool", "#2f6b4f");
  const barColor = tempMode ? cssColor("--heat", "#a33b32") : "#1f6f8a";
  const muted = cssColor("--muted", "#746454");
  const grid = "rgba(36, 25, 16, 0.16)";
  const plotX = 40;
  const plotY = 8;
  const plotW = Math.max(40, width - plotX - 10);
  const plotH = height - 28;
  const stripH = 16;
  const dataH = plotH - stripH - 1;

  ctx.strokeStyle = grid;
  ctx.lineWidth = 1;
  ctx.strokeRect(plotX + 0.5, plotY + 0.5, plotW - 1, plotH - 1);
  ctx.beginPath();
  for (let g = 1; g < 4; g += 1) {
    const gy = plotY + (dataH * g) / 4;
    ctx.moveTo(plotX + 1, gy);
    ctx.lineTo(plotX + plotW - 1, gy);
    const gx = plotX + (plotW * g) / 4;
    ctx.moveTo(gx, plotY + 1);
    ctx.lineTo(gx, plotY + dataH - 1);
    ctx.moveTo(gx, plotY + dataH + 1);
    ctx.lineTo(gx, plotY + plotH - 1);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(plotX + 1, plotY + dataH + 0.5);
  ctx.lineTo(plotX + plotW - 1, plotY + dataH + 0.5);
  ctx.stroke();

  ctx.fillStyle = muted;
  ctx.font = "11px Outfit, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(axisLabel(yMax), plotX - 4, plotY);
  ctx.textBaseline = "middle";
  ctx.fillText(axisLabel((yMin + yMax) / 2), plotX - 4, plotY + dataH / 2);
  ctx.textBaseline = "bottom";
  ctx.fillText(axisLabel(yMin), plotX - 4, plotY + dataH);

  const start = Number(samples[0].epoch);
  const end = Number(samples[samples.length - 1].epoch);
  const span = Math.max(1, end - start);
  const xOf = (epoch) => plotX + ((Number(epoch) - start) / span) * (plotW - 1);
  const yOf = (value) => {
    const pct = Math.max(0, Math.min(1, (value - yMin) / (yMax - yMin)));
    return plotY + dataH - 1 - pct * (dataH - 1);
  };
  const dutyOf = (sample) => {
    const duty = tempMode ? Number(sample.heater_duty) : Number(sample.humidifier_duty);
    return Number.isFinite(duty) ? Math.max(0, Math.min(100, duty)) : 0;
  };

  ctx.fillStyle = barColor;
  samples.forEach((sample, index) => {
    const duty = dutyOf(sample);
    if (duty <= 0) return;
    const x = xOf(sample.epoch);
    const next = samples[index + 1];
    const barW = next ? Math.max(1, xOf(next.epoch) - x) : 2;
    const barH = Math.max(1, Math.round((stripH - 2) * duty / 100));
    ctx.fillRect(x, plotY + plotH - 1 - barH, barW, barH);
  });

  ctx.beginPath();
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  let started = false;
  samples.forEach((sample) => {
    const value = valueOf(sample);
    if (!Number.isFinite(value)) return;
    const x = xOf(sample.epoch);
    const y = yOf(value);
    if (!started) {
      ctx.moveTo(x, y);
      started = true;
    } else {
      ctx.lineTo(x, y);
    }
  });
  ctx.stroke();

  const withDay = end - start > 18 * 3600;
  const digits = tempMode ? 1 : 0;
  const unit = tempMode ? "°C" : "%";
  document.getElementById("plot-start").textContent = clockLabel(start, withDay);
  document.getElementById("plot-end").textContent = clockLabel(end, withDay);
  document.getElementById("plot-stats").textContent =
    `${t("GRAPH_MAX")} ${formatNumber(maxV, digits)}${unit}   ${t("GRAPH_NOW")} ${formatNumber(valueOf(samples[samples.length - 1]), digits)}${unit}   ${t("GRAPH_MIN")} ${formatNumber(minV, digits)}${unit}`;
  legend.replaceChildren(
    legendItem(lineColor, false, tempMode ? t("TEMPERATURE") : t("HUMIDITY")),
    legendItem(barColor, true, tempMode ? t("HEATER") : t("HUMIDIFIER"))
  );
  plotFrame = { samples, width, height, xOf, yOf, valueOf, plotY, plotH, span, tempMode };
  syncPlotCursor();
}

function hidePlotCursor() {
  const line = document.getElementById("plot-line");
  const read = document.getElementById("plot-cursor");
  if (line) line.hidden = true;
  if (read) read.hidden = true;
}

function cursorSample() {
  if (!plotFrame || plotCursorEpoch == null || !plotFrame.samples.length) return null;
  const samples = plotFrame.samples;
  const first = Number(samples[0].epoch);
  const last = Number(samples[samples.length - 1].epoch);
  if (plotCursorEpoch < first || plotCursorEpoch > last) return null;
  let best = samples[0];
  let bestDist = Infinity;
  samples.forEach((sample) => {
    const dist = Math.abs(Number(sample.epoch) - plotCursorEpoch);
    if (dist < bestDist) {
      bestDist = dist;
      best = sample;
    }
  });
  return best;
}

function syncPlotCursor() {
  const line = document.getElementById("plot-line");
  const dot = document.getElementById("plot-dot");
  const read = document.getElementById("plot-cursor");
  const canvas = document.getElementById("climate-plot");
  const sample = cursorSample();
  if (!sample || !line || !read || !canvas || !plotFrame) {
    hidePlotCursor();
    return;
  }
  const rect = canvas.getBoundingClientRect();
  const scaleX = rect.width && plotFrame.width ? rect.width / plotFrame.width : 1;
  const scaleY = rect.height && plotFrame.height ? rect.height / plotFrame.height : 1;
  const value = plotFrame.valueOf(sample);
  line.hidden = false;
  line.style.left = `${plotFrame.xOf(sample.epoch) * scaleX}px`;
  line.style.top = `${plotFrame.plotY * scaleY}px`;
  line.style.height = `${plotFrame.plotH * scaleY}px`;
  line.style.color = plotFrame.tempMode ? "var(--amber-deep)" : "var(--cool)";
  if (dot) {
    if (Number.isFinite(value)) {
      dot.hidden = false;
      dot.style.top = `${(plotFrame.yOf(value) - plotFrame.plotY) * scaleY}px`;
    } else {
      dot.hidden = true;
    }
  }
  const time = document.createElement("span");
  time.textContent = clockLabel(sample.epoch, plotFrame.span > 18 * 3600);
  const temp = document.createElement("span");
  temp.className = "temp";
  temp.textContent = `${formatNumber(sample.temperature_c, 1)}°C`;
  const hum = document.createElement("span");
  hum.className = "hum";
  hum.textContent = `${formatNumber(sample.humidity_percent, 0)}%`;
  read.replaceChildren(time, temp, hum);
  read.hidden = false;
}

function sampleNearX(x) {
  let best = null;
  let bestDist = Infinity;
  plotFrame.samples.forEach((sample) => {
    const dist = Math.abs(plotFrame.xOf(sample.epoch) - x);
    if (dist < bestDist) {
      bestDist = dist;
      best = sample;
    }
  });
  return best;
}

function seekPlot(event) {
  const canvas = document.getElementById("climate-plot");
  if (!canvas || !plotFrame || !plotFrame.samples.length) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width) return;
  const x = ((event.clientX - rect.left) / rect.width) * plotFrame.width;
  const sample = sampleNearX(x);
  if (!sample) return;
  plotCursorEpoch = Number(sample.epoch);
  syncPlotCursor();
}

function samplesInSpan(rows) {
  if (graphSpan === "all" || rows.length === 0) return rows;
  const hours = GRAPH_SPAN_HOURS[graphSpan];
  if (!hours) return rows;
  const end = Number(rows[rows.length - 1].epoch);
  if (!Number.isFinite(end)) return rows;
  const cutoff = end - hours * 3600;
  return rows.filter((row) => Number(row.epoch) >= cutoff);
}

function openGraph(mode) {
  graphMode = mode;
  const history = document.getElementById("history");
  if (history) history.scrollIntoView({ behavior: "smooth", block: "nearest" });
  drawGraph();
}

function bindGraphCard(card, mode) {
  if (!card) return;
  card.addEventListener("click", () => openGraph(mode));
  card.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openGraph(mode);
    }
  });
}

bindGraphCard(tempCard, "temp");
bindGraphCard(humCard, "hum");
document.getElementById("graph-temp").addEventListener("click", () => openGraph("temp"));
document.getElementById("graph-hum").addEventListener("click", () => openGraph("hum"));
GRAPH_SPANS.forEach((span) => {
  document.getElementById(`range-${span}`).addEventListener("click", () => {
    graphSpan = span;
    drawGraph();
  });
});
const climatePlot = document.getElementById("climate-plot");
climatePlot.addEventListener("pointerdown", seekPlot);
climatePlot.addEventListener("pointermove", (event) => {
  if (event.pointerType === "mouse" || event.buttons > 0) seekPlot(event);
});
turnNow.addEventListener("click", () => {
  const device = selectedDevice();
  if (!device || turnNow.disabled) return;
  const desired = asOne(device.device_desired);
  startTurnPreview(desired.turn_duration_sec);
  savePatch({ turn_now: true });
});
drawGraph();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

function applyAuth(event, next) {
  if (event === "SIGNED_OUT") {
    session = null;
    devices = [];
    selected = "";
    switcherKey = "";
    memberKey = "";
    authReady = true;
    paint();
    return;
  }
  if (next) session = next;
  else if (event !== "INITIAL_SESSION") return;
  authReady = true;
  if (session) {
    if (devices.length) paint();
    else showView("dash");
    refresh();
  } else paint();
}

client.auth.onAuthStateChange((event, next) => {
  setTimeout(() => applyAuth(event, next), 0);
});

setTimeout(() => {
  if (!authReady) {
    authReady = true;
    if (!session) paint();
  }
}, 4000);

setInterval(() => {
  if (!session || document.hidden) return;
  refresh();
}, 5000);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});
