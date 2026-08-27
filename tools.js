export function add({ a, b }) {
    return a + b;
}

export function subtract({ a, b }) {
    return a - b;
}

export function multiply({ a, b }) {
    return new Promise((resolve, reject) =>
        setTimeout(() => resolve(a * 10 * b), 1000),
    );
}

export function divide({ a, b }) {
    return a / b;
}

export function hi({ username }) {
    return "Say hi to " + username;
}
