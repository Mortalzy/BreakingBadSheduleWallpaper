const fs = require("node:fs");
const path = require("node:path");
const wallpaper = require("wallpaper");

const CONFIG_PATH = path.join(__dirname, "config.json");

let config = null;
let currentWallpaperPath = null;
let currentSlotName = null;
let timer = null;

function log(message) {
  const now = new Date().toLocaleString("ru-RU");
  console.log(`[${now}] ${message}`);
}

function readConfig() {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, "utf-8");
    const parsed = JSON.parse(raw);

    if (
      !parsed ||
      !Array.isArray(parsed.schedule) ||
      typeof parsed.checkEverySeconds !== "number"
    ) {
      throw new Error("Неверная структура config.json");
    }

    return parsed;
  } catch (error) {
    log(`Ошибка чтения config.json: ${error.message}`);
    return null;
  }
}

function timeToMinutes(timeStr) {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

function isTimeInRange(nowMinutes, fromMinutes, toMinutes) {
  if (fromMinutes <= toMinutes) {
    return nowMinutes >= fromMinutes && nowMinutes <= toMinutes;
  }

  return nowMinutes >= fromMinutes || nowMinutes <= toMinutes;
}

function getCurrentScheduleItem(schedule) {
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  for (const item of schedule) {
    const fromMinutes = timeToMinutes(item.from);
    const toMinutes = timeToMinutes(item.to);

    if (isTimeInRange(nowMinutes, fromMinutes, toMinutes)) {
      return item;
    }
  }

  return null;
}

async function applyWallpaperIfNeeded() {
  if (!config) {
    log("Конфиг не загружен");
    return;
  }

  const currentItem = getCurrentScheduleItem(config.schedule);

  if (!currentItem) {
    log("Не найден подходящий временной промежуток");
    return;
  }

  const absoluteImagePath = path.resolve(__dirname, currentItem.file);

  if (!fs.existsSync(absoluteImagePath)) {
    log(`Файл не найден: ${absoluteImagePath}`);
    return;
  }

  if (
    currentWallpaperPath === absoluteImagePath &&
    currentSlotName === currentItem.name
  ) {
    log(`Обои уже установлены: ${currentItem.name}`);
    return;
  }

  try {
    await wallpaper.set(absoluteImagePath);
    currentWallpaperPath = absoluteImagePath;
    currentSlotName = currentItem.name;
    log(`Обои изменены: ${currentItem.name} -> ${absoluteImagePath}`);
  } catch (error) {
    log(`Ошибка установки обоев: ${error.message}`);
  }
}

function restartTimer() {
  if (!config) return;

  if (timer) {
    clearInterval(timer);
  }

  const seconds = Math.max(10, config.checkEverySeconds);
  const intervalMs = seconds * 1000;

  timer = setInterval(() => {
    applyWallpaperIfNeeded();
  }, intervalMs);

  log(`Проверка каждые ${seconds} сек.`);
}

function loadConfig() {
  const newConfig = readConfig();

  if (!newConfig) {
    return;
  }

  config = newConfig;
  log("config.json загружен");
  restartTimer();
  applyWallpaperIfNeeded();
}

function watchConfig() {
  try {
    fs.watch(CONFIG_PATH, (eventType) => {
      if (eventType === "change" || eventType === "rename") {
        log("config.json изменён, перезагрузка...");
        setTimeout(loadConfig, 200);
      }
    });

    log("Отслеживание config.json включено");
  } catch (error) {
    log(`Не удалось следить за config.json: ${error.message}`);
  }
}

function init() {
  log("Запуск программы...");
  log(`Путь к config: ${CONFIG_PATH}`);
  loadConfig();
  watchConfig();
}

init();