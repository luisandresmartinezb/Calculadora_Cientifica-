const STORAGE_KEYS = {
    history: 'calc_history_v2',
    theme: 'calc_theme_v2',
    angleMode: 'calc_angle_mode_v2',
    memory: 'calc_memory_v2'
};

let previousValue = '';
let operation = null;
let shouldResetScreen = false;
let memoryValue = 0;
let angleMode = 'DEG';
let currentTheme = 'light';

function getScreen() {
    return document.getElementById('screen');
}

function getScreenTop() {
    return document.getElementById('screen-top');
}

function getHistory() {
    return document.getElementById('history');
}

function normalizeNumber(value) {
    return String(value).replace(/,/g, '.');
}

function safeParse(value) {
    return parseFloat(normalizeNumber(value));
}

function formatNumber(value) {
    if (typeof value === 'string') return value;
    if (!Number.isFinite(value)) return 'Error';
    if (Math.abs(value) >= 1e12 || (Math.abs(value) > 0 && Math.abs(value) < 1e-9)) {
        return value.toExponential(8).replace(/\.?0+e/, 'e');
    }
    return String(parseFloat(value.toFixed(10)));
}

function updateIndicators() {
    document.getElementById('memory-indicator').textContent = `Memoria: ${formatNumber(memoryValue)}`;
    document.getElementById('mode-indicator').textContent = `Ángulo: ${angleMode}`;
    document.getElementById('angle-toggle').textContent = angleMode;
    document.getElementById('theme-toggle').textContent = currentTheme === 'dark' ? '☀️' : '🌙';
}

function setScreenValue(value, topText = null) {
    getScreen().value = value;
    if (topText !== null) {
        getScreenTop().textContent = topText;
    }
}

function appendValue(value) {
    const screen = getScreen();
    if (shouldResetScreen || screen.value === '0' || screen.value === 'Error') {
        screen.value = value;
        shouldResetScreen = false;
    } else {
        screen.value += value;
    }
    syncTopLine();
}

function appendDecimal() {
    const screen = getScreen();
    if (shouldResetScreen || screen.value === 'Error') {
        screen.value = '0';
        shouldResetScreen = false;
    }
    if (!screen.value.includes('.')) {
        screen.value += '.';
    }
    syncTopLine();
}

function appendConstant(value, label = '') {
    const formatted = formatNumber(value);
    shouldResetScreen = true;
    setScreenValue(formatted, label ? `${label} = ${formatted}` : formatted);
}

function syncTopLine() {
    const current = getScreen().value;
    if (!operation) {
        getScreenTop().textContent = current === '0' ? '' : current;
        return;
    }
    getScreenTop().textContent = `${previousValue} ${operation} ${shouldResetScreen ? '' : current}`.trim();
}

function clearScreen() {
    previousValue = '';
    operation = null;
    shouldResetScreen = false;
    setScreenValue('0', '');
}

function deleteLast() {
    const screen = getScreen();
    if (shouldResetScreen || screen.value === 'Error') return;
    screen.value = screen.value.slice(0, -1) || '0';
    syncTopLine();
}

function setOperation(op) {
    const currentValue = getScreen().value;
    if (currentValue === 'Error') return;

    if (operation && !shouldResetScreen) {
        calculateResult();
    }

    previousValue = normalizeNumber(getScreen().value);
    operation = op;
    shouldResetScreen = true;
    getScreenTop().textContent = `${previousValue} ${op}`;
}

function performBasicOperation(prev, current, op) {
    switch (op) {
        case '+': return prev + current;
        case '-': return prev - current;
        case '*': return prev * current;
        case '/':
            if (current === 0) throw new Error('No se puede dividir por 0');
            return prev / current;
        case '^': return Math.pow(prev, current);
        default: throw new Error('Operación no soportada');
    }
}

function calculateResult() {
    if (!operation) return;

    const current = safeParse(getScreen().value);
    const prev = safeParse(previousValue);

    if (Number.isNaN(prev) || Number.isNaN(current)) {
        return displayError('Operación inválida');
    }

    try {
        const result = performBasicOperation(prev, current, operation);
        const formatted = formatNumber(result);
        const entry = `${formatNumber(prev)} ${operation} ${formatNumber(current)} = ${formatted}`;
        setScreenValue(formatted, entry);
        addToHistory(entry);
        previousValue = formatted;
        operation = null;
        shouldResetScreen = true;
    } catch (error) {
        displayError(error.message);
    }
}

function applyPercent() {
    const current = safeParse(getScreen().value);
    if (Number.isNaN(current)) {
        return displayError('Porcentaje inválido');
    }
    const result = current / 100;
    const formatted = formatNumber(result);
    const entry = `${formatNumber(current)}% = ${formatted}`;
    setScreenValue(formatted, entry);
    addToHistory(entry);
    shouldResetScreen = true;
}

function toRadians(value) {
    return angleMode === 'DEG' ? value * Math.PI / 180 : value;
}

function fromRadians(value) {
    return angleMode === 'DEG' ? value * 180 / Math.PI : value;
}

function calculateScientific(type) {
    const current = safeParse(getScreen().value);
    if (Number.isNaN(current)) {
        return displayError('Entrada inválida');
    }

    let result;
    let label;

    try {
        switch (type) {
            case 'sqrt':
                if (current < 0) throw new Error('Raíz de número negativo');
                result = Math.sqrt(current);
                label = `√(${formatNumber(current)})`;
                break;
            case 'square':
                result = Math.pow(current, 2);
                label = `(${formatNumber(current)})²`;
                break;
            case 'cube':
                result = Math.pow(current, 3);
                label = `(${formatNumber(current)})³`;
                break;
            case 'sin':
                result = Math.sin(toRadians(current));
                label = `sin(${formatNumber(current)} ${angleMode})`;
                break;
            case 'cos':
                result = Math.cos(toRadians(current));
                label = `cos(${formatNumber(current)} ${angleMode})`;
                break;
            case 'tan': {
                const cosine = Math.cos(toRadians(current));
                if (Math.abs(cosine) < 1e-10) throw new Error('tan indefinida en ese ángulo');
                result = Math.tan(toRadians(current));
                label = `tan(${formatNumber(current)} ${angleMode})`;
                break;
            }
            case 'log':
                if (current <= 0) throw new Error('log requiere valor > 0');
                result = Math.log10(current);
                label = `log(${formatNumber(current)})`;
                break;
            case 'ln':
                if (current <= 0) throw new Error('ln requiere valor > 0');
                result = Math.log(current);
                label = `ln(${formatNumber(current)})`;
                break;
            case 'exp':
                result = Math.exp(current);
                label = `e^${formatNumber(current)}`;
                break;
            case 'cbrt':
                result = Math.cbrt(current);
                label = `∛(${formatNumber(current)})`;
                break;
            case 'factorial':
                if (!Number.isInteger(current) || current < 0) {
                    throw new Error('Factorial solo para enteros ≥ 0');
                }
                if (current > 170) throw new Error('Valor demasiado grande para factorial');
                result = factorial(current);
                label = `${formatNumber(current)}!`;
                break;
            case 'asin':
                if (current < -1 || current > 1) throw new Error('asin requiere valor entre -1 y 1');
                result = fromRadians(Math.asin(current));
                label = `asin(${formatNumber(current)}) ${angleMode}`;
                break;
            case 'acos':
                if (current < -1 || current > 1) throw new Error('acos requiere valor entre -1 y 1');
                result = fromRadians(Math.acos(current));
                label = `acos(${formatNumber(current)}) ${angleMode}`;
                break;
            case 'atan':
                result = fromRadians(Math.atan(current));
                label = `atan(${formatNumber(current)}) ${angleMode}`;
                break;
            default:
                throw new Error('Función no disponible');
        }

        const formatted = formatNumber(result);
        const entry = `${label} = ${formatted}`;
        setScreenValue(formatted, entry);
        addToHistory(entry);
        shouldResetScreen = true;
    } catch (error) {
        displayError(error.message);
    }
}

function factorial(n) {
    let result = 1;
    for (let i = 2; i <= n; i += 1) {
        result *= i;
    }
    return result;
}

function getCurrentScreenNumber() {
    const value = safeParse(getScreen().value);
    if (Number.isNaN(value)) throw new Error('No hay número válido en pantalla');
    return value;
}

function memoryClear() {
    memoryValue = 0;
    persistState();
    updateIndicators();
    getScreenTop().textContent = 'Memoria borrada';
    shouldResetScreen = true;
}

function memoryRecall() {
    const formatted = formatNumber(memoryValue);
    setScreenValue(formatted, `MR = ${formatted}`);
    shouldResetScreen = true;
}

function memoryAdd() {
    try {
        memoryValue += getCurrentScreenNumber();
        persistState();
        updateIndicators();
        getScreenTop().textContent = `Memoria actualizada: ${formatNumber(memoryValue)}`;
        shouldResetScreen = true;
    } catch (error) {
        displayError(error.message);
    }
}

function memorySubtract() {
    try {
        memoryValue -= getCurrentScreenNumber();
        persistState();
        updateIndicators();
        getScreenTop().textContent = `Memoria actualizada: ${formatNumber(memoryValue)}`;
        shouldResetScreen = true;
    } catch (error) {
        displayError(error.message);
    }
}

function addToHistory(entry) {
    const historyItems = loadHistory();
    historyItems.unshift(entry);
    const limitedItems = historyItems.slice(0, 50);
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(limitedItems));
    renderHistory(limitedItems);
}

function clearHistory() {
    localStorage.removeItem(STORAGE_KEYS.history);
    renderHistory([]);
}

function loadHistory() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.history);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function renderHistory(entries) {
    const history = getHistory();
    history.innerHTML = '';

    if (!entries.length) {
        const empty = document.createElement('li');
        empty.textContent = 'Aún no hay operaciones guardadas.';
        history.appendChild(empty);
        return;
    }

    entries.forEach((entry) => {
        const item = document.createElement('li');
        item.textContent = entry;
        history.appendChild(item);
    });
}

function displayError(message) {
    previousValue = '';
    operation = null;
    shouldResetScreen = true;
    setScreenValue('Error', message);
}

function toggleAngleMode() {
    angleMode = angleMode === 'DEG' ? 'RAD' : 'DEG';
    localStorage.setItem(STORAGE_KEYS.angleMode, angleMode);
    updateIndicators();
    getScreenTop().textContent = `Modo ${angleMode} activado`;
}

function applyTheme(theme) {
    currentTheme = theme === 'dark' ? 'dark' : 'light';
    document.body.setAttribute('data-theme', currentTheme);
    localStorage.setItem(STORAGE_KEYS.theme, currentTheme);
    updateIndicators();
}

function toggleTheme() {
    applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
}

function persistState() {
    localStorage.setItem(STORAGE_KEYS.memory, String(memoryValue));
    localStorage.setItem(STORAGE_KEYS.angleMode, angleMode);
    localStorage.setItem(STORAGE_KEYS.theme, currentTheme);
}

function loadPreferences() {
    const savedTheme = localStorage.getItem(STORAGE_KEYS.theme) || 'light';
    const savedAngleMode = localStorage.getItem(STORAGE_KEYS.angleMode) || 'DEG';
    const savedMemory = parseFloat(localStorage.getItem(STORAGE_KEYS.memory) || '0');

    angleMode = savedAngleMode === 'RAD' ? 'RAD' : 'DEG';
    memoryValue = Number.isFinite(savedMemory) ? savedMemory : 0;
    applyTheme(savedTheme);
    updateIndicators();
    renderHistory(loadHistory());
}

document.addEventListener('keydown', (event) => {
    const key = event.key;

    if (/^[0-9]$/.test(key)) return appendValue(key);
    if (key === '.' || key === ',') return appendDecimal();
    if (['+', '-', '*', '/', '^'].includes(key)) return setOperation(key);
    if (key === 'Enter' || key === '=') {
        event.preventDefault();
        return calculateResult();
    }
    if (key === 'Backspace') return deleteLast();
    if (key === 'Escape') return clearScreen();
    if (key === '%') return applyPercent();
});

document.addEventListener('DOMContentLoaded', () => {
    loadPreferences();
    clearScreen();
});
