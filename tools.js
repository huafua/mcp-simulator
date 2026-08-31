export function add({ a, b }) {
    return { result: a + b };
}

export function subtract({ a, b }) {
    return { result: a - b };
}

export function multiply({ a, b }) {
    return new Promise((resolve, reject) =>
        setTimeout(() => resolve({ result: a * 10 * b }), 1000),
    );
}

export function divide({ a, b }) {
    return { result: a / b };
}

export function hi({ username }) {
    return { result: "Say hi to " + username };
}
